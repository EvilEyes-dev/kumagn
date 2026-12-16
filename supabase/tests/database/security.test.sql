-- Tests de sécurité du schéma : `npx supabase test db`
-- Chaque test se joue dans une transaction annulée à la fin.
-- Les phrases utilisées ici sont des FIXTURES FACTICES, pas du soussou.
begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

-- ---------------------------------------------------------------------------
-- Fixtures (en tant que postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),  -- contributrice
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local'),    -- validateur
  ('00000000-0000-0000-0000-00000000000c', 'carol@test.local'),  -- validatrice
  ('00000000-0000-0000-0000-00000000000d', 'dave@test.local'),   -- contributeur
  ('00000000-0000-0000-0000-00000000000e', 'rita@test.local');   -- researcher

update public.profiles set role = 'validator'
  where id in ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c');
update public.profiles set role = 'researcher'
  where id = '00000000-0000-0000-0000-00000000000e';
-- Depuis la migration 20261215120100, le dépôt « {user_id}/… » de ce circuit
-- est fermé. Alice est déclarée adulte pour montrer que le refus ne vient
-- pas de la règle de majorité.
update public.profiles set adult_attested_at = now()
  where id = '00000000-0000-0000-0000-00000000000a';

insert into public.sentences (id, prompt_text, is_active) values
  ('10000000-0000-0000-0000-000000000001', '[TEST] phrase factice 1', true),
  ('10000000-0000-0000-0000-000000000002', '[TEST] phrase inactive', false);

create temp table ids as select
  (select id from public.consent_texts where scope = 'collection' and is_current)    as c_collection,
  (select id from public.consent_texts where scope = 'ai_evaluation' and is_current) as c_ai;
grant select on ids to authenticated;

select ok(exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-00000000000a' and role = 'contributor'),
  'un profil contributor est créé automatiquement à l''inscription');

-- ---------------------------------------------------------------------------
-- Alice (contributrice)
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('recordings', '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm') $$,
  '42501', null, 'sans consentement collecte : upload audio refusé');

select lives_ok($$ select public.record_consent((select c_collection from ids), true) $$,
  'alice donne son consentement à la collecte');

select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('recordings', '00000000-0000-0000-0000-00000000000d/20000000-0000-0000-0000-000000000001.webm') $$,
  '42501', null, 'upload dans le dossier d''un autre utilisateur refusé');

select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values
     ('recordings', '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm') $$,
  '42501', null, 'ancien circuit fermé : dépôt dans son propre dossier refusé (adulte consentant)');

-- Les fichiers nécessaires à la suite de ces tests sont créés en fixture
-- (administrateur), puisque plus aucun utilisateur ne peut déposer ici.
reset role;
insert into storage.objects (bucket_id, name) values
  ('recordings', '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm'),
  ('recordings', '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000002.webm');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

-- Depuis 20261215120100 (A4), create_recording / submit_transcript /
-- validate_recording ne sont plus exécutables par les clients. Leurs RÈGLES
-- MÉTIER restent testées ici en administrateur (reset role), l'identité de
-- l'utilisateur étant simulée par request.jwt.claims. La fermeture des droits
-- est testée dans gamified_collection.test.sql.
reset role;
select throws_ok(
  $$ select public.create_recording('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
       '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm', 'audio/webm', 3000) $$,
  '22023', null, 'impossible d''enregistrer une phrase inactive');

select lives_ok(
  $$ select public.create_recording('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm', 'audio/webm', 3000);
     select public.create_recording('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
       '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000002.webm', 'audio/webm', 3000) $$,
  'alice déclare deux enregistrements');

select results_eq(
  $$ select prompt_text, human_transcript is null from public.recordings where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values ('[TEST] phrase factice 1'::text, true) $$,
  'prompt_text copié, human_transcript NON prérempli');
set local role authenticated;

