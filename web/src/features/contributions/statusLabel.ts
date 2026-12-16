import type { MyContribution } from '../../services/contributions'
import type { ChipTone } from '../../stitch/Indicators'

/**
 * Une réponse en attente de décision n'est audible par un linguiste que si son
 * auteur a accordé la validation linguistique : sans elle, elle reste privée et
 * ne sera jamais décidée (le serveur l'exclut de la file des linguistes).
 */
export function isUnshared(c: MyContribution, linguisticReviewGranted: boolean): boolean {
  return c.status === 'awaiting_decision' && !linguisticReviewGranted
}

/**
 * Libellé, pour l'auteur, de l'état d'une contribution. Le verdict de la
 * communauté reste provisoire : seul un linguiste rend une décision officielle.
 */
export function contributionStatus(c: MyContribution, linguisticReviewGranted: boolean): { label: string; tone: ChipTone } {
  if (isUnshared(c, linguisticReviewGranted)) return { label: 'Non partagée · personne ne peut l’écouter', tone: 'neutral' }
  switch (c.status) {
    case 'awaiting_review':
      return { label: 'En attente d’avis de la communauté', tone: 'warning' }
    case 'awaiting_decision':
      return c.communityResult === 'consent_withdrawn'
        ? { label: 'Écoute communautaire arrêtée · en attente de validation linguistique', tone: 'warning' }
        : { label: 'En attente de validation linguistique', tone: 'warning' }
    case 'accepted':
      return { label: 'Validé par un linguiste', tone: 'success' }
    case 'rejected':
      return { label: 'Non retenu', tone: 'neutral' }
    case 'rerecord_requested':
      return { label: 'Nouvel enregistrement demandé', tone: 'neutral' }
    case 'variant_reported':
      return { label: 'Variante signalée', tone: 'neutral' }
    case 'withdrawn':
      return { label: 'Retiré', tone: 'neutral' }
  }
}
