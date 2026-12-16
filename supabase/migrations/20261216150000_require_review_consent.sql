-- =============================================================================
-- KUMAGN — la vérification devient une condition serveur de l'enregistrement.
--
-- L'interface impose déjà, avant tout écran de jeu, la majorité et trois
-- autorisations : collecte, écoute communautaire, validation linguistique. Le
-- serveur n'exigeait que la majorité et la collecte : un client contournant
-- l'interface pouvait enregistrer une voix que personne ne pourrait vérifier.
-- begin_contribution et submit_contribution exigent désormais aussi les deux
-- autorisations de vérification (vérifiées à la réservation ET à l'envoi, car
-- elles peuvent être retirées entre les deux).
--
-- Corps identiques à 20261215220000_image_challenges.sql, à cette vérification
-- près. Les droits d'exécution existants sont conservés (create or replace).
-- Une réponse déjà envoyée dont l'auteur retire ensuite une autorisation suit
-- les règles existantes (retrait communautaire : passage à la validation
-- linguistique ; sans validation linguistique : non audible des linguistes).
-- =============================================================================

create or replace function public.begin_contribution(p_challenge_id uuid)
returns table (audio_key uuid, upload_prefix text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid  uuid := private.require_uid();
  v_lang text;
  v_slot public.upload_slots;
begin
  if not private.is_adult(v_uid) then
    raise exception 'La collecte vocale est réservée aux adultes' using errcode = '42501';
  end if;
  if not private.has_consent(v_uid, 'collection') then
    raise exception 'Consentement à la collecte requis' using errcode = '42501';
  end if;
  -- Vérifier les voix est la raison d'être de KUMAGN : pas d'enregistrement
  -- sans accord d'écoute communautaire ET de validation linguistique.
  if not (private.has_consent(v_uid, 'community_review') and private.has_consent(v_uid, 'linguistic_review')) then
    raise exception 'Accord de vérification requis (écoute communautaire et validation linguistique)' using errcode = '42501';
  end if;

  select c.language_code into v_lang
  from public.challenges c
  left join public.linguistic_items i on i.id = c.item_id
  join public.languages l on l.code = c.language_code
  where c.id = p_challenge_id and c.is_active and l.status = 'available'
    and (c.item_id is null or i.status = 'validated');
  if v_lang is null then
    raise exception 'Défi inconnu ou inactif' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.language_progress where user_id = v_uid and language_code = v_lang
  ) then
    raise exception 'Langue non démarrée' using errcode = '22023';
  end if;
  if (select count(*) from public.upload_slots s
      where s.user_id = v_uid and s.created_at > now() - interval '1 day')
     >= private.cfg('max_contributions_per_day') then
    raise exception 'Limite quotidienne de contributions atteinte' using errcode = '54000';
  end if;

  insert into public.upload_slots (user_id, language_code, challenge_id, expires_at)
  values (v_uid, v_lang, p_challenge_id, now() + make_interval(mins => private.cfg('upload_slot_ttl_minutes')))
  returning * into v_slot;

  return query select v_slot.audio_key, 'c/' || v_slot.audio_key::text, v_slot.expires_at;
end;
$$;

create or replace function public.submit_contribution(
  p_audio_key   uuid,
  p_duration_ms integer,
  p_precheck    jsonb
)
returns public.contributions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := private.require_uid();
  v_existing  public.contributions;
  v_slot      public.upload_slots;
  v_row       public.contributions;
  v_item_id   uuid;
  v_item_text text;
  v_concept_id uuid;
  v_name      text;
  v_meta      jsonb;
  v_count     integer;
  v_mime      text;
  v_size      bigint;
  v_is_demo   boolean;
  v_community boolean;
