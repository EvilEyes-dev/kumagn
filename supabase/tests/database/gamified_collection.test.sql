-- Tests de la collecte gamifiée (migrations 20261215120000 et 20261215120100).
-- Transaction annulée à la fin. Les utilisateurs, la langue « tst » et les
-- fichiers audio sont des FIXTURES FACTICES ; aucun vrai enregistrement.
--
-- Utilisateurs : A alice (contributrice), B C D E F H (adultes),
-- G (mineur), V (validateur linguistique), R (researcher),
-- X et Y (comptes de démonstration).
begin;
create extension if not exists pgtap with schema extensions;
select plan(168);

-- Isolation : les enregistrements déjà présents dans la base (comptes créés à la main
-- pour tester l'interface) ne doivent pas être proposés aux comptes de ce test. Ils
-- sont mis hors circuit le temps du test ; le rollback final les rétablit.
update public.contributions set status = 'withdrawn', withdrawn_at = now()
where user_id::text not like '11111111-%' and status <> 'withdrawn';
-- Même raison : la file de suppression audio et le bucket ne doivent contenir que ce
-- que ce test y dépose (sinon d'anciens dépôts seraient comptés comme orphelins).
delete from private.audio_deletions;
set local storage.allow_delete_query = 'true';
delete from storage.objects where bucket_id = 'recordings';
set local storage.allow_delete_query = 'false';

-- ---------------------------------------------------------------------------
-- Fixtures (postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('11111111-0000-0000-0000-000000000001', 'alice@test.local'),
  ('11111111-0000-0000-0000-000000000002', 'b@test.local'),
  ('11111111-0000-0000-0000-000000000003', 'c@test.local'),
  ('11111111-0000-0000-0000-000000000004', 'd@test.local'),
  ('11111111-0000-0000-0000-000000000005', 'e@test.local'),
  ('11111111-0000-0000-0000-000000000006', 'f@test.local'),
  ('11111111-0000-0000-0000-000000000007', 'h@test.local'),
  ('11111111-0000-0000-0000-000000000008', 'mineur@test.local'),
  ('11111111-0000-0000-0000-000000000009', 'linguiste@test.local'),
  ('11111111-0000-0000-0000-000000000010', 'researcher@test.local'),
  ('11111111-0000-0000-0000-000000000011', 'demo-x@test.local'),
  ('11111111-0000-0000-0000-000000000012', 'demo-y@test.local');

update public.profiles set role = 'validator'  where id = '11111111-0000-0000-0000-000000000009';
update public.profiles set role = 'researcher' where id = '11111111-0000-0000-0000-000000000010';
update public.profiles set is_demo = true
  where id in ('11111111-0000-0000-0000-000000000011', '11111111-0000-0000-0000-000000000012');

-- Langue factice disponible, pour tester le passage d'une langue à l'autre.
insert into public.languages (code, name_fr, status, sort_order) values ('tst', '[TEST] langue factice', 'available', 99);
insert into public.concepts (key, kind, gloss_fr) values ('test_concept', 'word', '[TEST] concept factice');
insert into public.linguistic_items (concept_id, language_code, text, status, source, validated_by_label, validated_on)
  select id, 'tst', '[TEST] mot factice', 'validated', 'test', 'test', current_date
  from public.concepts where key = 'test_concept';
insert into public.challenges (language_code, item_id, position, is_active)
  select 'tst', id, 1, true from public.linguistic_items where language_code = 'tst';

create temp table ids as select
  (select id from public.consent_texts where scope = 'collection' and is_current)        as c_collection,
  (select id from public.consent_texts where scope = 'community_review' and is_current)  as c_community,
  (select id from public.consent_texts where scope = 'linguistic_review' and is_current) as c_linguistic,
  (select id from public.consent_texts where scope = 'ai_evaluation' and is_current)     as c_ai,
  (select id from public.consent_texts where scope = 'training' and is_current)          as c_training,
  (select id from public.challenges where language_code = 'sus' and position = 1)        as ch1,
  (select id from public.challenges where language_code = 'sus' and position = 2)        as ch2,
  (select id from public.challenges where language_code = 'sus' and position = 3)        as ch3,
  (select c.id from public.concepts c where c.key = 'mother')                            as concept_mother,
  (select c.id from public.concepts c where c.key = 'father')                            as concept_father;
grant select on ids to authenticated, service_role;

-- t : clés de dépôt (k*) et contributions (c*) créées pendant le test.
create temp table t (who text primary key, id uuid not null);
grant select, insert on t to authenticated, service_role;
create temp view p as select who, 'c/' || id::text || '.webm' as path from t;
grant select on p to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Contenu initial, consentements, schéma
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.linguistic_items where language_code = 'sus' and status = 'validated'), 16,
  '16 éléments soussou validés');
select results_eq(
  $$ select count(*) filter (where item_id is null) > 0, count(*) filter (where item_id is not null)::int
     from public.challenges where language_code = 'sus' and is_active $$,
  $$ values (true, 0) $$,
  'défis soussou par image actifs ; mots écrits désactivés (nombre exact vérifié dans image_challenges)');
select results_eq(
  $$ select c.gloss_fr, i.text from public.concepts c join public.linguistic_items i on i.concept_id = c.id
     where c.key in ('nothing', 'zero') order by c.key $$,
  $$ values ('rien'::text, 'sese'::text), ('zéro', 'fouyan') $$,
  'sese = « rien », fouyan = « zéro » (lexique respecté)');
select is((select count(*)::int from public.linguistic_items where source_ref ~ 'class_id=20[1-5]$'), 0,
  'commandes téléphoniques 201 à 205 exclues');
select results_eq(
  $$ select status::text, (select count(*)::int from public.linguistic_items where language_code = 'fuf')
     from public.languages where code = 'fuf' $$,
  $$ values ('available'::text, 0) $$,
  'Pular : disponible par images, aucun mot écrit');
select results_eq(
  $$ select scope::text from public.consent_texts where is_current order by 1 $$,
  $$ values ('ai_evaluation'::text), ('collection'), ('community_review'), ('linguistic_review'), ('publication'), ('training') $$,
  'six finalités distinctes, une version courante chacune');
select is((select count(*)::int from public.consent_texts
           where is_current and scope in ('collection', 'community_review', 'linguistic_review')
             and version like '%-brouillon' and body_fr like 'BROUILLON%'), 3,
  'nouveaux textes marqués BROUILLON (non validés juridiquement)');
select is((select count(*)::int from pg_class
           where relnamespace = 'public'::regnamespace and relrowsecurity
             and relname in ('languages', 'companion_stages', 'language_progress', 'concepts', 'linguistic_items',
                             'challenges', 'upload_slots', 'contributions', 'review_assignments', 'reviews',
                             'official_decisions', 'quiz_completions', 'xp_events')),
  13, 'RLS active sur les 13 nouvelles tables');
select results_eq(
  $$ select public.companion_stage(0), public.companion_stage(99), public.companion_stage(100),
            public.companion_stage(299), public.companion_stage(300) $$,
  $$ values (1::smallint, 1::smallint, 2::smallint, 2::smallint, 3::smallint) $$,
  'stades du compagnon : 0 / 100 / 300 XP (migration 20261216170000)');

-- Les défis à mot écrit (désactivés par 20261215220000) sont réactivés pour ce
-- fichier : il couvre leurs parcours (quiz, contributions). Les défis par image
-- sont testés dans image_challenges.test.sql.
update public.challenges set is_active = true where language_code = 'sus' and item_id is not null;

insert into public.linguistic_items (concept_id, language_code, text, status, source)
  select id, 'tst', '[TEST] mot non validé', 'proposed', 'test' from public.concepts where key = 'test_concept';
select throws_ok(
  $$ insert into public.challenges (language_code, item_id, position, is_active)
     select 'tst', id, 2, true from public.linguistic_items where text = '[TEST] mot non validé' $$,
  '23514', null, 'un défi actif exige un élément linguistique validé');

select results_eq(
  $$ select active_language_code, adult_attested_at is null,
            (select count(*)::int from public.language_progress where user_id = p.id)
     from public.profiles p where id = '11111111-0000-0000-0000-000000000001' $$,
  $$ values (null::text, true, 0) $$,
  'nouvel utilisateur : aucune langue cible imposée, aucune progression');

-- Privilèges effectifs des fonctions
select results_eq(
  $$ select has_function_privilege('authenticated', 'public.audio_deletion_claim(integer)', 'execute'),
            has_function_privilege('anon', 'public.submit_contribution(uuid, integer, jsonb)', 'execute'),
            has_function_privilege('service_role', 'public.audio_deletion_claim(integer)', 'execute'),
            has_function_privilege('service_role', 'public.decide_contribution(uuid, public.official_decision, text)', 'execute'),
            has_function_privilege('authenticated', 'private.purge_demo_accounts()', 'execute'),
            has_function_privilege('authenticated', 'private.award_xp(uuid, text, public.xp_source, uuid, integer)', 'execute') $$,
  $$ values (false, false, true, false, false, false) $$,
  'privilèges : file de suppression réservée à service_role, fonctions internes inaccessibles');
select results_eq(
  $$ select policyname::text collate "default" from pg_policies
     where schemaname = 'storage' and tablename = 'objects' and cmd = 'INSERT' order by 1 $$,
  $$ values ('audio: dépôt dans un emplacement de contribution'::text), ('audio: dépôt réservé aux adultes') $$,
  'un seul circuit de dépôt audio (plus la règle restrictive de majorité)');
select ok(pg_get_function_result('public.linguist_queue(text, boolean)'::regprocedure) !~* '(user|reviewer|owner|email|created_at)',
  'linguist_queue ne renvoie aucun identifiant de compte ni horodatage précis');
select results_eq(
  $$ select has_function_privilege('authenticated', 'public.create_recording(uuid, uuid, text, text, integer)', 'execute'),
            has_function_privilege('authenticated', 'public.submit_transcript(uuid, text)', 'execute'),
            has_function_privilege('authenticated', 'public.validate_recording(uuid, public.validation_decision, text)', 'execute'),
            has_function_privilege('authenticated', 'public.withdraw_recording(uuid)', 'execute'),
            has_function_privilege('authenticated', 'public.record_consent(uuid, boolean)', 'execute') $$,
  $$ values (false, false, false, true, true) $$,
  'A4 : RPC de l''ancien circuit fermées ; retrait et consentement conservés');
select is((select file_size_limit from storage.buckets where id = 'recordings'), private.cfg('max_audio_bytes')::bigint,
  'A8 : limite du bucket = limite du contrôle serveur (1 Mio)');
select ok(pg_get_function_result('public.my_contribution_decisions()'::regprocedure) !~* '(decided_by|user|reviewer|email|created_at)',
  'A6 : my_contribution_decisions ne renvoie aucun identifiant de linguiste');

-- ---------------------------------------------------------------------------
-- Alice : langues et progression
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);

