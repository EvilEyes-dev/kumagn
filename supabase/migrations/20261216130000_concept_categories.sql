-- =============================================================================
-- KUMAGN — catégories d'images : le parcours de la Collection.
--
-- Chaque image (concept illustré) appartient à une catégorie. Les catégories ont
-- un ordre : dans l'application, une catégorie s'ouvre quand toutes les images
-- de la précédente ont été envoyées (règle de jeu appliquée par l'interface ;
-- elle ne protège aucune donnée). Une catégorie sans image (« Bientôt ») ne
-- bloque pas la suite. Ajouter une catégorie ou une image ne demande aucun
-- changement d'interface : une ligne ici, une illustration dans
-- web/src/assets/concepts/.
-- =============================================================================

create table public.categories (
  key       text primary key check (key ~ '^[a-z_]+$'),
  name_fr   text not null check (length(name_fr) between 1 and 60),
  position  smallint not null unique check (position > 0)
);

alter table public.concepts add column category_key text references public.categories (key);

-- Lecture seule pour les joueurs connectés ; aucune écriture côté client.
revoke all on public.categories from anon, authenticated;
grant select on public.categories to authenticated;
alter table public.categories enable row level security;
create policy "categories: lecture" on public.categories
  for select to authenticated using (true);

insert into public.categories (key, name_fr, position) values
  ('greetings_home', 'Salutations et maison',   1),
  ('fruits',         'Fruits',                  2),
  ('vegetables',     'Légumes',                 3),
  ('staples',        'Tubercules et céréales',  4),
  ('clothes',        'Vêtements',               5),
  ('nature',         'Nature et animaux',       6),
  ('trees',          'Arbres',                  7);

update public.concepts k set category_key = v.category
from (values
  ('hello', 'greetings_home'), ('thank_you', 'greetings_home'), ('house', 'greetings_home'),
  ('water', 'greetings_home'), ('ball', 'greetings_home'),
  ('mango', 'fruits'), ('bananas', 'fruits'), ('orange', 'fruits'), ('pineapple', 'fruits'),
  ('papaya', 'fruits'), ('avocado', 'fruits'),
  ('tomatoes', 'vegetables'), ('onion', 'vegetables'), ('chili', 'vegetables'), ('okra', 'vegetables'),
  ('eggplant', 'vegetables'),
  ('cassava', 'staples'), ('sweet_potato', 'staples'), ('potato', 'staples'), ('maize', 'staples'),
  ('peanuts', 'staples'),
  ('t_shirt', 'clothes'), ('trousers', 'clothes'), ('sandals', 'clothes'),
  ('sun', 'nature'), ('field', 'nature'), ('road', 'nature'), ('cow', 'nature'),
  ('tree', 'trees')
) as v (key, category)
where k.key = v.key;
