-- =============================================================================
-- SoussouVoice — collecte vocale gamifiée (phase 1)
--
-- Principes :
--   1. La langue CIBLE est une donnée (languages, language_progress). La langue
--      de l'INTERFACE est un réglage client : aucune table ne les relie.
--   2. Aucune langue cible par défaut : profiles.active_language_code est NULL
--      tant que l'utilisateur n'en a pas choisi une.
--   3. Une progression par (utilisateur, langue), jamais réinitialisée.
--      Le compagnon d'une langue = sa progression ; son stade est CALCULÉ à
--      partir de l'XP de cette langue seulement (companion_stages).
--   4. Mineurs : le jeu est ouvert à tous, la VOIX est réservée aux adultes.
--      Un mineur progresse par le quiz (activité non vocale).
--   5. Six finalités de consentement indépendantes (voir migration
--      20261215120000) ; chaque écoute dépend de sa propre finalité.
--   6. Pseudonymat : l'audio est stocké sous « c/{audio_key}.{ext} », clé
--      aléatoire sans lien avec l'utilisateur. Un évaluateur ne peut ni
--      identifier l'auteur ni rapprocher deux enregistrements par le chemin.
--      Les linguistes travaillent via linguist_queue(), sans identifiant de
--      compte, et les researchers via researcher_corpus(). Un seul circuit de
--      dépôt audio : l'ancien (Mode 2) est fermé, et plus aucun tiers ne lit
--      ses tables ou fichiers (chemins contenant l'identifiant du compte).
--   7. Informations distinctes sur une contribution :
--        - qualité technique ..... precheck (déclaré par le navigateur, indicatif)
--                                  + type MIME DÉCLARÉ par le client au dépôt
--                                  + taille MESURÉE par Storage ;
--                                  aucune analyse du contenu audio réel ;
--        - avis communautaire .... reviews + contributions.community_result ;
--        - décision officielle ... official_decisions + contributions.status ;
--        - statut linguistique ... linguistic_items.status (indépendant de l'audio) ;
--        - éligibilité corpus .... private.is_corpus_eligible (calculée).
--      La communauté ne tranche jamais : seule une décision officielle
--      d'un linguiste habilité change le statut final.
--   8. Retrait (définitif) : l'audio devient immédiatement illisible et sa suppression est
--      mise en file côté serveur (private.audio_deletions), traitée par un
--      processus local muni d'une clé privilégiée, jamais par le navigateur.
--   9. Toute écriture passe par des RPC security definer (search_path vide).
--      Les clients n'ont AUCUN droit INSERT/UPDATE/DELETE direct.
--  10. Comptes de démonstration (profiles.is_demo, attribué hors client) :
--      isolés des comptes réels, exclus du corpus, purgeables.
--
-- Contenu linguistique : uniquement les 16 entrées validées du lexique
-- ml/lexicon/slr106_susu_lexicon.csv (commandes 201 à 205 exclues).
-- Aucune traduction, variante ou phrase n'est inventée.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.language_status as enum ('available', 'in_preparation');
create type public.item_kind as enum ('word', 'sentence');
create type public.item_status as enum ('proposed', 'validated', 'retired');

create type public.contribution_status as enum (
  'awaiting_review',     -- en attente d'avis communautaires
  'awaiting_decision',   -- en attente d'une décision linguistique officielle
  'accepted',            -- décision officielle : acceptée
  'rejected',            -- décision officielle : rejetée
  'rerecord_requested',  -- décision officielle : nouvel enregistrement demandé
  'variant_reported',    -- décision officielle : variante linguistique signalée
  'withdrawn'            -- retirée par son auteur : exclue de tout usage
);

create type public.community_result as enum (
  'pending',         -- moins de 3 avis décisifs
  'correct',         -- 3 avis décisifs, tous « correct »
  'incorrect',       -- 3 avis décisifs, tous « incorrect »
  'disputed',        -- 3 avis décisifs en désaccord (2 contre 1)
  'inconclusive',    -- 5 avis rendus sans atteindre 3 avis décisifs
  'not_applicable'   -- l'auteur n'a pas consenti à l'écoute communautaire
);

create type public.review_verdict as enum ('correct', 'incorrect', 'unsure');
create type public.review_reason as enum ('inaudible', 'wrong_item', 'variant', 'inappropriate', 'other');
create type public.official_decision as enum ('accepted', 'rejected', 'rerecord_requested', 'variant_reported');
create type public.xp_source as enum ('contribution', 'review', 'quiz');

-- -----------------------------------------------------------------------------
-- Paramètres centralisés (une seule source de vérité côté serveur)
-- -----------------------------------------------------------------------------
create function private.cfg(p_key text)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
begin
  return case p_key
    when 'xp_contribution'           then 10
    when 'xp_review_decisive'        then 5
    when 'xp_review_unsure'          then 2
    when 'xp_quiz'                   then 5      -- une fois par défi et par jour
    when 'max_contributions_per_day' then 60     -- compte les emplacements de dépôt
    when 'max_reviews_per_day'       then 100
    when 'decisive_reviews_required' then 3
    when 'max_assignments'           then 5
    when 'assignment_ttl_minutes'    then 10
    when 'upload_slot_ttl_minutes'   then 15     -- délai pour déposer le fichier
    when 'submit_grace_minutes'      then 30     -- délai supplémentaire pour soumettre
    when 'orphan_grace_minutes'      then 60     -- > upload + grâce : jamais de faux orphelin
    when 'max_audio_bytes'           then 1048576  -- 1 Mio : un mot dure < 4 s
    when 'min_duration_ms'           then 300
    when 'max_duration_ms'           then 10000
    else null
  end;
end;
$$;

create function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

-- -----------------------------------------------------------------------------
-- Langues cibles
-- -----------------------------------------------------------------------------
create table public.languages (
  code       text primary key check (code ~ '^[a-z]{3}$'),  -- ISO 639-3
  name_fr    text not null check (char_length(btrim(name_fr)) > 0),
  status     public.language_status not null default 'in_preparation',
  sort_order smallint not null default 0
);

-- Profil : langue cible active (NULL par défaut : rien n'est imposé),
-- attestation de majorité (déclarative), compte de démonstration.
alter table public.profiles
  add column active_language_code text references public.languages (code),
  add column adult_attested_at    timestamptz,
  add column is_demo              boolean not null default false;

create function private.is_adult(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = p_user_id and adult_attested_at is not null
  );
$$;

-- -----------------------------------------------------------------------------
-- Compagnon : seuils centralisés, stade calculé
-- -----------------------------------------------------------------------------
create table public.companion_stages (
  stage    smallint primary key check (stage between 1 and 3),
  min_xp   integer not null unique check (min_xp >= 0),
  label_fr text not null,
  constraint first_stage_starts_at_zero check (stage <> 1 or min_xp = 0)
);

insert into public.companion_stages (stage, min_xp, label_fr) values
  (1, 0,   'Bébé'),
  (2, 50,  'Jeune compagnon'),
  (3, 150, 'Compagnon évolué');

create function public.companion_stage(p_xp integer)
returns smallint
language sql
stable
set search_path = ''
as $$
  select max(stage) from public.companion_stages where min_xp <= greatest(p_xp, 0);
$$;

-- -----------------------------------------------------------------------------
-- Progression par langue : clé primaire (user_id, language_code)
-- -----------------------------------------------------------------------------
create table public.language_progress (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  language_code    text not null references public.languages (code),
  xp               integer not null default 0 check (xp >= 0),
  started_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  primary key (user_id, language_code)
);

-- -----------------------------------------------------------------------------
-- Contenu : concept (sens, indépendant de la langue) -> élément linguistique
-- (forme validée dans une langue) -> défi.
-- -----------------------------------------------------------------------------
create table public.concepts (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique check (key ~ '^[a-z0-9_]+$'),
  kind       public.item_kind not null,
  gloss_fr   text not null check (char_length(btrim(gloss_fr)) > 0),
  image_path text  -- aucune illustration n'existe encore
);

create table public.linguistic_items (
  id                 uuid primary key default gen_random_uuid(),
  concept_id         uuid not null references public.concepts (id),
  language_code      text not null references public.languages (code),
  text               text not null check (char_length(btrim(text)) between 1 and 300),
  variant_of         uuid references public.linguistic_items (id),
  region             text,
  status             public.item_status not null default 'proposed',
  source             text not null,
  source_ref         text,
  validated_by_label text,   -- libellé, pas une identité personnelle
  validated_on       date,
  created_at         timestamptz not null default now(),
  unique (language_code, concept_id, text),
  unique (id, language_code),
  constraint validated_has_provenance
    check (status <> 'validated' or (validated_on is not null and validated_by_label is not null))
);

create index linguistic_items_concept_idx on public.linguistic_items (concept_id);

create table public.challenges (
  id              uuid primary key default gen_random_uuid(),
  language_code   text not null references public.languages (code),
  item_id         uuid not null,
  instruction_key text not null default 'say_word',
  position        smallint not null check (position > 0),
  is_active       boolean not null default false,
  unique (id, language_code),
  unique (language_code, position),
  -- l'élément appartient forcément à la langue du défi
  foreign key (item_id, language_code) references public.linguistic_items (id, language_code)
);

create index challenges_item_idx on public.challenges (item_id);

-- Un défi actif doit porter sur un élément linguistique validé.
create function private.check_challenge_item()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_active and not exists (
    select 1 from public.linguistic_items i where i.id = new.item_id and i.status = 'validated'
  ) then
    raise exception 'Un défi actif doit porter sur un élément linguistique validé' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger challenges_item_validated
  before insert or update on public.challenges
  for each row execute function private.check_challenge_item();

-- -----------------------------------------------------------------------------
-- Emplacements de dépôt : le serveur délivre une clé aléatoire (audio_key),
-- seule autorisation de déposer un fichier « c/{audio_key}.{ext} ».
-- -----------------------------------------------------------------------------
create table public.upload_slots (
  audio_key     uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  language_code text not null,
  challenge_id  uuid not null,
  created_at    timestamptz not null default now(),
  expires_at    timestamptz not null,
  used_at       timestamptz,
  foreign key (challenge_id, language_code) references public.challenges (id, language_code),
  foreign key (user_id, language_code) references public.language_progress (user_id, language_code) on delete cascade
);

create index upload_slots_user_idx on public.upload_slots (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Contributions : une ligne par tentative, jamais écrasée.
-- -----------------------------------------------------------------------------
create table public.contributions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  language_code    text not null,
  challenge_id     uuid not null,
  item_id          uuid not null references public.linguistic_items (id),
  item_text        text not null,                  -- copie figée du texte demandé
  audio_key        uuid not null unique,           -- clé opaque, sans lien avec l'utilisateur
  storage_path     text not null unique,           -- c/{audio_key}.{ext}
  mime_type        text not null,                  -- DÉCLARÉ par le client au dépôt (Content-Type) : pas une preuve du format
  size_bytes       integer not null check (size_bytes > 0),  -- mesurée par Storage
  duration_ms      integer not null,               -- déclaré par le navigateur
  precheck         jsonb not null,                 -- mesures déclarées, indicatives
  is_demo          boolean not null,               -- copié du profil à la soumission
  status           public.contribution_status not null default 'awaiting_review',
  community_result public.community_result not null default 'pending',
  licence          text,                           -- NULL tant qu'aucune licence n'est décidée
  created_at       timestamptz not null default now(),
  withdrawn_at     timestamptz,
  audio_deleted_at timestamptz,                    -- confirmé par le serveur après suppression
  foreign key (challenge_id, language_code) references public.challenges (id, language_code),
  foreign key (user_id, language_code) references public.language_progress (user_id, language_code) on delete cascade,
  constraint withdrawn_consistency check ((status = 'withdrawn') = (withdrawn_at is not null)),
  constraint storage_path_is_opaque check (storage_path ~ ('^c/' || audio_key::text || '\.(webm|ogg|mp4|m4a|wav)$'))
);

create index contributions_user_idx  on public.contributions (user_id, created_at desc);

-- Un retrait est définitif : aucun UPDATE (RPC ou SQL d'administration)
-- ne peut réactiver la contribution ni changer son fichier.
create function private.protect_withdrawn()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'withdrawn'
     and (new.status <> 'withdrawn' or new.storage_path <> old.storage_path or new.audio_key <> old.audio_key) then
    raise exception 'Une contribution retirée ne peut pas être réactivée' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger contributions_withdrawn_is_final
  before update on public.contributions
  for each row execute function private.protect_withdrawn();
create index contributions_queue_idx on public.contributions (language_code, status, is_demo);

-- -----------------------------------------------------------------------------
-- Validation communautaire
-- -----------------------------------------------------------------------------
create table public.review_assignments (
  id              uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  reviewer_id     uuid not null references public.profiles (id) on delete cascade,
  assigned_at     timestamptz not null default now(),
  expires_at      timestamptz not null,
  unique (contribution_id, reviewer_id)   -- jamais deux fois le même enregistrement
);

create index review_assignments_reviewer_idx on public.review_assignments (reviewer_id);

create table public.reviews (
  id              uuid primary key default gen_random_uuid(),
  assignment_id   uuid not null unique references public.review_assignments (id) on delete cascade,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  reviewer_id     uuid not null references public.profiles (id) on delete cascade,
  verdict         public.review_verdict not null,
  reason          public.review_reason,
  created_at      timestamptz not null default now(),
  unique (contribution_id, reviewer_id)
);

create index reviews_reviewer_idx on public.reviews (reviewer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Décisions linguistiques officielles : historique append-only.
-- La dernière décision fait foi (contributions.status).
-- -----------------------------------------------------------------------------
create table public.official_decisions (
  id              bigint generated always as identity primary key,
  contribution_id uuid not null references public.contributions (id) on delete cascade,
  decided_by      uuid references public.profiles (id) on delete set null,
  decision        public.official_decision not null,
  justification   text check (justification is null or char_length(btrim(justification)) between 1 and 1000),
  created_at      timestamptz not null default now(),
  constraint justification_required check (decision = 'accepted' or justification is not null)
);

create index official_decisions_contribution_idx on public.official_decisions (contribution_id);

-- -----------------------------------------------------------------------------
-- Quiz (activité non vocale, ouverte aux mineurs) : associer un mot à son sens.
-- Une complétion récompensée par défi et par jour (UTC).
-- -----------------------------------------------------------------------------
create table public.quiz_completions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  language_code text not null,
  challenge_id  uuid not null,
  completed_on  date not null default ((now() at time zone 'utc')::date),
  created_at    timestamptz not null default now(),
  unique (user_id, challenge_id, completed_on),
  foreign key (challenge_id, language_code) references public.challenges (id, language_code),
  foreign key (user_id, language_code) references public.language_progress (user_id, language_code) on delete cascade
);

-- -----------------------------------------------------------------------------
-- XP : journal append-only, une récompense au plus par action.
-- Pas de clé étrangère vers la source : l'XP est conservée après un retrait.
-- -----------------------------------------------------------------------------
create table public.xp_events (
  id            bigint generated always as identity primary key,
  user_id       uuid not null,
  language_code text not null,
  source        public.xp_source not null,
  source_id     uuid not null,
  amount        integer not null check (amount > 0),
  created_at    timestamptz not null default now(),
  unique (source, source_id),
  foreign key (user_id, language_code) references public.language_progress (user_id, language_code) on delete cascade
);

create function private.award_xp(
  p_user_id uuid, p_language_code text, p_source public.xp_source, p_source_id uuid, p_amount integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  insert into public.xp_events (user_id, language_code, source, source_id, amount)
  values (p_user_id, p_language_code, p_source, p_source_id, p_amount)
  on conflict (source, source_id) do nothing
  returning id into v_id;

  if v_id is null then
    return false;  -- déjà récompensé
  end if;

  update public.language_progress
  set xp = xp + p_amount, last_activity_at = now()
  where user_id = p_user_id and language_code = p_language_code;
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- File de suppression des fichiers audio (schéma privé : non exposé par l'API).
-- Alimentée par le retrait, la purge démo et la détection d'orphelins ;
-- vidée par un processus local (clé privilégiée) via l'API Storage. Le
-- serveur CONFIRME lui-même l'absence du fichier avant de marquer « supprimé ».
-- Ne contient qu'un chemin opaque : aucune donnée personnelle.
-- -----------------------------------------------------------------------------
create table private.audio_deletions (
  id              bigint generated always as identity primary key,
  -- Seuls les fichiers du circuit des contributions peuvent être supprimés :
  -- aucun autre chemin (ancien Mode 2, autre bucket) ne peut entrer en file.
  storage_path    text not null unique
                  check (storage_path ~ '^c/[0-9a-f-]{36}\.(webm|ogg|mp4|m4a|wav)$'),
  reason          text not null check (reason in ('withdrawn', 'orphan', 'demo_purge')),
  requested_at    timestamptz not null default now(),
  attempts        integer not null default 0,
  last_attempt_at timestamptz,
  last_error      text,
  deleted_at      timestamptz
);

create function private.enqueue_audio_deletion(p_storage_path text, p_reason text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.audio_deletions (storage_path, reason)
  values (p_storage_path, p_reason)
  on conflict (storage_path) do nothing;
$$;

-- -----------------------------------------------------------------------------
-- Pré-contrôle technique déclaré par le navigateur. INDICATIF : un client
-- modifié peut mentir. Il ne prouve jamais que la prononciation est correcte.
-- -----------------------------------------------------------------------------
create function private.precheck_ok(p jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p is null
     or jsonb_typeof(p -> 'peak') is distinct from 'number'
     or jsonb_typeof(p -> 'clipped_ratio') is distinct from 'number'
     or jsonb_typeof(p -> 'voiced_ratio') is distinct from 'number' then
    return false;
  end if;
  return (p ->> 'peak')::numeric between 0.02 and 1          -- pas un silence
     and (p ->> 'clipped_ratio')::numeric between 0 and 0.01  -- saturation limitée
     and (p ->> 'voiced_ratio')::numeric between 0.1 and 1;   -- de la voix détectée
end;
$$;

-- -----------------------------------------------------------------------------
-- Éligibilité au corpus de référence (entraînement de modèles)
-- -----------------------------------------------------------------------------
create function private.is_corpus_eligible(p_contribution_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.contributions c
    join public.linguistic_items i on i.id = c.item_id
    where c.id = p_contribution_id
      and c.status = 'accepted'                          -- décision officielle
      and c.withdrawn_at is null                         -- pas de retrait
      and not c.is_demo                                  -- jamais de démo
      and i.status = 'validated'                         -- contenu toujours validé
      and private.precheck_ok(c.precheck)                -- qualité technique
      and c.licence is not null                          -- licence décidée et acceptée
      and private.has_consent(c.user_id, 'training')     -- consentement en vigueur
  );
$$;

-- Progression lisible par le client, avec le stade du compagnon calculé.
create view public.my_language_progress
with (security_invoker = true) as
  select p.user_id, p.language_code, l.name_fr as language_name, p.xp,
         p.started_at, p.last_activity_at,
         public.companion_stage(p.xp) as companion_stage,
         (select min(s.min_xp) from public.companion_stages s where s.min_xp > p.xp) as next_stage_xp
  from public.language_progress p
  join public.languages l on l.code = p.language_code;

-- -----------------------------------------------------------------------------
-- Accès à l'audio d'une contribution non retirée :
--   - son auteur ;
--   - un évaluateur avec affectation ACTIVE, si l'auteur consent à l'écoute communautaire ;
--   - un linguiste, si l'auteur consent à l'écoute linguistique, dans le même
--     monde (démo / réel) et hors contributions qu'il a lui-même évaluées ;
--   - un researcher, pour le corpus éligible uniquement.
-- Jamais d'accès global.
-- -----------------------------------------------------------------------------
create function private.can_read_contribution_audio(p_object_name text)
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
          private.has_consent(c.user_id, 'community_review')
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

-- Dépôt autorisé seulement dans un emplacement délivré à l'appelant, encore
-- valide et inutilisé, par un adulte ayant consenti à la collecte.
create function private.can_upload_contribution_audio(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_object_name ~ '^c/[0-9a-f-]{36}\.(webm|ogg|mp4|m4a|wav)$'
     and exists (
       select 1 from public.upload_slots s
       where s.audio_key::text = substring(p_object_name from 3 for 36)
         and s.user_id = (select auth.uid())
         and s.used_at is null
         and s.expires_at > now()
     )
     and private.is_adult((select auth.uid()))
     and private.has_consent((select auth.uid()), 'collection');
$$;

-- =============================================================================
-- Droits et RLS
-- =============================================================================
revoke all on public.languages, public.companion_stages, public.language_progress,
  public.concepts, public.linguistic_items, public.challenges, public.upload_slots,
  public.contributions, public.review_assignments, public.reviews,
  public.official_decisions, public.quiz_completions, public.xp_events,
  public.my_language_progress
  from anon, authenticated;

grant select on public.languages, public.companion_stages, public.language_progress,
  public.concepts, public.linguistic_items, public.challenges, public.upload_slots,
  public.contributions, public.review_assignments, public.reviews,
  public.official_decisions, public.quiz_completions, public.xp_events,
  public.my_language_progress
  to authenticated;

revoke all on private.audio_deletions from public, anon, authenticated;

alter table public.languages          enable row level security;
alter table public.companion_stages   enable row level security;
alter table public.language_progress  enable row level security;
alter table public.concepts           enable row level security;
alter table public.linguistic_items   enable row level security;
alter table public.challenges         enable row level security;
alter table public.upload_slots       enable row level security;
alter table public.contributions      enable row level security;
alter table public.review_assignments enable row level security;
alter table public.reviews            enable row level security;
alter table public.official_decisions enable row level security;
alter table public.quiz_completions   enable row level security;
alter table public.xp_events          enable row level security;

create policy "languages: lecture" on public.languages
  for select to authenticated using (true);

create policy "companion_stages: lecture" on public.companion_stages
  for select to authenticated using (true);

create policy "concepts: lecture" on public.concepts
  for select to authenticated using (true);

create policy "linguistic_items: validés, ou tous pour un linguiste" on public.linguistic_items
  for select to authenticated using (status = 'validated' or private.has_role('validator'));

create policy "challenges: actifs" on public.challenges
  for select to authenticated using (is_active);

create policy "language_progress: la sienne" on public.language_progress
  for select to authenticated using (user_id = (select auth.uid()));

create policy "upload_slots: les siens" on public.upload_slots
  for select to authenticated using (user_id = (select auth.uid()));

create policy "quiz_completions: les siennes" on public.quiz_completions
  for select to authenticated using (user_id = (select auth.uid()));

create policy "xp_events: les siens" on public.xp_events
  for select to authenticated using (user_id = (select auth.uid()));

-- L'auteur voit toujours la ligne (y compris retirée : trace minimale).
create policy "contributions: les siennes" on public.contributions
  for select to authenticated using (user_id = (select auth.uid()));

-- Les linguistes n'ont AUCUN accès direct à cette table (qui contient
-- user_id) : ils passent par public.linguist_queue(), pseudonyme.

-- Les researchers n'ont AUCUN accès direct à cette table : ils passent par
-- public.researcher_corpus(), pseudonyme.

create policy "review_assignments: les siennes" on public.review_assignments
  for select to authenticated using (reviewer_id = (select auth.uid()));

-- Chacun ne voit que ses propres avis. L'auteur d'une contribution ne voit
-- que le résultat agrégé (community_result) ; les linguistes reçoivent des
-- décomptes agrégés via public.linguist_queue(), sans identifiant d'évaluateur.
create policy "reviews: les siens" on public.reviews
  for select to authenticated using (reviewer_id = (select auth.uid()));

-- L'auteur n'a pas d'accès direct (decided_by y figure) : il passe par
-- public.my_contribution_decisions(), sans identifiant de linguiste.
create policy "official_decisions: linguiste" on public.official_decisions
  for select to authenticated using (private.has_role('validator'));

-- Storage : lecture de l'audio des contributions (s'ajoute à la politique
-- existante « lecture contrôlée », qui ne concerne que les dossiers {user_id}/).
create policy "audio: contributions (auteur, affectation, linguiste, corpus)"
  on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and private.can_read_contribution_audio(name));

-- Storage : fermeture du dépôt hérité du Mode 2 (migration 20261214210227,
-- chemins « {user_id}/{recording_id}.{ext} »). Il ne reste qu'un seul circuit
-- de dépôt : celui des contributions ci-dessous. Les politiques de lecture et
-- de suppression héritées sont conservées : elles ne concernent que les
-- dossiers « {user_id}/ » et ne donnent aucun accès aux fichiers « c/ ».
drop policy "audio: dépôt dans son dossier avec consentement" on storage.objects;

-- Ancien circuit : plus aucune lecture par un tiers. La table recordings
-- contient user_id et les chemins « {user_id}/… » contiennent l'identifiant
-- du compte : linguistes et researchers n'y ont plus accès (pseudonymat).
-- L'auteur garde l'accès à ses propres lignes et fichiers.
-- A4 : les RPC de l'ancien circuit ne sont plus appelables par les clients.
-- Restent : record_consent (consentements, utilisé partout) et
-- withdraw_recording (droit de retrait de l'auteur sur d'anciennes données).
revoke execute on function
  public.create_recording(uuid, uuid, text, text, integer),
  public.submit_transcript(uuid, text),
  public.validate_recording(uuid, public.validation_decision, text)
  from authenticated;

-- A8 : limite du bucket alignée sur le contrôle serveur (cfg max_audio_bytes).
update storage.buckets set file_size_limit = 1048576 where id = 'recordings';

drop policy "recordings: validateur (hors retirés)" on public.recordings;
drop policy "recordings: researcher (éligibles IA)" on public.recordings;
drop policy "audio: lecture contrôlée" on storage.objects;
create policy "audio: lecture de son propre dossier (ancien circuit)"
  on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Storage : dépôt d'un fichier de contribution dans un emplacement délivré.
-- Aucune politique UPDATE : pas d'écrasement. Aucune politique DELETE :
-- la suppression passe uniquement par la file serveur.
create policy "audio: dépôt dans un emplacement de contribution"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and private.can_upload_contribution_audio(name));

-- Storage : politique RESTRICTIVE (ET logique avec toutes les autres).
-- Aucun dépôt de voix sans attestation de majorité, quel que soit le chemin.
create policy "audio: dépôt réservé aux adultes"
  on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'recordings' or private.is_adult((select auth.uid())));

-- =============================================================================
-- RPC joueurs (security definer, search_path vide, auth.uid() obligatoire)
-- =============================================================================

-- Attestation de majorité (déclarative : aucune vérification d'identité).
create function public.attest_adult()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_at  timestamptz;
begin
  update public.profiles
  set adult_attested_at = coalesce(adult_attested_at, now())
  where id = v_uid
  returning adult_attested_at into v_at;
  return v_at;
end;
$$;

-- Démarre une langue disponible ou reprend la progression existante.
-- INSERT ... ON CONFLICT DO NOTHING : une progression existante n'est jamais modifiée.
create function public.start_or_resume_language(p_language_code text)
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
        join public.linguistic_items i on i.id = c.item_id
        where c.language_code = l.code and c.is_active and i.status = 'validated'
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

-- Quiz : le serveur vérifie la réponse (concept choisi = concept du défi).
-- XP au plus une fois par défi et par jour. Ouvert aux mineurs.
create function public.answer_quiz(p_challenge_id uuid, p_concept_id uuid)
returns table (correct boolean, xp_awarded integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid     uuid := private.require_uid();
  v_lang    text;
  v_concept uuid;
  v_id      uuid;
  v_xp      integer := 0;
begin
  select c.language_code, i.concept_id into v_lang, v_concept
  from public.challenges c
  join public.linguistic_items i on i.id = c.item_id
  where c.id = p_challenge_id and c.is_active and i.status = 'validated';
  if v_lang is null then
    raise exception 'Défi inconnu ou inactif' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.language_progress where user_id = v_uid and language_code = v_lang
  ) then
    raise exception 'Langue non démarrée' using errcode = '22023';
  end if;

  if v_concept = p_concept_id then
    insert into public.quiz_completions (user_id, language_code, challenge_id)
    values (v_uid, v_lang, p_challenge_id)
    on conflict (user_id, challenge_id, completed_on) do nothing
    returning id into v_id;

    if v_id is not null and private.award_xp(v_uid, v_lang, 'quiz', v_id, private.cfg('xp_quiz')) then
      v_xp := private.cfg('xp_quiz');
    end if;
  end if;

  return query select v_concept = p_concept_id, v_xp;
end;
$$;

-- Étape 1 de l'enregistrement : délivre une clé de dépôt opaque.
-- Le client dépose ensuite « c/{audio_key}.{ext} », puis appelle
-- submit_contribution. Les contrôles d'accès sont faits ici ET au dépôt.
create function public.begin_contribution(p_challenge_id uuid)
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
  join public.linguistic_items i on i.id = c.item_id
  join public.languages l on l.code = c.language_code
  where c.id = p_challenge_id and c.is_active and i.status = 'validated' and l.status = 'available';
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

-- Étape 2 : déclare la contribution APRÈS le dépôt du fichier.
-- Idempotente : un second appel avec la même clé renvoie la même ligne
-- et n'attribue pas d'XP supplémentaire.
create function public.submit_contribution(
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

  select i.id, i.text into v_item_id, v_item_text
  from public.challenges c
  join public.linguistic_items i on i.id = c.item_id
  join public.languages l on l.code = c.language_code
  where c.id = v_slot.challenge_id and c.is_active and i.status = 'validated' and l.status = 'available';
  if v_item_id is null then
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
    user_id, language_code, challenge_id, item_id, item_text, audio_key, storage_path,
    mime_type, size_bytes, duration_ms, precheck, is_demo, status, community_result
  ) values (
    v_uid, v_slot.language_code, v_slot.challenge_id, v_item_id, v_item_text, p_audio_key, v_name,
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

-- Demande un enregistrement à évaluer. Attribution aléatoire faite par le
-- serveur : on ne choisit pas ce qu'on évalue. Renvoie l'affectation active
-- existante si l'évaluateur en a déjà une. Aucune ligne = rien à évaluer.
-- Ne renvoie AUCUNE information sur l'auteur.
create function public.request_review(p_language_code text)
returns table (
  assignment_id   uuid,
  contribution_id uuid,
  item_text       text,
  storage_path    text,
  expires_at      timestamptz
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
    select a.id, c.id, c.item_text, c.storage_path, a.expires_at
    from public.review_assignments a
    join public.contributions c on c.id = a.contribution_id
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
    select a.id, c.id, c.item_text, c.storage_path, a.expires_at
    from public.review_assignments a
    join public.contributions c on c.id = a.contribution_id
    where a.id = v_aid;
end;
$$;

-- Rend un avis sur une affectation, puis agrège :
--   3 avis décisifs unanimes ...... « correct » ou « incorrect » ;
--   3 avis décisifs en désaccord .. « disputed » ;
--   5 avis sans 3 décisifs ........ « inconclusive ».
-- Dans tous les cas la contribution passe en attente de décision officielle :
-- la communauté ne tranche jamais.
create function public.submit_review(
  p_assignment_id uuid,
  p_verdict       public.review_verdict,
  p_reason        public.review_reason default null
)
returns public.reviews
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := private.require_uid();
  v_a         public.review_assignments;
  v_c         public.contributions;
  v_review    public.reviews;
  v_decisive  integer;
  v_correct   integer;
  v_incorrect integer;
  v_total     integer;
begin
  if not private.is_adult(v_uid) then
    raise exception 'L''évaluation audio est réservée aux adultes' using errcode = '42501';
  end if;

  select * into v_a from public.review_assignments where id = p_assignment_id and reviewer_id = v_uid;
  if not found then
    raise exception 'Affectation introuvable' using errcode = '22023';
  end if;
  if exists (select 1 from public.reviews where assignment_id = p_assignment_id) then
    raise exception 'Avis déjà donné pour cette affectation' using errcode = '23505';
  end if;
  if v_a.expires_at <= now() then
    raise exception 'Affectation expirée' using errcode = '22023';
  end if;

  -- Verrou : agrégation sérialisée par contribution.
  select * into v_c from public.contributions where id = v_a.contribution_id for update;
  if v_c.user_id = v_uid then
    raise exception 'Impossible d''évaluer sa propre contribution' using errcode = '42501';
  end if;
  if v_c.status <> 'awaiting_review' then
    raise exception 'Cette contribution n''attend plus d''avis' using errcode = '22023';
  end if;

  -- A3 : le consentement de l'auteur à l'écoute communautaire est revérifié.
  -- S'il a été retiré (ou n'est plus valide), l'affectation est fermée SANS
  -- verdict ni XP et la fonction renvoie NULL. Pas d'exception ici : elle
  -- annulerait aussi la fermeture de l'affectation.
  if not private.has_consent(v_c.user_id, 'community_review') then
    update public.review_assignments set expires_at = least(expires_at, now()) where id = v_a.id;
    return null;
  end if;

  insert into public.reviews (assignment_id, contribution_id, reviewer_id, verdict, reason)
  values (p_assignment_id, v_c.id, v_uid, p_verdict, p_reason)
  returning * into v_review;

  perform private.award_xp(
    v_uid, v_c.language_code, 'review', v_review.id,
    case when p_verdict = 'unsure' then private.cfg('xp_review_unsure') else private.cfg('xp_review_decisive') end
  );

  select count(*) filter (where verdict <> 'unsure'),
         count(*) filter (where verdict = 'correct'),
         count(*) filter (where verdict = 'incorrect'),
         count(*)
    into v_decisive, v_correct, v_incorrect, v_total
  from public.reviews where contribution_id = v_c.id;

  if v_decisive >= private.cfg('decisive_reviews_required') then
    update public.contributions
    set status = 'awaiting_decision',
        community_result = case
          when v_correct = v_decisive then 'correct'
          when v_incorrect = v_decisive then 'incorrect'
          else 'disputed'
        end::public.community_result
    where id = v_c.id;
  elsif v_total >= private.cfg('max_assignments') then
    update public.contributions
    set status = 'awaiting_decision', community_result = 'inconclusive'
    where id = v_c.id;
  end if;

  return v_review;
end;
$$;

-- Décision linguistique officielle (rôle validator). Seule une décision
-- « accepted » peut rendre une contribution éligible au corpus.
create function public.decide_contribution(
  p_contribution_id uuid,
  p_decision        public.official_decision,
  p_justification   text default null
)
returns public.official_decisions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := private.require_uid();
  v_c    public.contributions;
  v_just text := nullif(btrim(coalesce(p_justification, '')), '');
  v_row  public.official_decisions;
begin
  if not private.has_role('validator') then
    raise exception 'Rôle de validateur linguistique requis' using errcode = '42501';
  end if;

  select * into v_c from public.contributions where id = p_contribution_id for update;
  if not found then
    raise exception 'Contribution introuvable' using errcode = '22023';
  end if;
  if v_c.status = 'withdrawn' then
    raise exception 'Contribution retirée par son auteur' using errcode = '22023';
  end if;
  if not private.has_consent(v_c.user_id, 'linguistic_review') then
    raise exception 'L''auteur n''a pas consenti à l''écoute linguistique' using errcode = '42501';
  end if;
  if v_c.user_id = v_uid then
    raise exception 'Impossible de décider sur sa propre contribution' using errcode = '42501';
  end if;
  if exists (select 1 from public.reviews where contribution_id = v_c.id and reviewer_id = v_uid) then
    raise exception 'Conflit d''intérêts : vous avez déjà évalué cette contribution' using errcode = '42501';
  end if;
  if v_c.is_demo is distinct from (select is_demo from public.profiles where id = v_uid) then
    raise exception 'Les comptes de démonstration et réels sont isolés' using errcode = '42501';
  end if;
  if p_decision <> 'accepted' and v_just is null then
    raise exception 'Une justification est obligatoire pour cette décision' using errcode = '22023';
  end if;

  insert into public.official_decisions (contribution_id, decided_by, decision, justification)
  values (v_c.id, v_uid, p_decision, v_just)
  returning * into v_row;

  update public.contributions
  set status = p_decision::text::public.contribution_status
  where id = v_c.id;

  return v_row;
end;
$$;

-- File de travail des linguistes : PSEUDONYME. Aucun identifiant de compte
-- (ni auteur, ni évaluateur), aucune date précise (jour seulement), ordre
-- indépendant du moment de dépôt. Seules les contributions dont l'auteur
-- consent à l'écoute linguistique sont listées ; ni les siennes, ni celles
-- qu'on a évaluées soi-même (conflit d'intérêts), ni celles de l'autre monde
-- (démo / réel).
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
               when 'not_applicable' then 4 when 'correct' then 5 else 6 end,
             c.id;  -- identifiant aléatoire : n'indique pas l'ordre de dépôt
end;
$$;

-- Décisions officielles sur SES contributions, sans l'identifiant du linguiste.
create function public.my_contribution_decisions()
returns table (
  contribution_id uuid,
  decision        public.official_decision,
  justification   text,
  decided_on      date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := private.require_uid();
begin
  return query
    select d.contribution_id, d.decision, d.justification, (d.created_at at time zone 'utc')::date
    from public.official_decisions d
    join public.contributions c on c.id = d.contribution_id
    where c.user_id = v_uid
    order by d.contribution_id, d.id;
end;
$$;

-- Corpus de référence pour les researchers : PSEUDONYME. Uniquement les
-- contributions éligibles (décision officielle « accepted », non retirée,
-- non démo, contenu validé, qualité technique, licence décidée, consentement
-- d'entraînement en vigueur). Aucun identifiant de compte (ni auteur, ni
-- évaluateur, ni linguiste), aucune date précise (mois seulement), ordre
-- indépendant du moment de dépôt.
create function public.researcher_corpus(p_language_code text default null)
returns table (
  contribution_id          uuid,
  language_code            text,
  concept_key              text,
  gloss_fr                 text,
  item_text                text,
  storage_path             text,
  mime_type                text,
  duration_ms              integer,
  licence                  text,
  submitted_month          date,
  corpus_eligible          boolean,
  training_consent_version text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_uid();
  if not private.has_role('researcher') then
    raise exception 'Rôle researcher requis' using errcode = '42501';
  end if;

  return query
    select c.id, c.language_code, k.key, k.gloss_fr, c.item_text, c.storage_path,
           c.mime_type, c.duration_ms, c.licence,
           date_trunc('month', c.created_at at time zone 'utc')::date,
           true,
           -- l'éligibilité exige un accord à la version COURANTE du texte
           (select t.version from public.consent_texts t where t.scope = 'training' and t.is_current)
    from public.contributions c
    join public.linguistic_items i on i.id = c.item_id
    join public.concepts k on k.id = i.concept_id
    where private.is_corpus_eligible(c.id)
      and (p_language_code is null or c.language_code = p_language_code)
    order by c.id;  -- identifiant aléatoire : n'indique pas l'ordre de dépôt
end;
$$;

-- Retrait par l'auteur. Effets immédiats, dans la même transaction :
--   - statut « withdrawn » : exclue du corpus, des évaluations, des décisions ;
--   - audio illisible pour TOUS, auteur compris (politiques Storage) ;
--   - affectations en cours fermées ; mesures techniques effacées ;
--   - suppression du fichier mise en file côté serveur.
-- Conservés (trace minimale) : identifiant, langue, défi, dates, avis et
-- décisions déjà rendus, XP gagnée.
create function public.withdraw_contribution(p_contribution_id uuid)
returns public.contributions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_uid();
  v_c   public.contributions;
begin
  select * into v_c from public.contributions where id = p_contribution_id for update;
  if not found or v_c.user_id <> v_uid then
    raise exception 'Contribution introuvable' using errcode = '22023';
  end if;
  if v_c.status = 'withdrawn' then
    return v_c;  -- idempotent
  end if;

  update public.contributions
  set status = 'withdrawn', withdrawn_at = now(), precheck = '{}'::jsonb
  where id = v_c.id
  returning * into v_c;

  update public.review_assignments a
  set expires_at = least(a.expires_at, now())
  where a.contribution_id = v_c.id
    and not exists (select 1 from public.reviews r where r.assignment_id = a.id);

  perform private.enqueue_audio_deletion(v_c.storage_path, 'withdrawn');
  return v_c;
end;
$$;

-- =============================================================================
-- RPC du processus de suppression (rôle service_role UNIQUEMENT).
-- Utilisées par supabase/janitor/audio_janitor.py, exécuté localement avec la
-- clé privilégiée, jamais par le navigateur.
-- =============================================================================

-- Détecte et met en file : fichiers de contributions retirées, fichiers sans
-- contribution (dépôt abandonné, compte supprimé) passé le délai de grâce.
-- Supprime aussi les emplacements expirés depuis plus d'un jour.
create function public.audio_enqueue_orphans()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  insert into private.audio_deletions (storage_path, reason)
  select o.name, case when c.id is null then 'orphan' else 'withdrawn' end
  from storage.objects o
  left join public.contributions c on c.storage_path = o.name
  where o.bucket_id = 'recordings'
    and o.name like 'c/%'
    and (
      c.status = 'withdrawn'
      or (
        c.id is null
        and o.created_at < now() - make_interval(mins => private.cfg('orphan_grace_minutes'))
        and not exists (
          select 1 from public.upload_slots s
          where s.audio_key::text = substring(o.name from 3 for 36)
            and s.used_at is null
            and s.expires_at > now() - make_interval(mins => private.cfg('submit_grace_minutes'))
        )
      )
    )
  on conflict (storage_path) do nothing;
  get diagnostics v_n = row_count;

  delete from public.upload_slots
  where used_at is null and expires_at < now() - interval '1 day';

  return v_n;
end;
$$;

-- Réserve des suppressions à tenter (avec délai croissant entre tentatives).
create function public.audio_deletion_claim(p_limit integer default 20)
returns table (deletion_id bigint, storage_path text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with picked as (
    select d.id from private.audio_deletions d
    where d.deleted_at is null
      -- Jamais abandonnée : après chaque échec, délai doublé, plafonné à 60 min.
      -- Une ligne avec beaucoup de tentatives signale un problème à examiner.
      and (d.last_attempt_at is null
           or d.last_attempt_at < now() - make_interval(mins => least(60, (2 ^ least(d.attempts, 6))::integer)))  -- exposant plafonné : pas de débordement
    order by d.requested_at
    limit greatest(1, least(coalesce(p_limit, 20), 100))
    for update skip locked
  )
  update private.audio_deletions d
  set attempts = d.attempts + 1, last_attempt_at = now()
  from picked
  where d.id = picked.id
  returning d.id, d.storage_path;
end;
$$;

-- Le serveur VÉRIFIE lui-même que le fichier a disparu de Storage avant de
-- marquer la suppression comme faite ; sinon l'échec est journalisé et la
-- suppression sera retentée.
create function public.audio_deletion_confirm(p_deletion_id bigint, p_error text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_d private.audio_deletions;
begin
  select * into v_d from private.audio_deletions where id = p_deletion_id for update;
  if not found then
    raise exception 'Suppression inconnue' using errcode = '22023';
  end if;

  if exists (select 1 from storage.objects where bucket_id = 'recordings' and name = v_d.storage_path) then
    update private.audio_deletions
    set last_error = left(coalesce(nullif(btrim(p_error), ''), 'Fichier toujours présent après tentative'), 500)
    where id = v_d.id;
    return false;
  end if;

  update private.audio_deletions set deleted_at = now(), last_error = null where id = v_d.id;
  update public.contributions set audio_deleted_at = now()
  where storage_path = v_d.storage_path and audio_deleted_at is null;
  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- Purge des comptes de démonstration (après le hackathon). Exécutable
-- uniquement par un administrateur en SQL. Met les fichiers démo en file de
-- suppression, supprime les comptes démo (et en cascade leurs données) et
-- journalise des COMPTEURS (aucune donnée personnelle).
-- -----------------------------------------------------------------------------
create table private.demo_purge_log (
  id            bigint generated always as identity primary key,
  purged_at     timestamptz not null default now(),
  accounts      integer not null,
  contributions integer not null,
  audio_files   integer not null
);

create function private.purge_demo_accounts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accounts integer;
  v_contribs integer;
  v_files    integer;
begin
  select count(*) into v_accounts from public.profiles where is_demo;
  select count(*) into v_contribs from public.contributions where is_demo;

  insert into private.audio_deletions (storage_path, reason)
  select c.storage_path, 'demo_purge' from public.contributions c where c.is_demo
  on conflict (storage_path) do nothing;
  get diagnostics v_files = row_count;

  delete from public.contributions where is_demo;
  delete from auth.users u using public.profiles p where p.id = u.id and p.is_demo;
  -- Fichiers déposés sans soumission : rattrapés ensuite par audio_enqueue_orphans.

  insert into private.demo_purge_log (accounts, contributions, audio_files)
  values (v_accounts, v_contribs, v_files);
  return v_files;
end;
$$;

-- =============================================================================
-- Droits d'exécution : rien pour PUBLIC/anon ; le strict nécessaire pour
-- authenticated ; les RPC de suppression pour service_role seulement.
-- =============================================================================
revoke all on private.demo_purge_log from public, anon, authenticated;

revoke execute on function
  private.cfg(text),
  private.require_uid(),
  private.is_adult(uuid),
  private.check_challenge_item(),
  private.award_xp(uuid, text, public.xp_source, uuid, integer),
  private.enqueue_audio_deletion(text, text),
  private.precheck_ok(jsonb),
  private.is_corpus_eligible(uuid),
  private.can_read_contribution_audio(text),
  private.can_upload_contribution_audio(text),
  private.purge_demo_accounts(),
  public.companion_stage(integer),
  public.attest_adult(),
  public.start_or_resume_language(text),
  public.answer_quiz(uuid, uuid),
  public.begin_contribution(uuid),
  public.submit_contribution(uuid, integer, jsonb),
  public.request_review(text),
  public.submit_review(uuid, public.review_verdict, public.review_reason),
  public.decide_contribution(uuid, public.official_decision, text),
  public.withdraw_contribution(uuid),
  public.linguist_queue(text, boolean),
  public.researcher_corpus(text),
  public.my_contribution_decisions(),
  private.protect_withdrawn(),
  public.audio_enqueue_orphans(),
  public.audio_deletion_claim(integer),
  public.audio_deletion_confirm(bigint, text)
  from public, anon, authenticated, service_role;

-- Utilisées par les politiques RLS / vues : exécutables par authenticated.
grant execute on function
  private.is_adult(uuid),
  private.is_corpus_eligible(uuid),
  private.can_read_contribution_audio(text),
  private.can_upload_contribution_audio(text),
  public.companion_stage(integer)
  to authenticated;

-- RPC du produit.
grant execute on function
  public.attest_adult(),
  public.start_or_resume_language(text),
  public.answer_quiz(uuid, uuid),
  public.begin_contribution(uuid),
  public.submit_contribution(uuid, integer, jsonb),
  public.request_review(text),
  public.submit_review(uuid, public.review_verdict, public.review_reason),
  public.decide_contribution(uuid, public.official_decision, text),
  public.withdraw_contribution(uuid),
  public.linguist_queue(text, boolean),
  public.researcher_corpus(text),
  public.my_contribution_decisions()
  to authenticated;

-- RPC du processus de suppression : service_role uniquement.
grant execute on function
  public.audio_enqueue_orphans(),
  public.audio_deletion_claim(integer),
  public.audio_deletion_confirm(bigint, text)
  to service_role;

-- =============================================================================
-- Consentements : six finalités indépendantes. Nouvelle version de
-- « collection » (l'ancienne affirmait que l'équipe et les validateurs
-- écoutent : ce n'est plus son objet), et deux nouvelles finalités.
-- BROUILLONS NON VALIDÉS JURIDIQUEMENT : aucune collecte réelle avant
-- relecture par une personne compétente.
--   1. collecte .................... collection (v2)
--   2. écoute communautaire ........ community_review (v1)
--   3. écoute linguistique ......... linguistic_review (v1)
--   4. évaluation par modèles d'IA . ai_evaluation (v1 existante, inchangée)
--   5. entraînement de modèles ..... training (v1 existante, inchangée)
--   6. publication / partage ....... publication (v1 existante, inchangée)
-- =============================================================================
update public.consent_texts set is_current = false
where scope = 'collection' and is_current;

insert into public.consent_texts (scope, version, body_fr, is_current) values
('collection', '2026-12-v2-brouillon',
 'BROUILLON — texte non validé juridiquement. J''accepte que ma voix soit enregistrée lorsque je soumets une contribution, puis conservée de manière privée par SoussouVoice. Ma voix est une donnée personnelle : elle n''est pas anonyme. Cet accord n''autorise à lui seul aucune écoute ni aucune utilisation : chacune fait l''objet d''un accord distinct. Je peux retirer chaque enregistrement à tout moment : l''audio devient alors inaccessible, est supprimé de nos serveurs, et la contribution est exclue de toute utilisation future.',
 true),
('community_review', '2026-12-v1-brouillon',
 'BROUILLON — texte non validé juridiquement. J''accepte que mes enregistrements soient écoutés par d''autres joueurs adultes, qui donnent leur avis sur la prononciation. Ils n''ont accès ni à mon nom, ni à mon adresse e-mail, ni à un identifiant permettant de relier mes enregistrements entre eux, mais ils entendent ma voix. Sans cet accord, aucun joueur n''écoute mes enregistrements. Je peux retirer cet accord à tout moment pour les écoutes futures.',
 true),
('linguistic_review', '2026-12-v1-brouillon',
 'BROUILLON — texte non validé juridiquement. J''accepte que mes enregistrements soient écoutés par les linguistes habilités du projet, qui vérifient la prononciation et décident si ma contribution est validée. Ils n''ont accès ni à mon nom ni à mon adresse e-mail, mais ils entendent ma voix. Sans cet accord, mes enregistrements ne peuvent pas être validés officiellement. Je peux retirer cet accord à tout moment pour les écoutes futures.',
 true);

-- =============================================================================
-- Données linguistiques initiales : 16 entrées validées du lexique
-- (statut_linguistique = valide, vérifiées par « porteur du projet » le
-- 2026-12-14). Textes et traductions repris À L'IDENTIQUE ; les corrections
-- du lexique (francais_corrige) priment sur le texte source du corpus.
-- Le Pular est affiché « en préparation », sans aucun contenu.
-- =============================================================================
insert into public.languages (code, name_fr, status, sort_order) values
  ('sus', 'Soussou', 'available', 1),
  ('fuf', 'Pular', 'in_preparation', 2);

create temporary table seed_lexicon (
  position smallint, concept_key text, gloss_fr text, susu text, source text, class_id text
);

insert into seed_lexicon values
  (1,  'mother',  'Maman',  'n''ga',        'slr106',       '401'),
  (2,  'father',  'Papa',   'm''ba',        'slr106',       '402'),
  (3,  'yes',     'oui',    'iyo',          'slr106',       '206'),
  (4,  'no',      'non',    'ade',          'slr106',       '207'),
  (5,  'zero',    'zéro',   'fouyan',       'soussouvoice', '311'),
  (6,  'one',     'un',     'keren',        'slr106',       '302'),
  (7,  'two',     'deux',   'firin',        'slr106',       '303'),
  (8,  'three',   'trois',  'saxan',        'slr106',       '304'),
  (9,  'four',    'quatre', 'nani',         'slr106',       '305'),
  (10, 'five',    'cinq',   'souli',        'slr106',       '306'),
  (11, 'six',     'six',    'seny',         'slr106',       '307'),
  (12, 'seven',   'sept',   'solo firi',    'slr106',       '308'),
  (13, 'eight',   'huit',   'solomasaxan',  'slr106',       '309'),
  (14, 'nine',    'neuf',   'solomanani',   'slr106',       '310'),
  (15, 'nothing', 'rien',   'sese',         'slr106',       '301'),
  (16, 'savant',  'Savant', 'Korogba',      'slr106',       '101');

insert into public.concepts (key, kind, gloss_fr)
select concept_key, 'word', gloss_fr from seed_lexicon;

insert into public.linguistic_items
  (concept_id, language_code, text, status, source, source_ref, validated_by_label, validated_on)
select c.id, 'sus', s.susu, 'validated', s.source,
       'ml/lexicon/slr106_susu_lexicon.csv#class_id=' || s.class_id,
       'porteur du projet', date '2026-12-14'
from seed_lexicon s
join public.concepts c on c.key = s.concept_key;

insert into public.challenges (language_code, item_id, instruction_key, position, is_active)
select 'sus', i.id, 'say_word', s.position, true
from seed_lexicon s
join public.concepts c on c.key = s.concept_key
join public.linguistic_items i on i.concept_id = c.id and i.language_code = 'sus';

drop table seed_lexicon;