select throws_ok($$ select public.start_or_resume_language('emk') $$, '22023', null,
  'langue en préparation (malinké) : impossible de commencer');
select throws_ok($$ select public.start_or_resume_language('zzz') $$, '22023', null,
  'langue inconnue : impossible de commencer');
select lives_ok($$ select public.start_or_resume_language('sus') $$, 'alice commence le soussou');
select is((select active_language_code from public.profiles where id = auth.uid()), 'sus',
  'langue cible active : soussou');
select lives_ok($$ select public.start_or_resume_language('sus') $$, 'reprendre le soussou');
select is((select count(*)::int from public.language_progress), 1, 'une seule progression soussou (pas de doublon)');

select throws_ok($$ insert into public.language_progress (user_id, language_code) values (auth.uid(), 'tst') $$,
  '42501', null, 'insertion directe de progression interdite');
select throws_ok($$ update public.language_progress set xp = 1000 $$, '42501', null,
  'modification directe de l''XP interdite');
select throws_ok($$ insert into public.xp_events (user_id, language_code, source, source_id, amount)
                    values (auth.uid(), 'sus', 'review', gen_random_uuid(), 500) $$,
  '42501', null, 'insertion directe d''XP interdite');
select throws_ok($$ insert into public.contributions (id) values (gen_random_uuid()) $$, '42501', null,
  'insertion directe de contribution interdite');
