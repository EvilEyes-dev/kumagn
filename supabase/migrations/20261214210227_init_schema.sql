-- =============================================================================
-- SoussouVoice — schéma initial
--
-- Principes :
--   1. RLS activée sur toutes les tables ; aucun accès pour le rôle "anon".
--   2. Les transitions d'état sensibles (création, transcription, validation,
--      retrait) passent par des fonctions RPC qui vérifient les règles métier.
--      Les clients n'ont PAS de droit UPDATE/DELETE direct sur ces tables.
--   3. Trois textes distincts : prompt_text (proposé), human_transcript
--      (saisi par un humain, jamais prérempli), asr_hypothesis (sortie modèle).
--   4. Consentements séparés par finalité, versionnés, en journal append-only.
--   5. Un enregistrement retiré, ou dont le consentement "ai_evaluation" n'est
--      plus valide, devient invisible pour le rôle researcher (table + audio).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Schéma "private" : fonctions utilitaires NON exposées par l'API REST.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('contributor', 'validator', 'researcher');

create type public.consent_scope as enum (
  'collection',     -- enregistrer et stocker la voix
  'ai_evaluation',  -- tester des modèles existants sur les enregistrements
  'training',       -- entraîner / fine-tuner un modèle (hors MVP, collecté)
  'publication'     -- publier les données dans un jeu de données ouvert (hors MVP)
);

create type public.recording_status as enum (
  'recorded',     -- audio déposé, pas encore transcrit
  'transcribed',  -- transcription humaine saisie, en attente de validation
  'validated',
  'rejected',
  'withdrawn'     -- retiré par le contributeur : inutilisable définitivement
);

create type public.validation_decision as enum ('validated', 'rejected');

-- -----------------------------------------------------------------------------
-- Profils (1-1 avec auth.users). Le rôle n'est modifiable que par un admin
-- via le dashboard / SQL editor : aucune politique UPDATE pour les clients.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       public.app_role not null default 'contributor',
  created_at timestamptz not null default now()
);

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = p_role
  );
$$;

-- -----------------------------------------------------------------------------
-- Consentements
-- consent_texts : le texte exact présenté, par finalité et version.
-- consent_events : journal append-only des décisions (accord ET retrait).
-- L'état courant = le dernier événement de l'utilisateur pour la finalité,
-- et il n'est valide que s'il porte sur la version actuelle du texte.
-- -----------------------------------------------------------------------------
create table public.consent_texts (
  id           uuid primary key default gen_random_uuid(),
  scope        public.consent_scope not null,
  version      text not null,
  body_fr      text not null check (char_length(btrim(body_fr)) > 0),
  is_current   boolean not null default false,
  published_at timestamptz not null default now(),
  unique (scope, version)
);

-- Une seule version courante par finalité.
create unique index consent_texts_one_current_per_scope
  on public.consent_texts (scope) where is_current;

create table public.consent_events (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  consent_text_id uuid not null references public.consent_texts (id),
  granted         boolean not null,
  created_at      timestamptz not null default now()
);

create index consent_events_user_idx on public.consent_events (user_id, created_at desc);

create function private.has_consent(p_user_id uuid, p_scope public.consent_scope)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select e.granted and t.is_current
    from public.consent_events e
    join public.consent_texts t on t.id = e.consent_text_id
    where e.user_id = p_user_id and t.scope = p_scope
    order by e.created_at desc, e.id desc
    limit 1
  ), false);
$$;

