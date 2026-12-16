-- Tests du retrait du consentement à l'écoute communautaire (migrations
-- 20261215200000 et 20261215200100). Transaction annulée à la fin.
-- Utilisateurs et fichiers audio : FIXTURES FACTICES.
--
-- A  : auteur (collecte + écoute communautaire + validation linguistique)
-- A2 : auteur qui retire la validation linguistique après son envoi
--      (depuis 20261216150000, enregistrer exige les deux accords de vérification)
-- O  : autre auteur (isolation)
-- B, C, D : évaluateurs adultes ; V : linguiste (validator)
--
-- Déterminisme : request_review choisit au hasard parmi les contributions
-- éligibles ; le scénario garde une seule contribution éligible à chaque appel.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

-- ---------------------------------------------------------------------------
-- Fixtures (postgres)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('22222222-0000-0000-0000-000000000001', 'auteur-a@test.local'),
  ('22222222-0000-0000-0000-000000000002', 'auteur-a2@test.local'),
  ('22222222-0000-0000-0000-000000000003', 'eval-b@test.local'),
  ('22222222-0000-0000-0000-000000000004', 'eval-c@test.local'),
  ('22222222-0000-0000-0000-000000000005', 'eval-d@test.local'),
  ('22222222-0000-0000-0000-000000000006', 'linguiste-v@test.local'),
  ('22222222-0000-0000-0000-000000000007', 'auteur-o@test.local');
update public.profiles set role = 'validator' where id = '22222222-0000-0000-0000-000000000006';
-- Comptes de démonstration : isolés par le serveur des données réelles
-- éventuellement présentes en base (request_review, linguist_queue).
update public.profiles set is_demo = true where id::text like '22222222-%';

create temp table ids as select
  (select id from public.consent_texts where scope = 'collection' and is_current)        as c_collection,
  (select id from public.consent_texts where scope = 'community_review' and is_current)  as c_community,
  (select id from public.consent_texts where scope = 'linguistic_review' and is_current) as c_linguistic,
  (select id from public.challenges where language_code = 'sus' and position = 101)      as ch1;  -- défi par image
grant select on ids to authenticated;

-- t : contributions créées ; asg : attributions reçues (avec le chemin audio,
-- seul moyen pour un évaluateur de le connaître).
create temp table t (who text primary key, id uuid not null);
grant select, insert on t to authenticated;
create temp table asg (who text primary key, assignment_id uuid, contribution_id uuid, storage_path text);
grant select, insert on asg to authenticated;

create function pg_temp.as_user(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;

-- Contribution complète par le circuit normal : emplacement, dépôt, soumission.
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
-- Profils et consentements (authenticated)
-- ---------------------------------------------------------------------------
set local role authenticated;

select pg_temp.as_user('22222222-0000-0000-0000-000000000001');  -- A
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select public.start_or_resume_language('sus');

select pg_temp.as_user('22222222-0000-0000-0000-000000000002');  -- A2 (retirera la validation linguistique)
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select public.start_or_resume_language('sus');

select pg_temp.as_user('22222222-0000-0000-0000-000000000007');  -- O
select public.attest_adult();
select public.record_consent((select c_collection from ids), true);
select public.record_consent((select c_community from ids), true);
select public.record_consent((select c_linguistic from ids), true);
select public.start_or_resume_language('sus');

select pg_temp.as_user('22222222-0000-0000-0000-000000000003');  -- B
select public.attest_adult();
select public.start_or_resume_language('sus');
select pg_temp.as_user('22222222-0000-0000-0000-000000000004');  -- C
select public.attest_adult();
select public.start_or_resume_language('sus');
select pg_temp.as_user('22222222-0000-0000-0000-000000000005');  -- D
select public.attest_adult();
select public.start_or_resume_language('sus');

-- ---------------------------------------------------------------------------
-- cA1 : un avis décisif (B), une attribution active sans avis (C)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('22222222-0000-0000-0000-000000000001');
insert into t select 'cA1', pg_temp.contribute((select ch1 from ids));

select pg_temp.as_user('22222222-0000-0000-0000-000000000003');
insert into asg select 'B', assignment_id, contribution_id, storage_path from public.request_review('sus');
select public.submit_review((select assignment_id from asg where who = 'B'), 'correct');

select pg_temp.as_user('22222222-0000-0000-0000-000000000004');
insert into asg select 'C', assignment_id, contribution_id, storage_path from public.request_review('sus');
select is((select contribution_id from asg where who = 'C'), (select id from t where who = 'cA1'),
  'fixture : C a une attribution active sur cA1');
select is((select count(*)::int from storage.objects where name = (select storage_path from asg where who = 'C')), 1,
  'avant le retrait : l''évaluateur C lit l''audio de cA1');

-- États protégés de A (créés après les attributions : jamais proposés à B ou C)
select pg_temp.as_user('22222222-0000-0000-0000-000000000001');
insert into t select 'cA2', pg_temp.contribute((select ch1 from ids));  -- -> awaiting_decision
insert into t select 'cA3', pg_temp.contribute((select ch1 from ids));  -- -> accepted
insert into t select 'cA4', pg_temp.contribute((select ch1 from ids));  -- -> withdrawn
insert into t select 'cA5', pg_temp.contribute((select ch1 from ids));  -- -> rejected
select public.withdraw_contribution((select id from t where who = 'cA4'));

select pg_temp.as_user('22222222-0000-0000-0000-000000000007');
insert into t select 'cO1', pg_temp.contribute((select ch1 from ids));

reset role;
update public.contributions set status = 'awaiting_decision', community_result = 'correct'
  where id = (select id from t where who = 'cA2');
update public.contributions set status = 'accepted', community_result = 'correct'
  where id = (select id from t where who = 'cA3');
update public.contributions set status = 'rejected', community_result = 'incorrect'
  where id = (select id from t where who = 'cA5');

-- Instantané avant le retrait
create temp table snap as
  select t.who, c.status::text as status, c.community_result::text as community_result
  from t join public.contributions c on c.id = t.id
  where t.who in ('cA2', 'cA3', 'cA4', 'cA5', 'cO1');
create temp table before as select
  (select count(*)::int from public.reviews where contribution_id = (select id from t where who = 'cA1')) as reviews_cA1,
  (select xp from public.language_progress
    where user_id = '22222222-0000-0000-0000-000000000003' and language_code = 'sus') as xp_b,
  (select count(*)::int from public.xp_events where user_id = '22222222-0000-0000-0000-000000000003') as xp_events_b;

-- ---------------------------------------------------------------------------
-- Retrait du consentement communautaire par A
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000001');
select public.record_consent((select c_community from ids), false);

reset role;
select results_eq(
  $$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'cA1') $$,
  $$ values ('awaiting_decision'::text, 'consent_withdrawn'::text) $$,
  '1. awaiting_review -> awaiting_decision / consent_withdrawn');