select throws_ok($$ insert into public.upload_slots (user_id, language_code, challenge_id, expires_at)
                    values (auth.uid(), 'sus', (select ch1 from ids), now() + interval '1 hour') $$,
  '42501', null, 'création directe d''emplacement de dépôt interdite');
select throws_ok($$ select public.create_recording(gen_random_uuid(), gen_random_uuid(), 'x/y.webm', 'audio/webm', 1000) $$,
  '42501', null, 'A4 : un client ne peut plus utiliser l''ancien circuit (create_recording)');

-- ---------------------------------------------------------------------------
-- Alice : dépôt (clé opaque) et soumission
-- ---------------------------------------------------------------------------
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);

select throws_ok($$ select * from public.begin_contribution((select ch1 from ids)) $$, '42501', null,
  'sans attestation de majorité : pas d''emplacement de dépôt');
select lives_ok($$ select public.attest_adult() $$, 'alice atteste être majeure');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('recordings',
     '11111111-0000-0000-0000-000000000001/22222222-0000-0000-0000-0000000000aa.webm', '{"size":24000,"mimetype":"audio/webm"}') $$,
  '42501', null, 'ancien circuit (Mode 2) fermé : dépôt « {user_id}/… » refusé à un adulte consentant');
select lives_ok($$ insert into t select 'k1', audio_key from public.begin_contribution((select ch1 from ids)) $$,
  'emplacement de dépôt délivré');
select ok((select upload_prefix = 'c/' || audio_key::text
            and position('11111111-0000-0000-0000-000000000001' in upload_prefix) = 0
           from public.begin_contribution((select ch2 from ids))),
  'chemin de dépôt opaque « c/{clé} », sans identifiant utilisateur');

select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('recordings',
     'c/' || gen_random_uuid()::text || '.webm', '{"size":24000,"mimetype":"audio/webm"}') $$,
  '42501', null, 'dépôt hors emplacement délivré refusé');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, metadata)
     select 'recordings', path, '{"size":24000,"mimetype":"audio/webm;codecs=opus"}' from p where who = 'k1' $$,
  'dépôt dans son emplacement accepté');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata)
     select 'recordings', 'c/' || id::text || '.ogg', '{"size":24000,"mimetype":"audio/ogg"}' from t where who = 'k1' $$,
  '42501', null, 'impossible de déposer dans l''emplacement d''un autre');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k1'), 1200,
       '{"peak":0.001,"clipped_ratio":0,"voiced_ratio":0.5}') $$,
  '22023', null, 'pré-contrôle : silence refusé');
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k1'), 50,
       '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '22023', null, 'durée trop courte refusée');
select throws_ok(
  $$ select public.submit_contribution(gen_random_uuid(), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '22023', null, 'clé de dépôt inconnue refusée');
select lives_ok(
  $$ insert into t select 'c1', id from public.submit_contribution((select id from t where who = 'k1'), 1200,
       '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  'contribution soumise');
select results_eq(
  $$ select status::text, community_result::text, item_text, mime_type,
            storage_path = (select path from p where who = 'k1'),
            position('11111111-0000-0000-0000-000000000001' in storage_path) = 0
     from public.contributions where id = (select id from t where who = 'c1') $$,
  $$ values ('awaiting_review'::text, 'pending'::text, 'n''ga'::text, 'audio/webm'::text, true, true) $$,
  'contribution : en attente d''avis, texte figé, type lu côté serveur, chemin sans identifiant utilisateur');
select lives_ok(
  $$ select public.submit_contribution((select id from t where who = 'k1'), 1200,
       '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  'double soumission : sans erreur (idempotente)');
select results_eq(
  $$ select xp, (select count(*)::int from public.xp_events), (select count(*)::int from public.contributions)
     from public.language_progress where language_code = 'sus' $$,
  $$ values (10, 1, 1) $$,
  'double soumission : une contribution, XP attribuée une seule fois');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata)
     select 'recordings', 'c/' || id::text || '.ogg', '{"size":24000,"mimetype":"audio/ogg"}' from t where who = 'k1' $$,
  '42501', null, 'emplacement utilisé : plus aucun dépôt possible');

-- Contrôles serveur sur le fichier
insert into t select 'k9', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata)
  select 'recordings', path, '{"size":24000,"mimetype":"text/plain"}' from p where who = 'k9';
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k9'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '22023', null, 'type lu dans Storage non audio : refusé');
insert into t select 'k8', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata)
  select 'recordings', 'c/' || id::text || e, '{"size":24000,"mimetype":"audio/webm"}'
  from t, (values ('.webm'), ('.ogg')) v(e) where who = 'k8';
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k8'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '22023', null, 'deux fichiers pour une même clé : refusé');
insert into t select 'k7', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata)
  select 'recordings', path, '{"size":2000000,"mimetype":"audio/webm"}' from p where who = 'k7';
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k7'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '22023', 'Fichier audio vide ou trop volumineux (1 Mio maximum)', 'A8 : taille mesurée > 1 Mio refusée, message explicite');

-- Ajout d'une langue sans perte de progression
select lives_ok($$ select public.start_or_resume_language('tst') $$, 'alice ajoute une deuxième langue');
select results_eq($$ select language_code, xp from public.language_progress order by 1 $$,
  $$ values ('sus'::text, 10), ('tst', 0) $$, 'nouvelle progression à zéro, soussou intact');
