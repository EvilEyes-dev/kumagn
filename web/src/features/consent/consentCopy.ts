import type { ConsentScope } from '../../services/consents'

/**
 * Résumés courts des autorisations, affichés au moment où la voix est
 * demandée. Ils résument les textes en base (consent_texts.body_fr) sans les
 * remplacer : le texte complet, seul engageant, reste consultable à côté.
 *
 * Choix produit (validé) : KUMAGN ne demande que ce qui sert au jeu.
 *   - collecte, écoute communautaire et validation linguistique : nécessaires
 *     pour jouer (la vérification est la raison d'être de KUMAGN), acceptées en
 *     une action explicite après l'inscription (RequireParticipation), mais
 *     enregistrées finalité par finalité et retirables séparément dans le Profil ;
 *   - évaluation IA, entraînement, publication : jamais demandées. Elles ne
 *     sont affichées dans le Profil que si elles ont été accordées un jour,
 *     pour pouvoir les retirer.
 */
export interface ConsentCopy {
  scope: ConsentScope
  title: string
  summary: string
}

export const COLLECTION_COPY: ConsentCopy = {
  scope: 'collection',
  title: 'Enregistrer et conserver ma voix',
  summary:
    'Nécessaire pour les défis vocaux. Ta voix est conservée de façon privée ; à elle seule, cette autorisation ne permet à personne de l’écouter.',
}

/** Choix unique du premier enregistrement : les deux finalités de vérification. */
export const SHARE_FOR_REVIEW = {
  scopes: ['community_review', 'linguistic_review'] as const satisfies readonly ConsentScope[],
  title: 'Partager ma voix pour qu’elle soit vérifiée',
  summary:
    'D’autres joueurs adultes, sans connaître ton nom, puis des linguistes écoutent ta voix pour vérifier qu’elle nomme bien l’image. Sans cet accord, tes enregistrements restent privés et ne sont pas validés.',
}

/** Les deux finalités de vérification, réglables séparément (Profil). */
export const REVIEW_COPIES: readonly ConsentCopy[] = [
  {
    scope: 'community_review',
    title: 'Écoute par d’autres joueurs adultes',
    summary: 'Ils donnent leur avis sur ta prononciation, sans connaître ton nom, mais ils entendent ta voix.',
  },
  {
    scope: 'linguistic_review',
    title: 'Validation par les linguistes',
    summary: 'Sans cet accord, tes enregistrements ne peuvent pas être validés officiellement.',
  },
]

/** Finalités que KUMAGN ne demande pas : affichées seulement si accordées, pour les retirer. */
export const UNUSED_COPIES: readonly ConsentCopy[] = [
  { scope: 'ai_evaluation', title: 'Test de modèles d’IA', summary: 'KUMAGN ne demande plus cette autorisation.' },
  { scope: 'training', title: 'Entraînement de modèles', summary: 'KUMAGN ne demande plus cette autorisation.' },
  { scope: 'publication', title: 'Publication dans un jeu de données ouvert', summary: 'KUMAGN ne demande plus cette autorisation.' },
]