begin
  select * into v_existing from public.contributions where audio_key = p_audio_key;
  if found then
    if v_existing.user_id = v_uid then
      return v_existing;  -- double soumission : rien de nouveau
    end if;
    raise exception 'Emplacement de dépôt inconnu' using errcode = '22023';
  end if;

  select * into v_slot from public.upload_slots
  where audio_key = p_audio_key and user_id = v_uid
  for update;
  if not found or v_slot.used_at is not null
     or v_slot.expires_at < now() - make_interval(mins => private.cfg('submit_grace_minutes')) then
    raise exception 'Emplacement de dépôt inconnu ou expiré' using errcode = '22023';
  end if;

  -- Les conditions sont revérifiées : elles ont pu changer depuis le dépôt.
  if not private.is_adult(v_uid) then
    raise exception 'La collecte vocale est réservée aux adultes' using errcode = '42501';
  end if;
  if not private.has_consent(v_uid, 'collection') then
    raise exception 'Consentement à la collecte requis' using errcode = '42501';
  end if;
  -- Vérifier les voix est la raison d'être de KUMAGN : pas d'enregistrement
  -- sans accord d'écoute communautaire ET de validation linguistique.
  if not (private.has_consent(v_uid, 'community_review') and private.has_consent(v_uid, 'linguistic_review')) then
    raise exception 'Accord de vérification requis (écoute communautaire et validation linguistique)' using errcode = '42501';
  end if;

  -- Défi par image : aucun mot écrit (item NULL), le concept porte le sens.
  select c.item_id, i.text, coalesce(c.concept_id, i.concept_id)
    into v_item_id, v_item_text, v_concept_id
  from public.challenges c
  left join public.linguistic_items i on i.id = c.item_id
  join public.languages l on l.code = c.language_code
  where c.id = v_slot.challenge_id and c.is_active and l.status = 'available'
    and (c.item_id is null or i.status = 'validated');
  if v_concept_id is null then
    raise exception 'Défi inconnu ou inactif' using errcode = '22023';
  end if;

  if p_duration_ms is null
     or p_duration_ms not between private.cfg('min_duration_ms') and private.cfg('max_duration_ms') then
    raise exception 'Durée hors limites' using errcode = '22023';
  end if;
  if not private.precheck_ok(p_precheck) then
    raise exception 'Pré-contrôle technique non satisfait' using errcode = '22023';
  end if;

  -- Contrôles serveur : exactement un fichier déposé pour cette clé.
  -- La taille est mesurée par Storage. Le type MIME est celui que le client a
  -- DÉCLARÉ au dépôt (Content-Type) : il est filtré sur une liste d'audio,
  -- mais ce n'est pas une preuve du format réel (aucune analyse du contenu).
  select count(*), min(o.name) into v_count, v_name
  from storage.objects o
  where o.bucket_id = 'recordings'
    and o.name ~ ('^c/' || p_audio_key::text || '\.(webm|ogg|mp4|m4a|wav)$');
  if v_count <> 1 then
    raise exception 'Fichier audio introuvable ou en double' using errcode = '22023';
  end if;
  select metadata into v_meta from storage.objects where bucket_id = 'recordings' and name = v_name;
  v_mime := split_part(lower(coalesce(v_meta ->> 'mimetype', '')), ';', 1);
  v_size := case when coalesce(v_meta ->> 'size', '') ~ '^[0-9]+$' then (v_meta ->> 'size')::bigint end;
  if v_mime not in ('audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/x-wav') then
    raise exception 'Format audio non accepté' using errcode = '22023';
  end if;
  if v_size is null or v_size <= 0 or v_size > private.cfg('max_audio_bytes') then
    raise exception 'Fichier audio vide ou trop volumineux (1 Mio maximum)' using errcode = '22023';
  end if;

  -- A7 : un fichier identique (même eTag relevé par Storage) à un AUTRE objet
  -- du bucket est refusé. Cela bloque la copie Storage (ou le re-dépôt octet
  -- pour octet) d'un audio auquel on a accès vers son propre emplacement.
  -- Limites : sans eTag fourni par Storage, ce contrôle ne s'applique pas (à
  -- vérifier sur le vrai Storage) ; un ré-encodage n'est pas détecté.
  if nullif(v_meta ->> 'eTag', '') is not null and exists (
    select 1 from storage.objects o
    where o.bucket_id = 'recordings' and o.name <> v_name and o.metadata ->> 'eTag' = v_meta ->> 'eTag'
  ) then
    raise exception 'Ce fichier audio a déjà été déposé' using errcode = '23505';
  end if;

  select is_demo into v_is_demo from public.profiles where id = v_uid;
  v_community := private.has_consent(v_uid, 'community_review');

  insert into public.contributions (
    user_id, language_code, challenge_id, concept_id, item_id, item_text, audio_key, storage_path,
    mime_type, size_bytes, duration_ms, precheck, is_demo, status, community_result
  ) values (
    v_uid, v_slot.language_code, v_slot.challenge_id, v_concept_id, v_item_id, v_item_text, p_audio_key, v_name,
    v_mime, v_size, p_duration_ms, p_precheck, v_is_demo,
    case when v_community then 'awaiting_review' else 'awaiting_decision' end::public.contribution_status,
    case when v_community then 'pending' else 'not_applicable' end::public.community_result
  )
  returning * into v_row;

  update public.upload_slots set used_at = now() where audio_key = p_audio_key;

  perform private.award_xp(v_uid, v_slot.language_code, 'contribution', v_row.id, private.cfg('xp_contribution'));
  return v_row;
end;
$$;