select is((select active_language_code from public.profiles where id = auth.uid()), 'tst', 'langue active : tst');
select lives_ok($$ select public.start_or_resume_language('sus') $$, 'alice revient au soussou');
select results_eq(
  $$ select (select active_language_code from public.profiles where id = auth.uid()),
            (select xp from public.language_progress where language_code = 'sus') $$,
  $$ values ('sus'::text, 10) $$, 'retour au soussou : progression retrouvée');
select results_eq(
  $$ select language_code, xp, companion_stage, next_stage_xp from public.my_language_progress order by 1 $$,
  $$ values ('sus'::text, 10, 1::smallint, 100), ('tst', 0, 1::smallint, 100) $$,
  'un compagnon par langue, stade calculé sur l''XP de la langue');
select is((select count(*)::int from public.request_review('sus')), 0,
  'alice ne reçoit jamais sa propre contribution à évaluer');

-- ---------------------------------------------------------------------------
-- Mineur : joue et progresse par le quiz, sans voix ni évaluation audio
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000008","role":"authenticated"}', true);
select lives_ok($$ select public.start_or_resume_language('sus') $$, 'mineur : le jeu reste accessible');
select results_eq($$ select * from public.answer_quiz((select ch1 from ids), (select concept_father from ids)) $$,
  $$ values (false, 0) $$, 'quiz : mauvaise réponse, aucune XP');
select results_eq($$ select * from public.answer_quiz((select ch1 from ids), (select concept_mother from ids)) $$,
  $$ values (true, 5) $$, 'quiz : bonne réponse vérifiée par le serveur, +5 XP');
select results_eq($$ select * from public.answer_quiz((select ch1 from ids), (select concept_mother from ids)) $$,
  $$ values (true, 0) $$, 'quiz : même défi le même jour, pas de nouvelle XP');
select is((select count(*)::int from (
           select public.answer_quiz(c.id, i.concept_id) from public.challenges c
           join public.linguistic_items i on i.id = c.item_id
           where c.language_code = 'sus' and c.position between 2 and 10) s), 9, 'mineur : 9 autres quiz réussis');
select results_eq($$ select xp, companion_stage from public.my_language_progress where language_code = 'sus' $$,
  $$ values (50, 1::smallint) $$, 'mineur : 50 XP sans audio, progression comptée (stade suivant à 100 XP)');
select public.record_consent((select c_collection from ids), true);
select throws_ok($$ select * from public.begin_contribution((select ch1 from ids)) $$, '42501', null,
  'mineur : pas d''emplacement de dépôt, même avec consentement');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, metadata) values ('recordings',
     '11111111-0000-0000-0000-000000000008/22222222-0000-0000-0000-000000000008.webm', '{"size":24000,"mimetype":"audio/webm"}') $$,
  '42501', null, 'mineur : dépôt audio refusé, quel que soit le chemin');
select throws_ok($$ select * from public.request_review('sus') $$, '42501', null, 'mineur : évaluation audio refusée');

-- ---------------------------------------------------------------------------
-- Évaluation de c1 : B correct, C je ne sais pas, D correct, E correct
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select public.start_or_resume_language('sus');
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 0,
  'sans affectation : audio d''autrui illisible');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select is((select contribution_id from public.request_review('sus')), (select id from t where who = 'c1'),
  'B reçoit c1 à évaluer');
select results_eq(
  $$ select position('11111111-0000-0000-0000-000000000001' in storage_path) = 0,
            storage_path = (select path from p where who = 'k1')
     from public.request_review('sus') $$,
  $$ values (true, true) $$, 'l''évaluateur ne reçoit qu''un chemin opaque, sans identifiant de l''auteur');
insert into t select 'b_c1', id from public.review_assignments where reviewer_id = auth.uid();
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 1,
  'affectation active : audio lisible par l''évaluateur');
select is((select count(*)::int from public.contributions), 0, 'l''évaluateur ne voit pas la ligne de contribution (ni son auteur)');
select is((select assignment_id from public.request_review('sus')), (select id from t where who = 'b_c1'),
  'nouvelle demande : la même affectation est renvoyée');
select lives_ok($$ select public.submit_review((select id from t where who = 'b_c1'), 'correct') $$, 'B : correct');
select throws_ok($$ select public.submit_review((select id from t where who = 'b_c1'), 'incorrect') $$,
  '23505', null, 'un seul avis par affectation');
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 0,
  'avis rendu : l''audio n''est plus lisible');
select is((select xp from public.language_progress where language_code = 'sus'), 5, 'B : +5 XP pour un avis décisif');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select public.submit_review((select id from t where who = 'b_c1'), 'correct') $$,
  '22023', null, 'impossible d''utiliser l''affectation d''un autre');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select lives_ok($$ select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure') $$,
  'C : je ne sais pas');
select is((select xp from public.language_progress where language_code = 'sus'), 2, 'C : +2 XP pour « je ne sais pas »');

reset role;
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c1') $$,
  $$ values ('awaiting_review'::text, 'pending'::text) $$, '1 avis décisif + 1 « je ne sais pas » : pas de résultat');
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000004","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select lives_ok($$ select public.submit_review((select assignment_id from public.request_review('sus')), 'correct') $$, 'D : correct');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select lives_ok($$ select public.submit_review((select assignment_id from public.request_review('sus')), 'correct') $$, 'E : correct');

