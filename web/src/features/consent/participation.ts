import { attestAdult, getMyProfile } from '../../services/auth'
import { getMyConsentStates, setConsent, type ConsentScope, type ConsentState } from '../../services/consents'

/**
 * Participation à KUMAGN (choix produit validé) : jouer, c'est faire vérifier sa
 * voix. Avant tout écran de joueur, il faut donc :
 *   - avoir attesté sa majorité (des adultes inconnus écoutent les voix) ;
 *   - avoir accordé la collecte, l'écoute communautaire et la validation
 *     linguistique, par une action explicite (jamais pré-cochée).
 * Les trois autorisations restent enregistrées séparément et peuvent être
 * retirées dans le Profil : le jeu s'arrête alors jusqu'à un nouvel accord.
 * Évaluation IA, entraînement et publication ne sont jamais demandés.
 */
export const PARTICIPATION_SCOPES = ['collection', 'community_review', 'linguistic_review'] as const satisfies readonly ConsentScope[]

export interface ParticipationStatus {
  isAdult: boolean
  consents: ConsentState[]
  complete: boolean
}

// Une participation complète ne change que par une action du joueur dans le Profil,
// qui appelle invalidateParticipation() : inutile de la relire à chaque écran.
let confirmedFor: string | null = null

export function invalidateParticipation(): void {
  confirmedFor = null
}

export async function loadParticipation(userId: string): Promise<ParticipationStatus | 'complete'> {
  if (confirmedFor === userId) return 'complete'
  const [profile, consents] = await Promise.all([getMyProfile(), getMyConsentStates()])
  const complete =
    profile.isAdultAttested && PARTICIPATION_SCOPES.every((scope) => consents.some((c) => c.scope === scope && c.granted))
  if (complete) confirmedFor = userId
  return { isAdult: profile.isAdultAttested, consents, complete }
}

/** Accepte la participation : attestation de majorité puis les trois autorisations manquantes. */
export async function acceptParticipation(status: ParticipationStatus, userId: string): Promise<void> {
  if (!status.isAdult) await attestAdult()
  for (const scope of PARTICIPATION_SCOPES) {
    const state = status.consents.find((c) => c.scope === scope)
    if (!state) throw new Error(`Texte de consentement introuvable : ${scope}`)
    if (!state.granted) await setConsent(state.text.id, true)
  }
  confirmedFor = userId
}
