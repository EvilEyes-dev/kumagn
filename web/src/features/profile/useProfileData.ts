import { useCallback, useEffect, useState } from 'react'
import { getMyProfile, setPseudonym, type MyProfile } from '../../services/auth'
import { getMyConsentStates, setConsent, type ConsentScope, type ConsentState } from '../../services/consents'
import { invalidateParticipation } from '../consent/participation'
import { shareForReview } from '../consent/shareForReview'
import { listMyContributions, withdrawContribution, type MyContribution } from '../../services/contributions'
import {
  listCompanionStages,
  listMyProgress,
  listTargetLanguages,
  type CompanionStage,
  type LanguageProgress,
} from '../../services/progress'
import { countMyReviews } from '../../services/reviews'

/** Données du profil : uniquement celles de l'utilisateur (RLS). */
export interface ProfileData {
  profile: MyProfile
  progress: LanguageProgress | null
  stage: CompanionStage | null
  consents: ConsentState[]
  contributions: MyContribution[]
  reviewsCount: number
  /** Nom des langues par code (ex. sus -> Soussou). */
  languageNames: Record<string, string>
}

export type ProfileState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: ProfileData }

async function load(): Promise<ProfileData> {
  const [profile, progressList, stages, consents, contributions, reviewsCount, languages] = await Promise.all([
    getMyProfile(),
    listMyProgress(),
    listCompanionStages(),
    getMyConsentStates(),
    listMyContributions(),
    countMyReviews(),
    listTargetLanguages(),
  ])
  const progress = progressList.find((p) => p.languageCode === profile.activeLanguageCode) ?? null
  const stage = progress ? (stages.find((s) => s.stage === progress.companionStage) ?? null) : null
  const languageNames = Object.fromEntries(languages.map((l) => [l.code, l.name]))
  return { profile, progress, stage, consents, contributions, reviewsCount, languageNames }
}

export function useProfileData() {
  const [state, setState] = useState<ProfileState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  /** Action en cours : une finalité (« consent:… ») ou une contribution (« withdraw:… »). */
  const [pending, setPending] = useState<string | null>(null)
  const [actionError, setActionError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  // Après une action, tout est relu : un retrait d'autorisation peut changer
  // l'état des contributions (ex. fin de la phase communautaire).
  const run = useCallback(async (key: string, action: () => Promise<void>) => {
    setPending(key)
    setActionError(null)
    try {
      await action()
      invalidateParticipation() // une autorisation a pu changer : relue au prochain écran de jeu
      const data = await load()
      setState({ status: 'ready', data })
    } catch (error) {
      setActionError(error)
    } finally {
      setPending(null)
    }
  }, [])

  const changeConsent = useCallback(
    (scope: ConsentScope, granted: boolean) => {
      if (state.status !== 'ready') return
      const text = state.data.consents.find((c) => c.scope === scope)?.text
      if (!text) return
      void run(`consent:${scope}`, () => setConsent(text.id, granted))
    },
    [state, run],
  )

  /** Nouveau pseudonyme ; l'erreur (déjà pris, invalide) remonte à l'appelant. */
  const changePseudonym = useCallback(async (value: string) => {
    await setPseudonym(value)
    setState({ status: 'ready', data: await load() })
  }, [])

  const share = useCallback(() => void run('share', shareForReview), [run])

  const withdraw = useCallback(
    (contributionId: string) => void run(`withdraw:${contributionId}`, () => withdrawContribution(contributionId)),
    [run],
  )

  return { state, reload, pending, actionError, changeConsent, changePseudonym, share, withdraw }
}