reset role;
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c1') $$,
  $$ values ('awaiting_decision'::text, 'correct'::text) $$,
  '3 avis décisifs unanimes : « correct », mais seulement en attente de décision officielle');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- c2 : 5 affectations au maximum, expiration, résultat « inconclusive »
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t select 'k2', audio_key from public.begin_contribution((select ch2 from ids));
insert into storage.objects (bucket_id, name, metadata) select 'recordings', path, '{"size":24000,"mimetype":"audio/webm"}' from p where who = 'k2';
insert into t select 'c2', id from public.submit_contribution((select id from t where who = 'k2'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select contribution_id from public.request_review('sus');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000003","role":"authenticated"}', true);
select contribution_id from public.request_review('sus');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000004","role":"authenticated"}', true);
select contribution_id from public.request_review('sus');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
select contribution_id from public.request_review('sus');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select contribution_id from public.request_review('sus');
insert into t select 'f_c2', id from public.review_assignments where reviewer_id = auth.uid();

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000007","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select is((select count(*)::int from public.request_review('sus')), 0,
  '6e évaluateur : maximum de 5 affectations atteint');

reset role;
update public.review_assignments set expires_at = now() - interval '1 minute'
  where id = (select id from t where who = 'f_c2');
set local role authenticated;

select is((select contribution_id from public.request_review('sus')), (select id from t where who = 'c2'),
  'affectation expirée : la place est réattribuée');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select public.submit_review((select id from t where who = 'f_c2'), 'correct') $$,
  '22023', null, 'avis refusé sur une affectation expirée');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000004","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure');

reset role;
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c2') $$,
  $$ values ('awaiting_review'::text, 'pending'::text) $$, '4 « je ne sais pas » : toujours en attente');
set local role authenticated;

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000007","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'unsure');

reset role;
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c2') $$,
  $$ values ('awaiting_decision'::text, 'inconclusive'::text) $$,
  '5 avis sans 3 décisifs : escalade vers un linguiste');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- c3 : désaccord 2 contre 1 (V correct, B incorrect, C correct) -> « disputed »
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t select 'k3', audio_key from public.begin_contribution((select ch3 from ids));
insert into storage.objects (bucket_id, name, metadata) select 'recordings', path, '{"size":24000,"mimetype":"audio/webm"}' from p where who = 'k3';
insert into t select 'c3', id from public.submit_contribution((select id from t where who = 'k3'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select public.submit_review((select assignment_id from public.request_review('sus')), 'correct');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'incorrect', 'wrong_item');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000003","role":"authenticated"}', true);
select public.submit_review((select assignment_id from public.request_review('sus')), 'correct');

reset role;
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c3') $$,
  $$ values ('awaiting_decision'::text, 'disputed'::text) $$, '2 contre 1 : « disputed », transmis à un linguiste');
set local role authenticated;

-- ---------------------------------------------------------------------------
-- E : finalités indépendantes. Depuis 20261216150000, enregistrer exige la
-- collecte ET les deux accords de vérification ; E les accorde, envoie, puis
-- retire les deux accords de vérification.
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_ai from ids), true);
select throws_ok($$ select * from public.begin_contribution((select ch1 from ids)) $$, '42501', null,
  'collecte seule (et IA) : aucun emplacement de dépôt sans accord de vérification');
select public.record_consent((select c_community from ids), true);
select throws_ok($$ select * from public.begin_contribution((select ch1 from ids)) $$, '42501', null,
  'écoute communautaire sans validation linguistique : toujours refusé');
select public.record_consent((select c_linguistic from ids), true);
insert into t select 'k4', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata) select 'recordings', path, '{"size":24000,"mimetype":"audio/webm"}' from p where who = 'k4';
insert into t select 'c4', id from public.submit_contribution((select id from t where who = 'k4'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}');
select public.record_consent((select c_community from ids), false);
select public.record_consent((select c_linguistic from ids), false);
select results_eq($$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'c4') $$,
  $$ values ('awaiting_decision'::text, 'consent_withdrawn'::text) $$,
  'accords de vérification retirés après l''envoi : plus jamais proposé aux joueurs');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select results_eq(
  $$ select (select count(*)::int from public.linguist_queue('sus') where contribution_id = (select id from t where who = 'c4')),
            (select count(*)::int from storage.objects where name = (select path from p where who = 'k4')) $$,
  $$ values (0, 0) $$,
  'consentement « évaluation IA » ≠ écoute linguistique : absente de la file, audio illisible');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c4'), 'accepted') $$,
  '42501', null, 'sans consentement linguistique : aucune décision officielle possible');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000005","role":"authenticated"}', true);
select public.record_consent((select c_linguistic from ids), true);
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k4')), 1,
  'avec consentement linguistique : audio lisible par le linguiste');
select is((select count(*)::int from public.linguist_queue('sus') where contribution_id = (select id from t where who = 'c4')), 1,
  'avec consentement linguistique : la contribution apparaît dans la file pseudonyme');

-- ---------------------------------------------------------------------------
-- Comptes de démonstration isolés
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000011","role":"authenticated"}', true);
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select public.start_or_resume_language('sus');
insert into t select 'k5', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata) select 'recordings', path, '{"size":24000,"mimetype":"audio/webm"}' from p where who = 'k5';
insert into t select 'c5', id from public.submit_contribution((select id from t where who = 'k5'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}');
select is((select is_demo from public.contributions where id = (select id from t where who = 'c5')), true,
  'contribution d''un compte démo marquée is_demo');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000007","role":"authenticated"}', true);
select is((select count(*)::int from public.request_review('sus')), 0,
  'un compte réel ne reçoit jamais de contribution démo');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000012","role":"authenticated"}', true);
select public.attest_adult();
select public.start_or_resume_language('sus');
select is((select contribution_id from public.request_review('sus')), (select id from t where who = 'c5'),
  'un compte démo évalue des contributions démo');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000011","role":"authenticated"}', true);
select public.record_consent((select c_community from ids), false);
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000012","role":"authenticated"}', true);
-- Depuis 20261215200100, le retrait clôture l'attribution et transfère la
-- contribution en attente de décision : l'avis est refusé par une exception.
select throws_ok($$ select public.submit_review((select id from public.review_assignments where reviewer_id = auth.uid()), 'correct') $$,
  '22023', null, 'A3 : consentement communautaire retiré après l''attribution : avis refusé (22023)');
select results_eq(
  $$ select (select count(*)::int from public.reviews),
            (select xp from public.language_progress where language_code = 'sus'),
            (select bool_and(expires_at <= now()) from public.review_assignments) $$,
  $$ values (0, 0, true) $$,
  'A3 : aucun verdict, aucune XP, affectation fermée');
select is((select count(*)::int from public.request_review('sus')), 0,
  'A3 : la contribution n''est plus proposée à l''évaluateur');

-- ---------------------------------------------------------------------------
-- Décisions linguistiques officielles
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c1'), 'accepted') $$,
  '42501', null, 'non-validateur : décision officielle refusée');
