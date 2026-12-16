import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listCompanionStages, listMyProgress, type CompanionStage, type LanguageProgress } from '../../services/progress'

/**
 * Données de l'accueil, toutes lues sur le serveur (RLS : uniquement les
 * siennes). Aucune valeur n'est inventée : sans langue active, `active` est null.
 */
export interface ActiveLanguage {
  progress: LanguageProgress
  /** Stade actuel de Kémo pour cette langue (libellé serveur). */
  stage: CompanionStage | null
  /** Stade suivant ; null au dernier stade. */
  nextStage: CompanionStage | null
  /** Tous les stades, dans l'ordre (libellés et seuils du serveur). */
  stages: CompanionStage[]
}

export type HomeState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; active: ActiveLanguage | null }

export function useHomeData(): { state: HomeState; reload: () => void } {
  const [state, setState] = useState<HomeState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([getMyProfile(), listMyProgress(), listCompanionStages()])
      .then(([profile, progressList, stages]) => {
        if (cancelled) return
        const progress = progressList.find((p) => p.languageCode === profile.activeLanguageCode) ?? null
        const active: ActiveLanguage | null = progress
          ? {
              progress,
              stage: stages.find((s) => s.stage === progress.companionStage) ?? null,
              nextStage:
                progress.nextStageXp === null ? null : (stages.find((s) => s.minXp === progress.nextStageXp) ?? null),
              stages,
            }
          : null
        setState({ status: 'ready', active })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return { state, reload }
}
