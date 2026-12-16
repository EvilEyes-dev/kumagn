import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listCategories, listChallenges } from '../../services/challenges'
import { listMyContributions } from '../../services/contributions'
import { buildJourney, currentStep } from '../journey/journey'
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
  /** Catégorie en cours du parcours ; null si tout est terminé. */
  step: { name: string; recorded: number; total: number } | null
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
    ;(async () => {
      const [profile, progressList, stages] = await Promise.all([getMyProfile(), listMyProgress(), listCompanionStages()])
      const progress = progressList.find((p) => p.languageCode === profile.activeLanguageCode) ?? null
      if (!progress) return { progress, stages, step: null }
      const [challenges, contributions, categories] = await Promise.all([
        listChallenges(progress.languageCode),
        listMyContributions(),
        listCategories(),
      ])
      const recorded = new Set(contributions.filter((c) => c.status !== 'withdrawn').map((c) => c.challengeId))
      const current = currentStep(buildJourney(categories, challenges, recorded))
      const step = current ? { name: current.category.name, recorded: current.recorded, total: current.challenges.length } : null
      return { progress, stages, step }
    })()
      .then(({ progress, stages, step }) => {
        if (cancelled) return
        const active: ActiveLanguage | null = progress
          ? {
              progress,
              stage: stages.find((s) => s.stage === progress.companionStage) ?? null,
              nextStage:
                progress.nextStageXp === null ? null : (stages.find((s) => s.minXp === progress.nextStageXp) ?? null),
              stages,
              step,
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