select throws_ok($$ select * from public.linguist_queue('sus') $$, '42501', null,
  'non-validateur : pas d''accès à la file des linguistes');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c3'), 'accepted') $$,
  '42501', null, 'conflit d''intérêts : le linguiste a évalué cette contribution');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c1'), 'rejected') $$,
  '22023', null, 'rejet sans justification refusé');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c5'), 'accepted') $$,
  '42501', null, 'un linguiste réel ne décide pas sur une contribution démo');
select results_eq(
  $$ select (select count(*)::int from storage.objects where name = (select path from p where who = 'k2')),
            (select count(*)::int from storage.objects where name = (select path from p where who = 'k3')),
            (select count(*)::int from storage.objects where name = (select path from p where who = 'k5')) $$,
  $$ values (1, 0, 0) $$,
  'A5 : le linguiste lit c2 (dans sa file) mais ni c3 (évaluée par lui) ni c5 (démo)');
select lives_ok($$ select public.decide_contribution((select id from t where who = 'c2'), 'rerecord_requested', 'Audio peu clair') $$,
  'demande de nouvel enregistrement, justifiée');
select lives_ok($$ select public.decide_contribution((select id from t where who = 'c1'), 'accepted') $$,
  'c1 acceptée officiellement');
select results_eq(
  $$ select (select status::text from public.linguist_queue('sus', true) where contribution_id = (select id from t where who = 'c1')),
            (select status::text from public.linguist_queue('sus', true) where contribution_id = (select id from t where who = 'c2')) $$,
  $$ values ('accepted'::text, 'rerecord_requested'::text) $$,
  'statuts issus des décisions officielles');
select throws_ok($$ update public.official_decisions set decision = 'rejected' $$, '42501', null,
  'décisions officielles non modifiables');
select throws_ok($$ delete from public.official_decisions $$, '42501', null,
  'décisions officielles non supprimables');
select results_eq(
  $$ select reviews_correct, reviews_incorrect, reviews_unsure, community_result::text
     from public.linguist_queue('sus', true) where contribution_id = (select id from t where who = 'c1') $$,
  $$ values (3, 0, 1, 'correct'::text) $$,
  'le linguiste consulte les avis communautaires agrégés');
select results_eq(
  $$ select (select count(*)::int from public.contributions),
            (select count(*)::int from public.reviews where reviewer_id <> auth.uid()),
            (select count(*)::int from public.linguist_queue('sus', true)
              where contribution_id in ((select id from t where who = 'c3'), (select id from t where who = 'c5'))) $$,
  $$ values (0, 0, 0) $$,
  'linguiste : aucun accès direct aux contributions (user_id) ni aux avis d''autrui ; ni conflit ni démo dans sa file');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.reviews), 0, 'l''auteur ne voit pas les avis individuels');
select is((select count(*)::int from public.official_decisions), 0, 'A6 : l''auteur n''a plus d''accès direct (decided_by)');
select results_eq(
  $$ select decision::text, justification from public.my_contribution_decisions() order by 1 $$,
  $$ values ('accepted'::text, null::text), ('rerecord_requested', 'Audio peu clair') $$,
  'A6 : l''auteur consulte ses décisions sans identifiant de linguiste');

-- ---------------------------------------------------------------------------
-- Éligibilité au corpus
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000010","role":"authenticated"}', true);
select is((select count(*)::int from public.researcher_corpus()), 0,
  'acceptée mais sans consentement d''entraînement ni licence : non éligible');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select public.record_consent((select c_training from ids), true);

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000010","role":"authenticated"}', true);
select is((select count(*)::int from public.researcher_corpus()), 0,
  'consentement d''entraînement mais licence non décidée : non éligible');

reset role;
update public.contributions set licence = '[TEST] licence factice' where id = (select id from t where who = 'c1');
set local role authenticated;
select is((select count(*)::int from public.researcher_corpus()), 1,
  'acceptée + consentement + licence : éligible');
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 1,
  'researcher : audio du corpus éligible lisible');
select results_eq(
  $$ select contribution_id, concept_key, gloss_fr, item_text, licence, corpus_eligible, training_consent_version,
            submitted_month = date_trunc('month', now() at time zone 'utc')::date
     from public.researcher_corpus('sus') $$,
  $$ select (select id from t where who = 'c1'), 'mother'::text, 'Maman'::text, 'n''ga'::text,
            '[TEST] licence factice'::text, true, '2026-12-v1'::text, true $$,
  'researcher : contenu linguistique, licence, consentement vérifié, date au mois près');
select ok(pg_get_function_result('public.researcher_corpus(text)'::regprocedure)
          !~* '(user|reviewer|decided_by|owner|email|created_at|audio_key|size_bytes)',
  'researcher_corpus ne renvoie aucun identifiant de compte ni horodatage précis');
select results_eq(
  $$ select (select count(*)::int from public.contributions), (select count(*)::int from public.reviews),
            (select count(*)::int from public.upload_slots), (select count(*)::int from public.official_decisions),
            (select count(*)::int from public.recordings), (select count(*)::int from public.ml_eligible_recordings),
            (select count(*)::int from public.profiles) $$,
  $$ values (0, 0, 0, 0, 0, 0, 1) $$,
  'researcher : aucune lecture directe des tables contenant user_id (seulement son propre profil)');
select throws_ok($$ select * from public.linguist_queue('sus', true) $$, '42501', null,
  'researcher : pas de contournement par la file des linguistes');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c2'), 'accepted') $$, '42501', null,
  'researcher : pas de contournement par les décisions officielles');
