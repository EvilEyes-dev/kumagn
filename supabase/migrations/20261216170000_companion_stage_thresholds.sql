-- =============================================================================
-- KUMAGN — Kémo grandit moins vite : chaque stade se mérite.
--
-- Avec +10 XP par réponse envoyée, l'ancien seuil de 50 XP était atteint dès la
-- première catégorie (5 images). Nouveaux seuils :
--   Jeune compagnon   100 XP : au moins une catégorie entière, plus une
--                              deuxième ou une dizaine de vérifications ;
--   Compagnon évolué  300 XP : environ tout le parcours actuel (29 images).
-- Le stade est calculé en direct depuis l'XP (public.companion_stage) : aucune
-- donnée à recalculer. Un joueur entre 50 et 99 XP redevient « Bébé ».
-- Ordre des mises à jour : min_xp est unique.
-- =============================================================================
update public.companion_stages set min_xp = 300 where stage = 3;
update public.companion_stages set min_xp = 100 where stage = 2;
