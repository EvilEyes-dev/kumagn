-- Catégories d'images (parcours de la Collection) : contenu et droits.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select results_eq(
  $$ select key from public.categories order by position $$,
  $$ values ('greetings_home'::text), ('fruits'), ('vegetables'), ('staples'), ('clothes'), ('nature'), ('trees') $$,
  'sept catégories, dans l''ordre du parcours');
select is((select count(*)::int from public.concepts where image_path is not null and category_key is null), 0,
  'chaque image appartient à une catégorie');
select is((select count(*)::int from public.concepts where category_key = 'trees'), 1,
  'Arbres : une image pour l''instant (d''autres viendront)');

insert into auth.users (id, email) values ('44444444-0000-0000-0000-000000000001', 'cat@test.local');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::int from public.categories), 7, 'un joueur connecté lit les catégories');
select throws_ok($$ insert into public.categories (key, name_fr, position) values ('x', 'X', 99) $$,
  '42501', null, 'un joueur ne peut pas créer de catégorie');
select throws_ok($$ update public.concepts set category_key = 'fruits' $$,
  '42501', null, 'un joueur ne peut pas changer la catégorie d''une image');
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.categories $$, '42501', null, 'un visiteur anonyme ne lit pas les catégories');

select * from finish();
rollback;
