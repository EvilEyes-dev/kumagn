import type { CommunityResult, OfficialDecision } from '../../services/contributions'
import type { ChipTone } from '../../stitch/Indicators'

/**
 * Catégories de la file, dans l'ordre de priorité de linguist_queue (serveur).
 * « pending » (avis communautaire en cours) n'est pas une catégorie : ces
 * contributions ne sont pas proposées à la décision depuis l'interface.
 */
export type CategoryId = 'disputed' | 'inconclusive' | 'incorrect' | 'no_review' | 'correct'

export const CATEGORIES: { id: CategoryId; label: string; hint: string }[] = [
  { id: 'disputed', label: 'Désaccords', hint: 'Les joueurs ne sont pas d’accord (2 contre 1).' },
  { id: 'inconclusive', label: 'Indécis', hint: 'Cinq avis rendus sans trois avis décisifs.' },
  { id: 'incorrect', label: 'Jugés incorrects', hint: 'Trois avis « Incorrect ».' },
  { id: 'no_review', label: 'Sans avis', hint: 'Pas d’écoute communautaire (non autorisée, ou autorisation retirée).' },
  { id: 'correct', label: 'Jugés corrects', hint: 'Trois avis « Correct » : à confirmer par ton écoute.' },
]

export function categoryOf(result: CommunityResult): CategoryId | null {
  switch (result) {
    case 'disputed':
      return 'disputed'
    case 'inconclusive':
      return 'inconclusive'
    case 'incorrect':
      return 'incorrect'
    case 'not_applicable':
    case 'consent_withdrawn':
      return 'no_review'
    case 'correct':
      return 'correct'
    case 'pending':
      return null
  }
}

export const DECISIONS: Record<OfficialDecision, { label: string; action: string; tone: ChipTone }> = {
  accepted: { label: 'Accepté', action: 'Accepter', tone: 'success' },
  rejected: { label: 'Rejeté', action: 'Rejeter', tone: 'error' },
  rerecord_requested: { label: 'Nouvel enregistrement demandé', action: 'Redemander', tone: 'warning' },
  variant_reported: { label: 'Variante signalée', action: 'Variante', tone: 'neutral' },
}
