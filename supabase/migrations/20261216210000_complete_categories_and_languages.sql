-- =============================================================================
-- KUMAGN — catégories complètes (6 images chacune) et langues.
--
-- 1. 13 nouveaux concepts illustrés (photos générées par IA) : chaque catégorie
--    compte désormais 6 images (42 au total).
-- 2. Défis par image de ces concepts en soussou (positions 130 à 142) et en
--    pular (30 à 42).
-- 3. Malinké (emk) jouable, avec un défi par image (positions 1 à 42, dans
--    l'ordre du pular).
-- 4. Kissi (kqs, kissi du Nord) et Guerzé (gkp, kpellé de Guinée) déclarés
--    « en préparation » : affichés, pas encore jouables.
-- =============================================================================

insert into public.concepts (key, kind, gloss_fr, image_path, category_key) values
  ('mortar_pestle',  'word', 'Le mortier et le pilon', 'concepts/mortar_pestle.webp',  'greetings_home'),
  ('cassava_leaves', 'word', 'La feuille de manioc',   'concepts/cassava_leaves.webp', 'vegetables'),
  ('rice',           'word', 'Le riz',                 'concepts/rice.webp',           'staples'),
  ('boubou',         'word', 'Le boubou',              'concepts/boubou.webp',         'clothes'),
  ('hat',            'word', 'Le chapeau',             'concepts/hat.webp',            'clothes'),
  ('pagne',          'word', 'Le pagne',               'concepts/pagne.webp',          'clothes'),
  ('goat',           'word', 'La chèvre',              'concepts/goat.webp',           'nature'),
  ('chicken',        'word', 'La poule',               'concepts/chicken.webp',        'nature'),
  ('mango_tree',     'word', 'Le manguier',            'concepts/mango_tree.webp',     'trees'),
  ('baobab',         'word', 'Le baobab',              'concepts/baobab.webp',         'trees'),
  ('palm_tree',      'word', 'Le palmier',             'concepts/palm_tree.webp',      'trees'),
  ('kola_tree',      'word', 'Le kolatier',            'concepts/kola_tree.webp',      'trees'),
  ('banana_tree',    'word', 'Le bananier',            'concepts/banana_tree.webp',    'trees');

insert into public.challenges (language_code, concept_id, instruction_key, position, is_active)
select l.code, k.id, 'name_image', l.base + v.pos, true
from (values
  ('mortar_pestle', 30), ('cassava_leaves', 31), ('rice', 32), ('boubou', 33), ('hat', 34), ('pagne', 35),
  ('goat', 36), ('chicken', 37), ('mango_tree', 38), ('baobab', 39), ('palm_tree', 40), ('kola_tree', 41),
  ('banana_tree', 42)
) as v (key, pos)
join public.concepts k on k.key = v.key
cross join (values ('sus', 100), ('fuf', 0)) as l (code, base);

-- Malinké : mêmes images, même ordre que le pular.
update public.languages set status = 'available' where code = 'emk';
insert into public.challenges (language_code, concept_id, instruction_key, position, is_active)
select 'emk', c.concept_id, 'name_image', c.position, true
from public.challenges c
where c.language_code = 'fuf' and c.is_active and c.concept_id is not null;

insert into public.languages (code, name_fr, status, sort_order) values
  ('kqs', 'Kissi',  'in_preparation', 4),
  ('gkp', 'Guerzé', 'in_preparation', 5);
