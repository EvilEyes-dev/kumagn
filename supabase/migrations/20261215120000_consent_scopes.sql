-- =============================================================================
-- SoussouVoice — nouvelles finalités de consentement.
--
-- Six finalités indépendantes au total :
--   collection ........ collecte et conservation privée de l'enregistrement
--   community_review .. écoute et avis par d'autres joueurs adultes   (NOUVEAU)
--   linguistic_review . écoute et validation par les linguistes        (NOUVEAU)
--   ai_evaluation ..... évaluation de modèles d'IA existants
--   training .......... entraînement de modèles
--   publication ....... publication ou partage des données
--
-- Fichier séparé de la migration suivante : PostgreSQL interdit d'utiliser
-- une valeur d'enum dans la transaction qui l'ajoute.
-- =============================================================================
alter type public.consent_scope add value if not exists 'community_review';
alter type public.consent_scope add value if not exists 'linguistic_review';