select results_eq(
  $$ select t.who, c.status::text, c.community_result::text from t join public.contributions c on c.id = t.id
     where t.who in ('cA2', 'cA3', 'cA4', 'cA5') order by t.who $$,
  $$ select who, status, community_result from snap where who in ('cA2', 'cA3', 'cA4', 'cA5') order by who $$,
  '2. états protégés inchangés : en attente de décision, acceptée, retirée, rejetée');
select results_eq(
  $$ select c.status::text, c.community_result::text from public.contributions c where c.id = (select id from t where who = 'cO1') $$,
  $$ select status, community_result from snap where who = 'cO1' $$,
  'les contributions d''un autre auteur ne sont pas modifiées');
select results_eq(
  $$ select (select count(*)::int from public.reviews where contribution_id = (select id from t where who = 'cA1')),
            (select xp from public.language_progress
              where user_id = '22222222-0000-0000-0000-000000000003' and language_code = 'sus'),
            (select count(*)::int from public.xp_events where user_id = '22222222-0000-0000-0000-000000000003') $$,
  $$ select reviews_cA1, xp_b, xp_events_b from before $$,
  '3. avis et XP déjà acquis conservés');
select ok((select expires_at <= now() from public.review_assignments where id = (select assignment_id from asg where who = 'C')),
  '4. l''attribution active de C est clôturée');

set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000004');  -- C
select throws_ok($$ select public.submit_review((select assignment_id from asg where who = 'C'), 'correct') $$,
  '22023', null, '4. C ne peut plus soumettre d''avis (22023)');
select is((select count(*)::int from storage.objects where name = (select storage_path from asg where who = 'C')), 0,
  '5. l''évaluateur C ne lit plus l''audio de cA1');
select is((select count(*)::int from public.request_review('sus') where contribution_id = (select id from t where who = 'cA1')), 0,
  'cA1 n''est plus attribuable');

select pg_temp.as_user('22222222-0000-0000-0000-000000000006');  -- V
select results_eq(
  $$ select community_result::text, reviews_correct from public.linguist_queue('sus')
     where contribution_id = (select id from t where who = 'cA1') $$,
  $$ values ('consent_withdrawn'::text, 1) $$,
  '6. avec validation linguistique : cA1 dans la file du linguiste, avis partiels visibles');

-- ---------------------------------------------------------------------------
-- 6. Consentement linguistique indépendant (A2 le retire après son envoi)
-- ---------------------------------------------------------------------------
select pg_temp.as_user('22222222-0000-0000-0000-000000000002');  -- A2
insert into t select 'cN1', pg_temp.contribute((select ch1 from ids));
select public.record_consent((select c_linguistic from ids), false);
select public.record_consent((select c_community from ids), false);

