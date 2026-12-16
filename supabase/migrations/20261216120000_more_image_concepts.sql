-- =============================================================================
-- KUMAGN — 23 nouveaux concepts illustrés et leurs défis (soussou et pular).
--
-- Les illustrations (générées par IA) sont dans web/src/assets/concepts/ ;
-- celles de l'eau, du soleil, de la maison, de l'arbre et de « Bonjour » ont été
-- remplacées sous le même nom de fichier : aucune donnée à modifier pour elles.
-- « Merci » garde son illustration.
--
-- Ordre des défis : catégories alternées (fruits, animaux, objets, lieux…) pour
-- que chaque session soit variée. Positions : 107 à 129 en soussou (101 à 106
-- déjà prises), 7 à 29 en pular.
-- =============================================================================

insert into public.concepts (key, kind, gloss_fr, image_path) values
  ('mango',        'word', 'La mangue',          'concepts/mango.webp'),
  ('cow',          'word', 'La vache',           'concepts/cow.webp'),
  ('ball',         'word', 'Le ballon',          'concepts/ball.webp'),
  ('tomatoes',     'word', 'Les tomates',        'concepts/tomatoes.webp'),
  ('road',         'word', 'La route',           'concepts/road.webp'),
  ('pineapple',    'word', 'L''ananas',          'concepts/pineapple.webp'),
  ('t_shirt',      'word', 'Le t-shirt',         'concepts/t_shirt.webp'),
  ('cassava',      'word', 'Le manioc',          'concepts/cassava.webp'),
  ('field',        'word', 'Le champ',           'concepts/field.webp'),
  ('bananas',      'word', 'Les bananes',        'concepts/bananas.webp'),
  ('sandals',      'word', 'Les sandales',       'concepts/sandals.webp'),
  ('onion',        'word', 'Les oignons',        'concepts/onion.webp'),
  ('peanuts',      'word', 'Les arachides',      'concepts/peanuts.webp'),
  ('orange',       'word', 'L''orange',          'concepts/orange.webp'),
  ('okra',         'word', 'Le gombo',           'concepts/okra.webp'),
  ('trousers',     'word', 'Le pantalon',        'concepts/trousers.webp'),
  ('papaya',       'word', 'La papaye',          'concepts/papaya.webp'),
  ('chili',        'word', 'Les piments',        'concepts/chili.webp'),
  ('maize',        'word', 'Le maïs',            'concepts/maize.webp'),
  ('avocado',      'word', 'L''avocat',          'concepts/avocado.webp'),
  ('sweet_potato', 'word', 'La patate douce',    'concepts/sweet_potato.webp'),
  ('eggplant',     'word', 'L''aubergine',       'concepts/eggplant.webp'),
  ('potato',       'word', 'La pomme de terre',  'concepts/potato.webp');

insert into public.challenges (language_code, concept_id, instruction_key, position, is_active)
select l.code, k.id, 'name_image', l.base + v.pos, true
from (values
  ('mango', 7), ('cow', 8), ('ball', 9), ('tomatoes', 10), ('road', 11), ('pineapple', 12),
  ('t_shirt', 13), ('cassava', 14), ('field', 15), ('bananas', 16), ('sandals', 17), ('onion', 18),
  ('peanuts', 19), ('orange', 20), ('okra', 21), ('trousers', 22), ('papaya', 23), ('chili', 24),
  ('maize', 25), ('avocado', 26), ('sweet_potato', 27), ('eggplant', 28), ('potato', 29)
) as v (key, pos)
join public.concepts k on k.key = v.key
cross join (values ('sus', 100), ('fuf', 0)) as l (code, base);