select throws_ok(
  $$ update public.recordings set status = 'validated' where id = '20000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'UPDATE direct interdit (pas d''auto-validation)');
reset role;

select throws_ok(
  $$ select public.validate_recording('20000000-0000-0000-0000-000000000001', 'validated') $$,
  '42501', null, 'un contributeur ne peut pas valider');

select lives_ok(
  $$ select public.submit_transcript('20000000-0000-0000-0000-000000000001', '  [TEST] ce qui a été réellement dit  ') $$,
  'alice saisit la transcription humaine');

select is((select human_transcript from public.recordings where id = '20000000-0000-0000-0000-000000000001'),
  '[TEST] ce qui a été réellement dit', 'la transcription est nettoyée (trim)');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Bob (validateur) : transcrit le 2e enregistrement, valide le 1er
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

-- Depuis 20261215120100 : plus aucune lecture tierce de l'ancien circuit
-- (chemins « {user_id}/… » identifiants).
-- Seuls les chemins de l'ancien circuit sont comptés : les fichiers « c/… » du
-- circuit des contributions (éventuellement présents en base) ont leurs propres règles.
select is((select count(*)::int from storage.objects where bucket_id = 'recordings' and name !~ '^c/'), 0,
  'ancien circuit : un validateur ne lit plus les audios (chemins identifiants)');
reset role;

select lives_ok($$ select public.submit_transcript('20000000-0000-0000-0000-000000000002', '[TEST] transcrit par bob') $$,
  'un validateur peut transcrire');

select throws_ok($$ select public.validate_recording('20000000-0000-0000-0000-000000000002', 'validated') $$,
  '42501', null, 'un validateur ne peut pas valider sa propre transcription');

select throws_ok($$ select public.validate_recording('20000000-0000-0000-0000-000000000001', 'rejected') $$,
  '22023', null, 'un rejet sans motif est refusé');

select lives_ok($$ select public.validate_recording('20000000-0000-0000-0000-000000000001', 'validated') $$,
  'bob valide l''enregistrement d''alice');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Dave (autre contributeur) : ne voit rien d'alice
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);

select is((select count(*)::int from public.recordings), 0, 'un contributeur ne voit pas les enregistrements des autres');
select is((select count(*)::int from storage.objects where bucket_id = 'recordings'), 0, 'ni leurs fichiers audio');

-- ---------------------------------------------------------------------------
-- Rita (researcher) : accès conditionné au consentement ai_evaluation
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);

select is((select count(*)::int from public.ml_eligible_recordings), 0,
  'sans consentement ai_evaluation : rien d''éligible');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok($$ select public.record_consent((select c_ai from ids), true) $$, 'alice consent à l''évaluation IA');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);

select is((select count(*)::int from public.ml_eligible_recordings), 0,
  'pseudonymisation : la vue héritée (user_id, chemins identifiants) ne renvoie rien au researcher');

select is((select count(*)::int from storage.objects where bucket_id = 'recordings'), 0,
  'pseudonymisation : le researcher ne lit plus les audios de l''ancien circuit');

select lives_ok(
  $$ insert into public.asr_runs (id, model_id) values ('30000000-0000-0000-0000-000000000001', 'test/model');
     insert into public.asr_results (run_id, recording_id, reference_text, asr_hypothesis, wer, cer)
     values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'ref', 'hyp', 1, 0.5) $$,
  'le researcher enregistre un résultat ASR');

select throws_ok(
  $$ insert into public.asr_results (run_id, recording_id, reference_text, asr_hypothesis)
     values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002', 'ref', 'hyp') $$,
  '42501', null, 'pas de résultat ASR sur un enregistrement non éligible');

-- Retrait du consentement ai_evaluation : blocage immédiat
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.record_consent((select c_ai from ids), false);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select is((select count(*)::int from public.ml_eligible_recordings), 0,
  'retrait du consentement IA : plus rien d''éligible');
select is((select count(*)::int from storage.objects where bucket_id = 'recordings'), 0,
  'retrait du consentement IA : audio illisible pour le researcher');

-- ---------------------------------------------------------------------------
-- Retrait d'un enregistrement par alice
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.record_consent((select c_ai from ids), true);

select is(public.withdraw_recording('20000000-0000-0000-0000-000000000001'),
  '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm',
  'le retrait renvoie le chemin du fichier à supprimer');

select results_eq(
  $$ select status::text, human_transcript is null, (select count(*)::int from public.asr_results where recording_id = r.id)
     from public.recordings r where id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values ('withdrawn'::text, true, 0) $$,
  'retiré : transcription effacée, résultats ASR supprimés');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects
           where name = '00000000-0000-0000-0000-00000000000a/20000000-0000-0000-0000-000000000001.webm'), 0,
  'un validateur ne peut plus lire l''audio retiré');

-- ---------------------------------------------------------------------------
-- Anonyme : aucun accès
-- ---------------------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.recordings $$, '42501', null, 'anon : aucun accès aux enregistrements');

select * from finish();
rollback;
