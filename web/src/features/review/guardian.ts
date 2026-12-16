/**
 * « Gardien des voix » : la vérification communautaire, présentée comme un rôle
 * du joueur (écouter les autres, confirmer leurs réponses).
 *
 * Gains d'XP affichés : ce sont ceux du SERVEUR (private.cfg : xp_review_decisive
 * = 5, xp_review_unsure = 2, migration 20261215120100). À mettre à jour ensemble.
 */
export const GUARDIAN_NAME = 'Gardien des voix'
export const GUARDIAN_XP = { decisive: 5, unsure: 2 } as const