-- -----------------------------------------------------------------------------
-- Phrases proposées (gérées par l'équipe via le dashboard).
-- is_active = false par défaut : une phrase n'est proposée qu'après
-- vérification par un locuteur compétent.
-- -----------------------------------------------------------------------------
create table public.sentences (
  id             uuid primary key default gen_random_uuid(),
  prompt_text    text not null check (char_length(btrim(prompt_text)) between 1 and 500),
  translation_fr text,
  source         text,  -- provenance de la phrase
  is_active      boolean not null default false,
  created_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Enregistrements
-- -----------------------------------------------------------------------------
create table public.recordings (
  id               uuid primary key,
  user_id          uuid not null references public.profiles (id) on delete cascade,
  sentence_id      uuid not null references public.sentences (id),
  prompt_text      text not null,          -- copie figée du texte proposé
  storage_path     text not null unique,   -- {user_id}/{recording_id}.{ext}
  mime_type        text not null,
  duration_ms      integer not null check (duration_ms between 500 and 60000),
  human_transcript text check (human_transcript is null or char_length(btrim(human_transcript)) between 1 and 1000),
  transcribed_by   uuid references public.profiles (id) on delete set null,
  transcribed_at   timestamptz,
  status           public.recording_status not null default 'recorded',
  withdrawn_at     timestamptz,
  created_at       timestamptz not null default now(),

  constraint withdrawn_consistency
    check ((status = 'withdrawn') = (withdrawn_at is not null)),
  constraint transcript_required
    check (status not in ('transcribed', 'validated') or human_transcript is not null),
  constraint withdrawn_has_no_transcript
    check (status <> 'withdrawn' or human_transcript is null)
);

create index recordings_user_idx on public.recordings (user_id);
create index recordings_status_idx on public.recordings (status);

-- -----------------------------------------------------------------------------
-- Validations (historique). transcript_snapshot = le texte effectivement validé.
-- -----------------------------------------------------------------------------
create table public.validations (
  id                  bigint generated always as identity primary key,
  recording_id        uuid not null references public.recordings (id) on delete cascade,
  validator_id        uuid references public.profiles (id) on delete set null,
  decision            public.validation_decision not null,
  transcript_snapshot text not null,
  comment             text check (comment is null or char_length(comment) <= 1000),
  created_at          timestamptz not null default now()
);

create index validations_recording_idx on public.validations (recording_id);

-- -----------------------------------------------------------------------------
-- Expérimentations ASR
-- asr_runs : une exécution = un modèle + une configuration de décodage.
-- asr_results : reference_text est une copie de human_transcript au moment
-- de l'évaluation, pour que les scores restent reproductibles.
-- -----------------------------------------------------------------------------
create table public.asr_runs (
  id             uuid primary key default gen_random_uuid(),
  model_id       text not null,         -- ex. identifiant Hugging Face
  model_revision text,                  -- commit / version exacte
  decode_config  jsonb not null default '{}'::jsonb,  -- langue forcée, etc.
  notes          text,
  created_by     uuid not null default auth.uid() references public.profiles (id),
  created_at     timestamptz not null default now()
);

create table public.asr_results (
  id             bigint generated always as identity primary key,
  run_id         uuid not null references public.asr_runs (id) on delete cascade,
  recording_id   uuid not null references public.recordings (id) on delete cascade,
  reference_text text not null,
  asr_hypothesis text not null,
  wer            numeric(6, 4) check (wer >= 0),
  cer            numeric(6, 4) check (cer >= 0),
  created_at     timestamptz not null default now(),
  unique (run_id, recording_id)
);

create index asr_results_recording_idx on public.asr_results (recording_id);

-- -----------------------------------------------------------------------------
-- Éligibilité IA : validé + non retiré + consentement ai_evaluation valide.
-- -----------------------------------------------------------------------------
create function private.is_ai_eligible(p_recording_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.recordings r
    where r.id = p_recording_id
      and r.status = 'validated'
      and r.withdrawn_at is null
      and private.has_consent(r.user_id, 'ai_evaluation')
  );
$$;

-- Accès à un fichier audio : propriétaire, validateur (non retiré) ou
-- researcher (éligible IA uniquement).
create function private.can_read_audio(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.recordings r
    where r.storage_path = p_object_name
      and (
        r.user_id = (select auth.uid())
        or (private.has_role('validator') and r.status <> 'withdrawn')
        or (private.has_role('researcher') and private.is_ai_eligible(r.id))
      )
  );
$$;

-- =============================================================================
-- Droits et RLS
-- Supabase accorde par défaut ALL aux rôles API sur les nouvelles tables :
-- on révoque tout, puis on n'accorde que le strict nécessaire.
-- =============================================================================
revoke all on public.profiles, public.consent_texts, public.consent_events,
  public.sentences, public.recordings, public.validations,
  public.asr_runs, public.asr_results
  from anon, authenticated;

grant select on public.profiles, public.consent_texts, public.consent_events,
  public.sentences, public.recordings, public.validations,
  public.asr_runs, public.asr_results
  to authenticated;

-- Seul le researcher écrit les résultats d'expérience (contrôlé par RLS).
grant insert on public.asr_runs, public.asr_results to authenticated;

alter table public.profiles       enable row level security;
alter table public.consent_texts  enable row level security;
alter table public.consent_events enable row level security;
alter table public.sentences      enable row level security;
alter table public.recordings     enable row level security;
alter table public.validations    enable row level security;
alter table public.asr_runs       enable row level security;
alter table public.asr_results    enable row level security;

create policy "profiles: lire le sien"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "consent_texts: lecture"
  on public.consent_texts for select to authenticated
  using (true);

create policy "consent_events: lire les siens"
  on public.consent_events for select to authenticated
  using (user_id = (select auth.uid()));

create policy "sentences: phrases actives"
  on public.sentences for select to authenticated
  using (is_active);

create policy "recordings: propriétaire"
  on public.recordings for select to authenticated
  using (user_id = (select auth.uid()));

create policy "recordings: validateur (hors retirés)"
  on public.recordings for select to authenticated
  using (private.has_role('validator') and status <> 'withdrawn');

create policy "recordings: researcher (éligibles IA)"
  on public.recordings for select to authenticated
  using (
    private.has_role('researcher')
    and status = 'validated'
    and withdrawn_at is null
    and private.has_consent(user_id, 'ai_evaluation')
  );

create policy "validations: propriétaire ou validateur"
  on public.validations for select to authenticated
  using (
    private.has_role('validator')
    or exists (
      select 1 from public.recordings r
      where r.id = recording_id and r.user_id = (select auth.uid())
    )
  );

create policy "asr_runs: researcher lit"
  on public.asr_runs for select to authenticated
  using (private.has_role('researcher'));

create policy "asr_runs: researcher crée"
  on public.asr_runs for insert to authenticated
  with check (private.has_role('researcher') and created_by = (select auth.uid()));

-- Résultats : researcher (éligibles seulement) et propriétaire de l'audio.
create policy "asr_results: researcher lit"
  on public.asr_results for select to authenticated
  using (private.has_role('researcher') and private.is_ai_eligible(recording_id));

create policy "asr_results: propriétaire lit"
  on public.asr_results for select to authenticated
  using (exists (
    select 1 from public.recordings r
    where r.id = recording_id and r.user_id = (select auth.uid())
  ));

create policy "asr_results: researcher écrit (éligibles)"
  on public.asr_results for insert to authenticated
  with check (
    private.has_role('researcher')
    and private.is_ai_eligible(recording_id)
    and exists (
      select 1 from public.asr_runs ar
      where ar.id = run_id and ar.created_by = (select auth.uid())
    )
  );

-- Vue de travail pour le pipeline ML. security_invoker : les politiques RLS
-- de l'appelant s'appliquent (un researcher ne voit que l'éligible).
create view public.ml_eligible_recordings
with (security_invoker = true) as
  select r.id, r.storage_path, r.mime_type, r.duration_ms,
         r.prompt_text, r.human_transcript, r.created_at
  from public.recordings r
  where r.status = 'validated'
    and r.withdrawn_at is null
    and private.has_consent(r.user_id, 'ai_evaluation');

revoke all on public.ml_eligible_recordings from anon, authenticated;
grant select on public.ml_eligible_recordings to authenticated;

-- =============================================================================
-- RPC (security definer, search_path vide, auth.uid() obligatoire)
-- =============================================================================

-- Enregistre une décision de consentement (accord ou retrait).
create function public.record_consent(p_consent_text_id uuid, p_granted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.consent_texts where id = p_consent_text_id and is_current
  ) then
    raise exception 'Texte de consentement inconnu ou obsolète' using errcode = '22023';
  end if;

  insert into public.consent_events (user_id, consent_text_id, granted)
  values (v_uid, p_consent_text_id, p_granted);
end;
$$;

-- Déclare un enregistrement APRÈS l'upload du fichier dans Storage.
-- Si cet appel échoue, le client doit supprimer le fichier déposé.
create function public.create_recording(
  p_recording_id uuid,
  p_sentence_id  uuid,
  p_storage_path text,
  p_mime_type    text,
  p_duration_ms  integer
)
returns public.recordings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_prompt text;
  v_row    public.recordings;
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if not private.has_consent(v_uid, 'collection') then
    raise exception 'Consentement à la collecte requis' using errcode = '42501';
  end if;
  if p_storage_path !~ ('^' || v_uid::text || '/' || p_recording_id::text || '\.(webm|ogg|mp4|m4a|wav)$') then
    raise exception 'Chemin de stockage invalide' using errcode = '22023';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'recordings' and name = p_storage_path
  ) then
    raise exception 'Fichier audio introuvable dans le stockage' using errcode = '22023';
  end if;

  select prompt_text into v_prompt
  from public.sentences where id = p_sentence_id and is_active;
  if v_prompt is null then
    raise exception 'Phrase inconnue ou inactive' using errcode = '22023';
  end if;

  insert into public.recordings
    (id, user_id, sentence_id, prompt_text, storage_path, mime_type, duration_ms)
  values
    (p_recording_id, v_uid, p_sentence_id, v_prompt, p_storage_path, p_mime_type, p_duration_ms)
  returning * into v_row;

  return v_row;
end;
$$;

-- Saisie (ou correction) de la transcription humaine : ce que la personne
-- a RÉELLEMENT dit, qui peut différer du texte proposé.
create function public.submit_transcript(p_recording_id uuid, p_transcript text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_rec  public.recordings;
  v_text text := btrim(coalesce(p_transcript, ''));
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if v_text = '' then
    raise exception 'Transcription vide' using errcode = '22023';
  end if;

  select * into v_rec from public.recordings where id = p_recording_id for update;
  if not found then
    raise exception 'Enregistrement introuvable' using errcode = '22023';
  end if;
  if v_rec.user_id <> v_uid and not private.has_role('validator') then
    raise exception 'Non autorisé' using errcode = '42501';
  end if;
  if v_rec.status not in ('recorded', 'transcribed', 'rejected') then
    raise exception 'Transcription impossible au statut %', v_rec.status using errcode = '22023';
  end if;

  update public.recordings
  set human_transcript = v_text,
      transcribed_by   = v_uid,
      transcribed_at   = now(),
      status           = 'transcribed'
  where id = p_recording_id;
end;
$$;

-- Validation par un validateur qui n'est ni l'auteur de l'audio,
-- ni l'auteur de la transcription (principe des "quatre yeux").
create function public.validate_recording(
  p_recording_id uuid,
  p_decision     public.validation_decision,
  p_comment      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_rec public.recordings;
begin
  if v_uid is null or not private.has_role('validator') then
    raise exception 'Rôle validateur requis' using errcode = '42501';
  end if;

  select * into v_rec from public.recordings where id = p_recording_id for update;
  if not found then
    raise exception 'Enregistrement introuvable' using errcode = '22023';
  end if;
  if v_rec.status <> 'transcribed' then
    raise exception 'Seul un enregistrement transcrit peut être validé' using errcode = '22023';
  end if;
  if v_rec.user_id = v_uid or v_rec.transcribed_by = v_uid then
    raise exception 'Impossible de valider son propre travail' using errcode = '42501';
  end if;
  if p_decision = 'rejected' and btrim(coalesce(p_comment, '')) = '' then
    raise exception 'Un rejet doit être motivé' using errcode = '22023';
  end if;

  insert into public.validations (recording_id, validator_id, decision, transcript_snapshot, comment)
  values (p_recording_id, v_uid, p_decision, v_rec.human_transcript, nullif(btrim(p_comment), ''));

  update public.recordings
  set status = p_decision::text::public.recording_status
  where id = p_recording_id;
end;
$$;

-- Retrait par le contributeur. Effets immédiats en base :
--   - statut 'withdrawn' : invisible pour validateurs et researchers,
--     audio illisible pour eux (politiques Storage) ;
--   - transcription, validations et résultats ASR supprimés.
-- Retourne le chemin du fichier : le client le supprime ensuite via l'API
-- Storage (Supabase interdit la suppression directe en SQL).
create function public.withdraw_recording(p_recording_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_rec public.recordings;
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select * into v_rec from public.recordings where id = p_recording_id for update;
  if not found or v_rec.user_id <> v_uid then
    raise exception 'Enregistrement introuvable' using errcode = '22023';
  end if;

  delete from public.asr_results where recording_id = p_recording_id;
  delete from public.validations where recording_id = p_recording_id;

  update public.recordings
  set status = 'withdrawn',
      withdrawn_at = coalesce(withdrawn_at, now()),
      human_transcript = null,
      transcribed_by = null,
      transcribed_at = null
  where id = p_recording_id;

  return v_rec.storage_path;
end;
$$;

-- Les fonctions sont exécutables par PUBLIC par défaut : on restreint.
revoke execute on all functions in schema public from public, anon;
revoke execute on all functions in schema private from public, anon;
grant execute on function
  public.record_consent(uuid, boolean),
  public.create_recording(uuid, uuid, text, text, integer),
  public.submit_transcript(uuid, text),
  public.validate_recording(uuid, public.validation_decision, text),
  public.withdraw_recording(uuid)
  to authenticated;
grant execute on function
  private.has_role(public.app_role),
  private.has_consent(uuid, public.consent_scope),
  private.is_ai_eligible(uuid),
  private.can_read_audio(text)
  to authenticated;

-- =============================================================================
-- Storage : bucket privé + politiques
-- Chemin imposé : {user_id}/{recording_id}.{ext}
-- Pas de politique UPDATE : aucun écrasement (upsert) possible.
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recordings', 'recordings', false, 10485760,  -- 10 Mio
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/x-wav']
);

create policy "audio: dépôt dans son dossier avec consentement"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webm|ogg|mp4|m4a|wav)$'
    and private.has_consent((select auth.uid()), 'collection')
  );

create policy "audio: lecture contrôlée"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'recordings'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.can_read_audio(name)
    )
  );

