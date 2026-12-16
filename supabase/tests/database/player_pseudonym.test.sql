-- Pseudonyme du joueur : format, unicité, reprise à l'inscription, confidentialité.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('55555555-0000-0000-0000-000000000001', 'p1@test.local', '{"pseudonym":"Kumba_22"}'),
  ('55555555-0000-0000-0000-000000000002', 'p2@test.local', '{"pseudonym":"kumba_22"}'),
  ('55555555-0000-0000-0000-000000000003', 'p3@test.local', '{"pseudonym":"<script>"}'),
  ('55555555-0000-0000-0000-000000000004', 'p4@test.local', '{}');

select is((select pseudonym from public.profiles where id = '55555555-0000-0000-0000-000000000001'), 'Kumba_22',
  'inscription : pseudonyme valide repris');
select is((select pseudonym from public.profiles where id = '55555555-0000-0000-0000-000000000002'), null,
  'inscription : pseudonyme déjà pris (majuscules ignorées) : profil créé sans, l''inscription n''échoue pas');
select is((select pseudonym from public.profiles where id = '55555555-0000-0000-0000-000000000003'), null,
  'inscription : pseudonyme invalide ignoré');
select is((select count(*)::int from public.profiles where id::text like '55555555-%'), 4,
  'chaque inscription crée son profil');

set local role anon;
select results_eq($$ select public.pseudonym_available('KUMBA_22'), public.pseudonym_available('Mariama.D'),
                            public.pseudonym_available('ab'), public.pseudonym_available('a b c') $$,
  $$ values (false, true, false, false) $$, 'disponibilité (visiteur) : pris, libre, trop court, espaces refusés');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"55555555-0000-0000-0000-000000000004","role":"authenticated"}', true);
select is(public.set_pseudonym('  Mariama.D  '), 'Mariama.D', 'choix du pseudonyme (espaces de bord retirés)');
select throws_ok($$ select public.set_pseudonym('KUMBA_22') $$, '23505', null, 'pseudonyme déjà pris : refusé');
select throws_ok($$ select public.set_pseudonym('x') $$, '22023', null, 'pseudonyme trop court : refusé');
select throws_ok($$ select public.set_pseudonym('Ok;drop') $$, '22023', null, 'caractères interdits : refusé');
select is((select pseudonym from public.profiles), 'Mariama.D', 'je lis mon propre pseudonyme');
select is((select count(*)::int from public.profiles where pseudonym = 'Kumba_22'), 0,
  'je ne lis jamais le pseudonyme d''un autre joueur');
select throws_ok($$ update public.profiles set pseudonym = 'Pirate' $$, '42501', null,
  'aucune écriture directe sur les profils');
reset role;

set local role anon;
select throws_ok($$ select public.set_pseudonym('Anonyme1') $$, '42501', null, 'un visiteur ne choisit pas de pseudonyme');
reset role;

select * from finish();
rollback;