select throws_ok($$ select * from public.request_review('sus') $$, '42501', null,
  'researcher : pas de contournement par les affectations d''évaluation');
select is((select count(*)::int from public.researcher_corpus()
           where contribution_id in ((select id from t where who = 'c2'), (select id from t where who = 'c3'), (select id from t where who = 'c4'))), 0,
  'contributions non acceptées officiellement : invisibles');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000011","role":"authenticated"}', true);
select public.record_consent((select c_training from ids), true);
reset role;
update public.contributions set status = 'accepted', licence = '[TEST] licence factice'
  where id = (select id from t where who = 'c5');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000010","role":"authenticated"}', true);
select is((select count(*)::int from public.researcher_corpus() where contribution_id = (select id from t where who = 'c5')), 0,
  'contribution de démonstration (même acceptée, licenciée, consentie) : invisible');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select * from public.researcher_corpus() $$, '42501', null, 'non-researcher : corpus refusé');
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select throws_ok($$ select * from public.researcher_corpus() $$, '42501', null, 'linguiste : corpus researcher refusé');

-- ---------------------------------------------------------------------------
-- Retrait : audio inaccessible à tous, suppression mise en file serveur
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok($$ select public.withdraw_contribution((select id from t where who = 'c1')) $$,
  '22023', null, 'impossible de retirer la contribution d''un autre');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 1,
  'avant retrait : l''auteur peut réécouter sa contribution');
select lives_ok($$ select public.withdraw_contribution((select id from t where who = 'c1')) $$, 'alice retire c1');
select lives_ok($$ select public.withdraw_contribution((select id from t where who = 'c1')) $$, 'retrait idempotent');
select results_eq($$ select status::text, precheck from public.contributions where id = (select id from t where who = 'c1') $$,
  $$ values ('withdrawn'::text, '{}'::jsonb) $$, 'retirée : statut mis à jour, mesures effacées');
reset role;
select throws_ok(
  $$ update public.contributions set status = 'accepted', withdrawn_at = null where id = (select id from t where who = 'c1') $$,
  '23514', 'Une contribution retirée ne peut pas être réactivée',
  'retrait définitif : réactivation impossible, même pour un administrateur');
set local role authenticated;
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 0,
  'retirée : audio inaccessible, y compris pour son auteur');
select is((select xp from public.language_progress where language_code = 'sus'), 30, 'XP conservée après retrait');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000010","role":"authenticated"}', true);
select is((select count(*)::int from public.researcher_corpus()), 0, 'retirée : exclue du corpus');

select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000009","role":"authenticated"}', true);
select is((select count(*)::int from storage.objects where name = (select path from p where who = 'k1')), 0,
  'retirée : audio illisible pour le linguiste');
select is((select count(*)::int from public.linguist_queue('sus', true) where contribution_id = (select id from t where who = 'c1')), 0,
  'retirée : absente de la file des linguistes');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'c1'), 'rejected', 'x') $$,
  '22023', null, 'retirée : plus aucune décision possible');

reset role;
select results_eq($$ select reason, deleted_at is null from private.audio_deletions $$,
  $$ values ('withdrawn'::text, true) $$, 'retrait : une suppression mise en file côté serveur (une seule)');
-- service_role n'a aucun accès au schéma privé : l'identifiant lui est transmis ici.
create temp table dl as select id from private.audio_deletions;
grant select on dl to service_role;

-- ---------------------------------------------------------------------------
-- Processus de suppression (service_role) : réserve, échec, succès, orphelins
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
select throws_ok($$ select * from public.audio_deletion_claim(10) $$, '42501', null,
  'un utilisateur ne peut pas manipuler la file de suppression');

reset role;
set local role service_role;
select results_eq($$ select storage_path from public.audio_deletion_claim(10) $$,
  $$ select path from p where who = 'k1' $$, 'service_role : la suppression en attente est réservée');
select is((select count(*)::int from public.audio_deletion_claim(10)), 0,
  'tentative récente : pas de nouvelle réservation immédiate (délai croissant)');
select is(public.audio_deletion_confirm((select id from dl)), false,
  'fichier encore présent : le serveur refuse de marquer la suppression');

reset role;
select results_eq($$ select attempts, deleted_at is null, last_error is not null from private.audio_deletions $$,
  $$ values (1, true, true) $$, 'échec journalisé, suppression à retenter');
update private.audio_deletions set last_attempt_at = now() - interval '1 hour' where id = (select id from dl);
set local role service_role;
select results_eq($$ select storage_path from public.audio_deletion_claim(10) $$,
  $$ select path from p where who = 'k1' $$, 'après le délai : nouvelle tentative réservée');
reset role;
update private.audio_deletions set attempts = 50, last_attempt_at = now() - interval '2 hours' where id = (select id from dl);
set local role service_role;
select is((select count(*)::int from public.audio_deletion_claim(10)), 1,
  'après de nombreux échecs : toujours retentée, jamais abandonnée');
reset role;
-- Simulation de la suppression par l'API Storage (le test ne peut pas l'appeler).
set local storage.allow_delete_query = 'true';
delete from storage.objects where name = (select path from p where who = 'k1');
set local storage.allow_delete_query = 'false';
set local role service_role;
select is(public.audio_deletion_confirm((select id from dl)), true,
  'fichier absent : suppression confirmée par le serveur');
reset role;
select isnt((select audio_deleted_at from public.contributions where id = (select id from t where who = 'c1')), null,
  'contribution : date de suppression de l''audio enregistrée');
update private.audio_deletions set last_attempt_at = now() - interval '1 day';
set local role service_role;
select is((select count(*)::int from public.audio_deletion_claim(10)), 0, 'suppression confirmée : plus jamais réservée');
reset role;