create policy "audio: suppression par le propriétaire"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'recordings'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- =============================================================================
-- Textes de consentement v1 — BROUILLONS à faire relire avant toute collecte
-- réelle (idéalement par une personne compétente en protection des données).
-- =============================================================================
insert into public.consent_texts (scope, version, body_fr, is_current) values
('collection', '2026-12-v1',
 'J''accepte que ma voix soit enregistrée et stockée de manière privée par SoussouVoice. Seuls l''équipe projet et les validateurs désignés peuvent écouter mes enregistrements. Je peux retirer chaque enregistrement à tout moment.',
 true),
('ai_evaluation', '2026-12-v1',
 'J''accepte que mes enregistrements validés et leur transcription soient utilisés pour TESTER des modèles de reconnaissance vocale existants et mesurer leurs erreurs. Les modèles ne sont pas entraînés sur mes données dans ce cadre.',
 true),
('training', '2026-12-v1',
 'J''accepte que mes enregistrements validés puissent être utilisés à l''avenir pour ENTRAÎNER ou adapter un modèle de reconnaissance vocale du soussou. Je peux retirer ce consentement à tout moment pour les entraînements futurs.',
 true),
('publication', '2026-12-v1',
 'J''accepte que mes enregistrements validés et leur transcription puissent être PUBLIÉS dans un jeu de données ouvert, sans mon nom ni mon adresse e-mail. Une publication déjà effectuée ne peut pas toujours être retirée des copies existantes.',
 true);
