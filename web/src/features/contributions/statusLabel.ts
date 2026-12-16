import type { MyContribution } from '../../services/contributions'
import type { ChipTone } from '../../stitch/Indicators'

/**
 * Libellé, pour l'auteur, de l'état d'une contribution. Le verdict de la
 * communauté reste provisoire : seul un linguiste rend une décision officielle.
 */
export function contributionStatus(c: MyContribution): { label: string; tone: ChipTone } {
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