-- Orphelin : k7 déposé (trop gros), jamais soumis, vieilli artificiellement.
update storage.objects set created_at = now() - interval '2 hours' where name = (select path from p where who = 'k7');
update public.upload_slots set created_at = now() - interval '2 hours', expires_at = now() - interval '2 hours'
  where audio_key = (select id from t where who = 'k7');
insert into storage.objects (bucket_id, name, created_at) values ('recordings',
  '11111111-0000-0000-0000-000000000001/33333333-0000-0000-0000-000000000001.webm', now() - interval '2 hours');
set local role service_role;
select is(public.audio_enqueue_orphans(), 1, 'orphelins : seul le dépôt abandonné et ancien est mis en file');
reset role;
select is((select reason from private.audio_deletions where storage_path = (select path from p where who = 'k7')), 'orphan',
  'orphelin identifié comme tel');
select is((select count(*)::int from private.audio_deletions where storage_path not like 'c/%'), 0,
  'fichier de l''ancien circuit : jamais mis en file de suppression');
select throws_ok($$ insert into private.audio_deletions (storage_path, reason)
                    values ('11111111-0000-0000-0000-000000000001/33333333-0000-0000-0000-000000000001.webm', 'orphan') $$,
  '23514', null, 'la file refuse tout chemin hors du circuit des contributions');

-- ---------------------------------------------------------------------------
-- Isolation entre utilisateurs, anonyme
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000002","role":"authenticated"}', true);
select results_eq(
  $$ select (select count(*)::int from public.contributions),
            (select count(*)::int from public.language_progress),
            (select count(distinct user_id)::int from public.xp_events),
            (select count(*)::int from public.review_assignments where reviewer_id <> auth.uid()),
            (select count(*)::int from public.upload_slots),
            (select count(*)::int from public.quiz_completions) $$,
  $$ values (0, 1, 1, 0, 0, 0) $$,
  'B ne voit que ses propres données');

reset role;
set local role anon;
select throws_ok($$ select count(*) from public.languages $$, '42501', null, 'anon : aucun accès aux langues');
select throws_ok($$ select count(*) from public.contributions $$, '42501', null, 'anon : aucun accès aux contributions');
select throws_ok($$ select public.start_or_resume_language('sus') $$, '42501', null, 'anon : aucune RPC');
select throws_ok($$ select * from public.audio_deletion_claim(1) $$, '42501', null, 'anon : pas de file de suppression');

-- ---------------------------------------------------------------------------
-- Purge des comptes de démonstration (administrateur)
-- ---------------------------------------------------------------------------
reset role;
select is(private.purge_demo_accounts(), 1, 'purge : 1 fichier démo mis en file de suppression');
select results_eq(
  $$ select (select count(*)::int from public.profiles where is_demo),
            (select count(*)::int from public.contributions where is_demo),
            (select accounts from private.demo_purge_log),
            (select count(*)::int from public.contributions
              where not is_demo and user_id::text like '11111111-%'),  -- comptes du test uniquement
            (select reason from private.audio_deletions where storage_path = (select path from p where who = 'k5')) $$,
  $$ values (0, 0, 2, 4, 'demo_purge'::text) $$,
  'purge : comptes et contributions démo supprimés, compteurs journalisés, fichiers en file, données réelles intactes');

-- ---------------------------------------------------------------------------
-- A7 : copie Storage (ou re-dépôt identique) d'un audio existant refusée
-- ---------------------------------------------------------------------------
reset role;
update storage.objects set metadata = metadata || '{"eTag": "\"empreinte-de-c2\""}'
  where name = (select path from p where who = 'k2');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000001","role":"authenticated"}', true);
insert into t select 'k6', audio_key from public.begin_contribution((select ch1 from ids));
insert into storage.objects (bucket_id, name, metadata)
  select 'recordings', path, '{"size":24000,"mimetype":"audio/webm","eTag":"\"empreinte-de-c2\""}' from p where who = 'k6';
select throws_ok(
  $$ select public.submit_contribution((select id from t where who = 'k6'), 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') $$,
  '23505', 'Ce fichier audio a déjà été déposé', 'A7 : fichier identique à un audio existant (copie) refusé');

-- ---------------------------------------------------------------------------
-- Limites quotidiennes, appliquées par le serveur
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000007","role":"authenticated"}', true);
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select is((select count(*)::int from (
           select public.begin_contribution((select ch1 from ids)) from generate_series(1, 60)) s), 60,
  '60 emplacements de dépôt délivrés dans la journée');
select throws_ok($$ select * from public.begin_contribution((select ch1 from ids)) $$, '54000', null,
  'limite quotidienne de contributions appliquée par le serveur');

reset role;
with k as (select gen_random_uuid() as key from generate_series(1, 100))
insert into public.contributions (user_id, language_code, challenge_id, concept_id, item_id, item_text, audio_key, storage_path,
  mime_type, size_bytes, duration_ms, precheck, is_demo, status, community_result)
select '11111111-0000-0000-0000-000000000001', 'sus', (select ch1 from ids), (select concept_mother from ids),
       (select item_id from public.challenges where id = (select ch1 from ids)), '[TEST] limite', key,
       'c/' || key::text || '.webm', 'audio/webm', 1000, 1000, '{}', false, 'awaiting_decision', 'not_applicable'
from k;
insert into public.review_assignments (contribution_id, reviewer_id, expires_at)
select id, '11111111-0000-0000-0000-000000000006', now() + interval '1 hour'
from public.contributions where item_text = '[TEST] limite';
insert into public.reviews (assignment_id, contribution_id, reviewer_id, verdict)
select a.id, a.contribution_id, a.reviewer_id, 'unsure'
from public.review_assignments a join public.contributions c on c.id = a.contribution_id
where c.item_text = '[TEST] limite';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-0000-0000-0000-000000000006","role":"authenticated"}', true);
select throws_ok($$ select * from public.request_review('sus') $$, '54000', null,
  'limite quotidienne d''évaluations (100) appliquée par le serveur');

select * from finish();
rollback;
