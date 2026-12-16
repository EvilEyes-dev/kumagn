-- =============================================================================
-- WALI — défis par image (soussou et pular), malinké en préparation.
--
-- Principe du jeu : une IMAGE s'affiche (avec son sens en français) et le
-- joueur dit le mot dans la langue qu'il a choisie. D'autres joueurs adultes
-- de la même langue écoutent le vocal sans savoir qui l'a enregistré, puis un
-- linguiste décide. Aucun mot écrit n'est imposé ni inventé : le défi porte
-- sur un CONCEPT illustré, pas sur un élément linguistique validé.
--
-- Changements :
--   - challenges.concept_id ; item_id devient facultatif (défi par image) ;
--   - contributions.concept_id (obligatoire, rempli pour l'existant) ;
--     item_id / item_text facultatifs (NULL pour une réponse à une image) ;
--   - 6 concepts illustrés ; 6 défis par image en soussou et en pular ;
--   - les 16 défis à mot écrit sont DÉSACTIVÉS (pas supprimés : lexique,
--     quiz et contributions existantes conservés) ;
--   - pular disponible, malinké (emk) en préparation ;
--   - RPC adaptées : start_or_resume_language, begin_contribution,
--     submit_contribution, request_review et linguist_queue (ces deux
--     dernières renvoient aussi le concept : identifiant, sens, image).
--
-- Inchangés et limites connues :
--   - answer_quiz (quiz des mineurs) reste fondé sur les mots écrits validés ;
--   - is_corpus_eligible / researcher_corpus exigent un élément linguistique
--     validé : une réponse à une image n'est jamais éligible au corpus tant
--     qu'aucune transcription n'existe (aucun usage d'entraînement prévu).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Schéma
-- -----------------------------------------------------------------------------
alter table public.challenges
  add column concept_id uuid references public.concepts (id),
  alter column item_id drop not null,
  add constraint challenge_has_target check (item_id is not null or concept_id is not null);

create index challenges_concept_idx on public.challenges (concept_id);

alter table public.contributions
  add column concept_id uuid references public.concepts (id);

update public.contributions c
   set concept_id = i.concept_id
  from public.linguistic_items i
 where i.id = c.item_id and c.concept_id is null;

alter table public.contributions
  alter column concept_id set not null,
  alter column item_id drop not null,
  alter column item_text drop not null,
  add constraint item_text_with_item check ((item_id is null) = (item_text is null));

-- Un défi actif porte sur un élément validé, ou sur un concept illustré.
create or replace function private.check_challenge_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.is_active then
    return new;
  end if;
  if new.item_id is not null then
    if not exists (
      select 1 from public.linguistic_items i where i.id = new.item_id and i.status = 'validated'
    ) then
      raise exception 'Un défi actif doit porter sur un élément linguistique validé' using errcode = '23514';
    end if;
  elsif not exists (
    select 1 from public.concepts k where k.id = new.concept_id and k.image_path is not null
  ) then
    raise exception 'Un défi par image doit porter sur un concept illustré' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Données : concepts illustrés, langues, défis
-- -----------------------------------------------------------------------------
insert into public.concepts (key, kind, gloss_fr, image_path) values
  ('water',     'word', 'L''eau',     'concepts/water.webp'),
  ('sun',       'word', 'Le soleil',  'concepts/sun.webp'),
  ('house',     'word', 'La maison',  'concepts/house.webp'),
  ('tree',      'word', 'L''arbre',   'concepts/tree.webp'),
  ('hello',     'word', 'Bonjour',    'concepts/hello.webp'),
  ('thank_you', 'word', 'Merci',      'concepts/thank_you.webp');

update public.challenges set is_active = false where item_id is not null;

update public.languages set status = 'available' where code = 'fuf';
insert into public.languages (code, name_fr, status, sort_order) values ('emk', 'Malinké', 'in_preparation', 3);

-- Positions : 101 à 106 en soussou (1 à 16 restent aux mots écrits), 1 à 6 en pular.
insert into public.challenges (language_code, concept_id, instruction_key, position, is_active)
select l.code, k.id, 'name_image', l.base + v.pos, true
from (values ('water', 1), ('sun', 2), ('house', 3), ('tree', 4), ('hello', 5), ('thank_you', 6)) as v (key, pos)
join public.concepts k on k.key = v.key
cross join (values ('sus', 100), ('fuf', 0)) as l (code, base);

-- -----------------------------------------------------------------------------
-- RPC adaptées (corps identiques aux versions précédentes, sauf la prise en
-- charge des défis par image)
-- -----------------------------------------------------------------------------
create or replace function public.start_or_resume_language(p_language_code text)
returns public.language_progress
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_row public.language_progress;
begin
  if not exists (
    select 1 from public.languages l
    where l.code = p_language_code
      and l.status = 'available'
      and exists (
        select 1 from public.challenges c
        left join public.linguistic_items i on i.id = c.item_id
        where c.language_code = l.code and c.is_active
          and (c.item_id is null or i.status = 'validated')
      )
  ) then
    raise exception 'Langue indisponible : contenu en préparation ou inexistant' using errcode = '22023';
  end if;

  insert into public.language_progress (user_id, language_code)
  values (v_uid, p_language_code)
  on conflict (user_id, language_code) do nothing;

  update public.profiles set active_language_code = p_language_code where id = v_uid;

  select * into v_row from public.language_progress
  where user_id = v_uid and language_code = p_language_code;
  return v_row;
end;
$$;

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

drop function public.request_review(text);

create function public.request_review(p_language_code text)
returns table (
  assignment_id   uuid,
  contribution_id uuid,
  item_text       text,
  storage_path    text,
  expires_at      timestamptz,
  concept_id      uuid,
  concept_gloss   text,
  image_path      text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid     uuid := private.require_uid();
  v_is_demo boolean;
  v_cid     uuid;
  v_aid     uuid;
begin
  if not private.is_adult(v_uid) then
    raise exception 'L''évaluation audio est réservée aux adultes' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.language_progress where user_id = v_uid and language_code = p_language_code
  ) then
    raise exception 'Langue non démarrée' using errcode = '22023';
  end if;
  if (select count(*) from public.reviews r
      where r.reviewer_id = v_uid and r.created_at > now() - interval '1 day')
     >= private.cfg('max_reviews_per_day') then
    raise exception 'Limite quotidienne d''évaluations atteinte' using errcode = '54000';
  end if;

  -- Affectation active existante ?
  return query
    select a.id, c.id, c.item_text, c.storage_path, a.expires_at, k.id, k.gloss_fr, k.image_path
    from public.review_assignments a
    join public.contributions c on c.id = a.contribution_id
    join public.concepts k on k.id = c.concept_id
    where a.reviewer_id = v_uid
      and a.expires_at > now()
      and c.language_code = p_language_code
      and c.status = 'awaiting_review'
      and private.has_consent(c.user_id, 'community_review')
      and not exists (select 1 from public.reviews r where r.assignment_id = a.id)
    order by a.assigned_at
    limit 1;
  if found then
    return;
  end if;

  select is_demo into v_is_demo from public.profiles where id = v_uid;

  select c.id into v_cid
  from public.contributions c
  where c.language_code = p_language_code
    and c.status = 'awaiting_review'
    and c.user_id <> v_uid                                   -- pas d'auto-évaluation
    and c.is_demo = v_is_demo                                -- démo et réel isolés
    and private.has_consent(c.user_id, 'community_review')
    and not exists (                                         -- jamais deux fois
      select 1 from public.review_assignments a
      where a.contribution_id = c.id and a.reviewer_id = v_uid
    )
    and (                                                    -- 5 affectations max
      select count(*) from public.review_assignments a
      where a.contribution_id = c.id
        and (a.expires_at > now() or exists (select 1 from public.reviews r where r.assignment_id = a.id))
    ) < private.cfg('max_assignments')
  order by
    (select count(*) from public.reviews r where r.contribution_id = c.id and r.verdict <> 'unsure') desc,
    random()
  limit 1
  for update of c skip locked;

  if v_cid is null then
    return;
  end if;

  insert into public.review_assignments (contribution_id, reviewer_id, expires_at)
  values (v_cid, v_uid, now() + make_interval(mins => private.cfg('assignment_ttl_minutes')))
  returning id into v_aid;

  return query
    select a.id, c.id, c.item_text, c.storage_path, a.expires_at, k.id, k.gloss_fr, k.image_path
    from public.review_assignments a
    join public.contributions c on c.id = a.contribution_id
    join public.concepts k on k.id = c.concept_id
    where a.id = v_aid;
end;
$$;

drop function public.linguist_queue(text, boolean);

create function public.linguist_queue(p_language_code text, p_include_decided boolean default false)
returns table (
  contribution_id   uuid,
  language_code     text,
  item_text         text,
  status            public.contribution_status,
  community_result  public.community_result,
  reviews_correct   integer,
  reviews_incorrect integer,
  reviews_unsure    integer,
  review_reasons    public.review_reason[],
  storage_path      text,
  mime_type         text,
  duration_ms       integer,
  submitted_on      date,
  concept_id        uuid,
  concept_gloss     text,
  image_path        text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid     uuid := private.require_uid();
  v_is_demo boolean;
begin
  if not private.has_role('validator') then
    raise exception 'Rôle de validateur linguistique requis' using errcode = '42501';
  end if;
  select is_demo into v_is_demo from public.profiles where id = v_uid;

  return query
    select c.id, c.language_code, c.item_text, c.status, c.community_result,
           (count(r.id) filter (where r.verdict = 'correct'))::integer,
           (count(r.id) filter (where r.verdict = 'incorrect'))::integer,
           (count(r.id) filter (where r.verdict = 'unsure'))::integer,
           coalesce(array_agg(distinct r.reason) filter (where r.reason is not null), '{}'),
           c.storage_path, c.mime_type, c.duration_ms,
           (c.created_at at time zone 'utc')::date,
           k.id, k.gloss_fr, k.image_path
    from public.contributions c
    join public.concepts k on k.id = c.concept_id
    left join public.reviews r on r.contribution_id = c.id
    where c.language_code = p_language_code
      and c.status <> 'withdrawn'
      and (p_include_decided or c.status in ('awaiting_review', 'awaiting_decision'))
      and c.is_demo = v_is_demo
      and c.user_id <> v_uid
      and private.has_consent(c.user_id, 'linguistic_review')
      and not exists (select 1 from public.reviews x where x.contribution_id = c.id and x.reviewer_id = v_uid)
    group by c.id, k.id
    order by case c.community_result
               when 'disputed' then 1 when 'inconclusive' then 2 when 'incorrect' then 3
               when 'not_applicable' then 4 when 'consent_withdrawn' then 4
               when 'correct' then 5 else 6 end,
             c.id;  -- identifiant aléatoire : n'indique pas l'ordre de dépôt
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits : request_review et linguist_queue ont été recréées (nouveau type de
-- retour) ; mêmes droits qu'avant. Les fonctions remplacées gardent les leurs.
-- -----------------------------------------------------------------------------
revoke execute on function
  public.request_review(text),
  public.linguist_queue(text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function
  public.request_review(text),
  public.linguist_queue(text, boolean)
  to authenticated;
