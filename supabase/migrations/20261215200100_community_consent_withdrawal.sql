-- =============================================================================
-- WALI — retrait du consentement à l'écoute communautaire (community_review).
--
-- Avant : une contribution en awaiting_review dont l'auteur retirait ce
-- consentement ne pouvait plus recevoir d'avis ni changer d'état (seul
-- submit_review la faisait passer en awaiting_decision).
--
-- Désormais, dès l'enregistrement d'un événement qui rend ce consentement
-- invalide :
--   - les contributions de l'auteur encore en awaiting_review passent en
--     awaiting_decision, avec community_result = 'consent_withdrawn' ;
--   - leurs attributions encore actives (sans avis) sont clôturées.
-- Sont conservés : avis déjà rendus, XP, décisions officielles.
-- Ne sont jamais modifiées : contributions déjà en awaiting_decision, décidées
-- ou retirées. Un réaccord ultérieur ne réactive pas les contributions
-- transférées ; les nouvelles contributions utilisent le nouveau consentement.
-- community_review et linguistic_review restent indépendants : aucun droit
-- linguistique n'est accordé par ce transfert.
--
-- Limites acceptées (périmètre hackathon) : pas de sérialisation avec une
-- soumission concurrente ; une nouvelle VERSION du texte de consentement
-- (sans événement) ne déclenche pas ce transfert.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fin de la phase communautaire d'un auteur. Idempotente : un second appel ne
-- trouve plus de contribution en awaiting_review et renvoie 0.
-- -----------------------------------------------------------------------------
create function private.end_community_phase(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  with moved as (
    update public.contributions c
       set status = 'awaiting_decision',
           community_result = 'consent_withdrawn'
     where c.user_id = p_user_id
       and c.status = 'awaiting_review'
    returning c.id
  )
  select coalesce(array_agg(id), '{}') into v_ids from moved;

  -- Instruction séparée : elle voit aussi une attribution validée pendant
  -- l'attente du verrou de l'UPDATE précédent.
  update public.review_assignments a
     set expires_at = least(a.expires_at, now())
   where a.contribution_id = any(v_ids)
     and a.expires_at > now()
     and not exists (select 1 from public.reviews r where r.assignment_id = a.id);

  return cardinality(v_ids);
end;
$$;

-- -----------------------------------------------------------------------------
-- Déclenchement : après tout événement de consentement community_review qui
-- laisse ce consentement invalide (même source de vérité que le reste du
-- système : private.has_consent). Un accord ne déclenche rien.
-- -----------------------------------------------------------------------------
create function private.on_consent_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
       select 1 from public.consent_texts t
       where t.id = new.consent_text_id and t.scope = 'community_review'
     )
     and not private.has_consent(new.user_id, 'community_review') then
    perform private.end_community_phase(new.user_id);
  end if;
  return null;
end;
$$;

create trigger consent_events_end_community_phase
  after insert on public.consent_events
  for each row execute function private.on_consent_event();

-- -----------------------------------------------------------------------------
-- Lecture audio : la branche « évaluateur » exige désormais que la
-- contribution attende encore des avis (awaiting_review). Corps identique à la
-- migration 20261215120100, sauf cette condition.
-- -----------------------------------------------------------------------------
create or replace function private.can_read_contribution_audio(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.contributions c
    where c.storage_path = p_object_name
      and c.status <> 'withdrawn'
      and (
        c.user_id = (select auth.uid())
        or (
          c.status = 'awaiting_review'
          and private.has_consent(c.user_id, 'community_review')
          and exists (
            select 1 from public.review_assignments a
            where a.contribution_id = c.id
              and a.reviewer_id = (select auth.uid())
              and a.expires_at > now()
              and not exists (select 1 from public.reviews r where r.assignment_id = a.id)
          )
        )
        or (
          -- Mêmes filtres que linguist_queue(p_include_decided => true) :
          -- consentement linguistique, même monde (démo / réel), jamais une
          -- contribution que ce linguiste a lui-même évaluée.
          private.has_role('validator')
          and private.has_consent(c.user_id, 'linguistic_review')
          and c.is_demo = (select p.is_demo from public.profiles p where p.id = (select auth.uid()))
          and not exists (
            select 1 from public.reviews r
            where r.contribution_id = c.id and r.reviewer_id = (select auth.uid())
          )
        )
        or (private.has_role('researcher') and private.is_corpus_eligible(c.id))
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- File des linguistes : consent_withdrawn au même rang que not_applicable
-- (pas de verdict communautaire complet). Corps identique à la migration
-- 20261215120100, sauf le tri.
-- -----------------------------------------------------------------------------
create or replace function public.linguist_queue(p_language_code text, p_include_decided boolean default false)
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
  submitted_on      date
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
           (c.created_at at time zone 'utc')::date
    from public.contributions c
    left join public.reviews r on r.contribution_id = c.id
    where c.language_code = p_language_code
      and c.status <> 'withdrawn'
      and (p_include_decided or c.status in ('awaiting_review', 'awaiting_decision'))
      and c.is_demo = v_is_demo
      and c.user_id <> v_uid
      and private.has_consent(c.user_id, 'linguistic_review')
      and not exists (select 1 from public.reviews x where x.contribution_id = c.id and x.reviewer_id = v_uid)
    group by c.id
    order by case c.community_result
               when 'disputed' then 1 when 'inconclusive' then 2 when 'incorrect' then 3
               when 'not_applicable' then 4 when 'consent_withdrawn' then 4
               when 'correct' then 5 else 6 end,
             c.id;  -- identifiant aléatoire : n'indique pas l'ordre de dépôt
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits. Les nouvelles fonctions ne sont appelables par aucun client.
-- Les fonctions remplacées gardent leurs droits ; ils sont réaffirmés ici.
-- -----------------------------------------------------------------------------
revoke execute on function
  private.end_community_phase(uuid),
  private.on_consent_event()
  from public, anon, authenticated, service_role;

revoke execute on function
  private.can_read_contribution_audio(text),
  public.linguist_queue(text, boolean)
  from public, anon, service_role;
grant execute on function private.can_read_contribution_audio(text) to authenticated;
grant execute on function public.linguist_queue(text, boolean) to authenticated;