reset role;
select results_eq(
  $$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'cN1') $$,
  $$ values ('awaiting_decision'::text, 'consent_withdrawn'::text) $$,
  '6. sans validation linguistique : la contribution est quand même transférée');
select ok(private.has_consent('22222222-0000-0000-0000-000000000001', 'linguistic_review')
          and not private.has_consent('22222222-0000-0000-0000-000000000002', 'linguistic_review'),
  '6. consentements linguistiques indépendants : celui de A reste accordé, celui de A2 retiré');

set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000006');  -- V
select is((select count(*)::int from public.linguist_queue('sus') where contribution_id = (select id from t where who = 'cN1')), 0,
  '6. sans validation linguistique : absente de la file du linguiste');
select throws_ok($$ select public.decide_contribution((select id from t where who = 'cN1'), 'accepted') $$,
  '42501', null, '6. sans validation linguistique : aucune décision possible');

-- ---------------------------------------------------------------------------
-- Idempotence
-- ---------------------------------------------------------------------------
select pg_temp.as_user('22222222-0000-0000-0000-000000000001');  -- A
select lives_ok($$ select public.record_consent((select c_community from ids), false) $$,
  'un second retrait est accepté');
reset role;
select results_eq(
  $$ select c.status::text, c.community_result::text,
            (select count(*)::int from public.reviews r where r.contribution_id = c.id)
     from public.contributions c where c.id = (select id from t where who = 'cA1') $$,
  $$ values ('awaiting_decision'::text, 'consent_withdrawn'::text, 1) $$,
  'un second retrait n''a aucun effet supplémentaire');
select is(private.end_community_phase('22222222-0000-0000-0000-000000000001'), 0,
  'end_community_phase est idempotente (0 contribution transférée)');

-- ---------------------------------------------------------------------------
-- 7. Réaccord : pas de réactivation, nouvelles contributions acceptées
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000007');  -- O retire cO1 : plus aucune contribution éligible
select public.withdraw_contribution((select id from t where who = 'cO1'));

select pg_temp.as_user('22222222-0000-0000-0000-000000000001');  -- A
select public.record_consent((select c_community from ids), true);
reset role;
select results_eq(
  $$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'cA1') $$,
  $$ values ('awaiting_decision'::text, 'consent_withdrawn'::text) $$,
  '7. après réaccord, la contribution transférée reste en attente de décision');

set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000005');  -- D
select is((select count(*)::int from public.request_review('sus')
           where contribution_id in ((select id from t where who = 'cA1'), (select id from t where who = 'cN1'))), 0,
  '7. aucune contribution transférée ne redevient attribuable');

select pg_temp.as_user('22222222-0000-0000-0000-000000000001');  -- A
insert into t select 'cA6', pg_temp.contribute((select ch1 from ids));
reset role;
select results_eq(
  $$ select status::text, community_result::text from public.contributions where id = (select id from t where who = 'cA6') $$,
  $$ values ('awaiting_review'::text, 'pending'::text) $$,
  '7. une nouvelle contribution utilise le consentement réaccordé');

set local role authenticated;
select pg_temp.as_user('22222222-0000-0000-0000-000000000005');  -- D
select is((select contribution_id from public.request_review('sus')), (select id from t where who = 'cA6'),
  '7. la nouvelle contribution est attribuable');

select pg_temp.as_user('22222222-0000-0000-0000-000000000006');  -- V
select lives_ok($$ select public.decide_contribution((select id from t where who = 'cA1'), 'accepted') $$,
  '6. avec validation linguistique : le linguiste décide sur la contribution transférée');

-- ---------------------------------------------------------------------------
-- Structure et droits
-- ---------------------------------------------------------------------------
reset role;
select has_trigger('public', 'consent_events', 'consent_events_end_community_phase',
  'trigger de fin de phase communautaire présent');
select ok(not has_function_privilege('authenticated', 'private.end_community_phase(uuid)', 'execute')
          and not has_function_privilege('anon', 'private.end_community_phase(uuid)', 'execute')
          and not has_function_privilege('service_role', 'private.end_community_phase(uuid)', 'execute')
          and not has_function_privilege('authenticated', 'private.on_consent_event()', 'execute'),
  'les nouvelles fonctions ne sont appelables par aucun client');
select ok(has_function_privilege('authenticated', 'public.linguist_queue(text, boolean)', 'execute')
          and has_function_privilege('authenticated', 'private.can_read_contribution_audio(text)', 'execute')
          and not has_function_privilege('anon', 'public.linguist_queue(text, boolean)', 'execute')
          and not has_function_privilege('anon', 'private.can_read_contribution_audio(text)', 'execute'),
  'fonctions remplacées : droits inchangés');
select ok('consent_withdrawn' = any(enum_range(null::public.community_result)::text[]),
  'valeur consent_withdrawn présente dans l''enum');

select * from finish();
rollback;
