import { getMyConsentStates, setConsent } from '../../services/consents'
import { SHARE_FOR_REVIEW } from './consentCopy'

/**
 * Accorde, à la demande explicite du joueur, les deux finalités de vérification
 * (écoute communautaire et validation linguistique), enregistrées séparément
 * sur la version actuelle de leur texte. Ne touche à aucune autre finalité.
 */
export async function shareForReview(): Promise<void> {
  const states = await getMyConsentStates()
  for (const scope of SHARE_FOR_REVIEW.scopes) {
    const state = states.find((s) => s.scope === scope)
    if (!state) throw new Error(`Texte de consentement introuvable : ${scope}`)
    if (!state.granted) await setConsent(state.text.id, true)
  }
}
