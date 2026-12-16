-- Tests des défis par image (migration 20261215220000). Transaction annulée.
-- Utilisateurs et fichiers audio : FIXTURES FACTICES.
--
-- A : auteur en pular (collecte + écoute communautaire + validation linguistique)
-- B : évaluateur en pular ; S : évaluateur en soussou ; V : linguiste (validator)
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- ---------------------------------------------------------------------------
-- Fixtures (postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('33333333-0000-0000-0000-000000000001', 'auteur-pular@test.local'),
  ('33333333-0000-0000-0000-000000000002', 'eval-pular@test.local'),
  ('33333333-0000-0000-0000-000000000003', 'eval-soussou@test.local'),
  ('33333333-0000-0000-0000-000000000004', 'linguiste@test.local');
update public.profiles set role = 'validator' where id = '33333333-0000-0000-0000-000000000004';
-- Comptes de démonstration : isolés par le serveur des données réelles
-- éventuellement présentes en base (request_review, linguist_queue).
update public.profiles set is_demo = true where id::text like '33333333-%';
insert into public.concepts (key, kind, gloss_fr) values ('test_no_image', 'word', '[TEST] concept sans image');

create temp table ids as select
  (select id from public.consent_texts where scope = 'collection' and is_current)        as c_collection,
  (select id from public.consent_texts where scope = 'community_review' and is_current)  as c_community,
  (select id from public.consent_texts where scope = 'linguistic_review' and is_current) as c_linguistic,
  (select c.id from public.challenges c join public.concepts k on k.id = c.concept_id
    where c.language_code = 'fuf' and k.key = 'water')                                  as fuf_water,
  (select id from public.concepts where key = 'water')                                   as k_water;
grant select on ids to authenticated;
create temp table t (who text primary key, id uuid not null);
grant select, insert on t to authenticated;
create temp table asg (who text primary key, assignment_id uuid, storage_path text);
grant select, insert on asg to authenticated;

create function pg_temp.as_user(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.contribute(p_challenge uuid) returns uuid language plpgsql as $$
declare
  v_key uuid;
  v_id  uuid;
begin
  select b.audio_key into v_key from public.begin_contribution(p_challenge) b;
  insert into storage.objects (bucket_id, name, metadata)
  values ('recordings', 'c/' || v_key::text || '.webm', '{"size":24000,"mimetype":"audio/webm"}');
  select c.id into v_id
  from public.submit_contribution(v_key, 1200, '{"peak":0.5,"clipped_ratio":0,"voiced_ratio":0.6}') c;
  return v_id;
end;
$$;
grant execute on function pg_temp.as_user(uuid), pg_temp.contribute(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Contenu et schéma
-- ---------------------------------------------------------------------------
select results_eq(
  $$ select code, name_fr, status::text from public.languages order by sort_order $$,
  $$ values ('sus'::text, 'Soussou'::text, 'available'::text), ('fuf', 'Pular', 'available'), ('emk', 'Malinké', 'available'),
            ('kqs', 'Kissi', 'in_preparation'), ('gkp', 'Guerzé', 'in_preparation') $$,
  'soussou, pular et malinké disponibles ; kissi et guerzé en préparation');
select is((select count(*)::int from public.concepts where image_path is not null), 42, '42 concepts illustrés');
select results_eq(
  $$ select language_code, count(*)::int from public.challenges
     where is_active and item_id is null and instruction_key = 'name_image' group by 1 order by 1 $$,
  $$ values ('emk'::text, 42), ('fuf', 42), ('sus', 42) $$,
  '42 défis par image actifs en malinké, pular et soussou');
select is((select count(*)::int from public.challenges where is_active and item_id is not null), 0,
  'défis à mot écrit désactivés');
select is((select count(*)::int from public.linguistic_items where language_code = 'sus' and status = 'validated'), 16,
  'lexique soussou conservé (16 mots validés)');
select col_not_null('public', 'contributions', 'concept_id', 'toute contribution porte un concept');
select throws_ok(
  $$ insert into public.challenges (language_code, concept_id, instruction_key, position, is_active)
     select 'fuf', id, 'name_image', 99, true from public.concepts where key = 'test_no_image' $$,
  '23514', null, 'un défi par image exige un concept illustré');
select throws_ok(
  $$ insert into public.challenges (language_code, position, is_active) values ('fuf', 98, false) $$,
  '23514', null, 'un défi porte sur un mot ou sur un concept');

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('33333333-0000-0000-0000-000000000001');  -- A
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select lives_ok($$ select public.start_or_resume_language('fuf') $$, 'le pular se démarre (défis par image)');
select throws_ok($$ select public.start_or_resume_language('kqs') $$, '22023', null,
  'le kissi, en préparation, ne se démarre pas');
select lives_ok($$ select public.start_or_resume_language('emk') $$, 'le malinké se démarre (défis par image)');

select pg_temp.as_user('33333333-0000-0000-0000-000000000002');  -- B
select public.attest_adult();
select public.start_or_resume_language('fuf');
select pg_temp.as_user('33333333-0000-0000-0000-000000000003');  -- S
select public.attest_adult();
select public.start_or_resume_language('sus');

-- ---------------------------------------------------------------------------
-- Contribution : réponse vocale à une image, sans mot écrit
-- ---------------------------------------------------------------------------
select pg_temp.as_user('33333333-0000-0000-0000-000000000001');  -- A
insert into t select 'cA', pg_temp.contribute((select fuf_water from ids));
select results_eq(
  $$ select c.language_code, c.item_id is null, c.item_text is null, k.key, c.status::text, c.community_result::text
     from public.contributions c join public.concepts k on k.id = c.concept_id
     where c.id = (select id from t where who = 'cA') $$,
  $$ values ('fuf'::text, true, true, 'water'::text, 'awaiting_review'::text, 'pending'::text) $$,
  'contribution en pular sur l''image « eau », sans texte attendu');
select throws_ok($$ select * from public.answer_quiz((select fuf_water from ids), (select k_water from ids)) $$,
  '22023', null, 'le quiz reste réservé aux mots écrits validés');

-- ---------------------------------------------------------------------------
-- Évaluation : uniquement dans la langue de l'évaluateur, image et sens fournis
-- ---------------------------------------------------------------------------
select pg_temp.as_user('33333333-0000-0000-0000-000000000003');  -- S (soussou)
select is((select count(*)::int from public.request_review('sus')), 0,
  'un évaluateur en soussou ne reçoit pas les vocaux en pular');

select pg_temp.as_user('33333333-0000-0000-0000-000000000002');  -- B (pular)
insert into asg select 'B', assignment_id, storage_path from public.request_review('fuf');
select results_eq(
  $$ select r.concept_gloss, r.image_path, r.item_text is null from public.request_review('fuf') r $$,
  $$ values ('L''eau'::text, 'concepts/water.webp'::text, true) $$,
  'l''évaluateur reçoit l''image et son sens, pas de mot écrit');
select is((select count(*)::int from storage.objects where name = (select storage_path from asg where who = 'B')), 1,
  'l''évaluateur lit le vocal pendant son attribution');
select lives_ok($$ select public.submit_review((select assignment_id from asg where who = 'B'), 'correct') $$,
  'avis « correct » enregistré');

-- ---------------------------------------------------------------------------
-- Linguiste : file avec image et sens, décision officielle
-- ---------------------------------------------------------------------------
select pg_temp.as_user('33333333-0000-0000-0000-000000000004');  -- V
select results_eq(
  $$ select concept_gloss, image_path, reviews_correct, item_text is null from public.linguist_queue('fuf')
     where contribution_id = (select id from t where who = 'cA') $$,
  $$ values ('L''eau'::text, 'concepts/water.webp'::text, 1, true) $$,
  'file du linguiste : image, sens et avis');
select lives_ok($$ select public.decide_contribution((select id from t where who = 'cA'), 'accepted') $$,
  'le linguiste accepte la réponse vocale à l''image');

-- ---------------------------------------------------------------------------
-- Cohérence et droits
-- ---------------------------------------------------------------------------
reset role;
select throws_ok(
  $$ insert into public.contributions (user_id, language_code, challenge_id, concept_id, item_text, audio_key,
       storage_path, mime_type, size_bytes, duration_ms, precheck, is_demo)
     select '33333333-0000-0000-0000-000000000001', 'fuf', (select fuf_water from ids), (select k_water from ids),
            '[TEST] texte sans élément', k, 'c/' || k::text || '.webm', 'audio/webm', 1000, 1000, '{}', false
     from (select gen_random_uuid() as k) s $$,
  '23514', null, 'un texte attendu exige un élément linguistique');
select ok(has_function_privilege('authenticated', 'public.request_review(text)', 'execute')
          and has_function_privilege('authenticated', 'public.linguist_queue(text, boolean)', 'execute')
          and not has_function_privilege('anon', 'public.request_review(text)', 'execute')
          and not has_function_privilege('anon', 'public.linguist_queue(text, boolean)', 'execute'),
  'fonctions recréées : mêmes droits qu''avant');
select ok(pg_get_function_result('public.request_review(text)'::regprocedure) !~* '(user|owner|email|author)',
  'request_review ne renvoie aucun identifiant de compte');

select * from finish();
rollback;
