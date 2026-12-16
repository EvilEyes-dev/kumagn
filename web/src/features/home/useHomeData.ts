import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listCategories, listChallenges } from '../../services/challenges'
import { listMyContributions } from '../../services/contributions'
import { buildJourney, type JourneyStep } from '../journey/journey'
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
  /** Parcours des catégories (ordre, statut, images) et images déjà envoyées. */
  journey: JourneyStep[]
  recorded: ReadonlySet<string>
}

export type HomeState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; active: ActiveLanguage | null; pseudonym: string | null }

export function useHomeData(): { state: HomeState; reload: () => void } {
  const [state, setState] = useState<HomeState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [profile, progressList, stages] = await Promise.all([getMyProfile(), listMyProgress(), listCompanionStages()])
      const progress = progressList.find((p) => p.languageCode === profile.activeLanguageCode) ?? null
      if (!progress) return { progress, stages, journey: [], recorded: new Set<string>(), pseudonym: profile.pseudonym }
      const [challenges, contributions, categories] = await Promise.all([
        listChallenges(progress.languageCode),
        listMyContributions(),
        listCategories(),
      ])
      const recorded = new Set(contributions.filter((c) => c.status !== 'withdrawn').map((c) => c.challengeId))
      const journey = buildJourney(categories, challenges.filter((c) => c.categoryKey !== null), recorded)
      return { progress, stages, journey, recorded, pseudonym: profile.pseudonym }
    })()
      .then(({ progress, stages, journey, recorded, pseudonym }) => {
        if (cancelled) return
        const active: ActiveLanguage | null = progress
          ? {
              progress,
              stage: stages.find((s) => s.stage === progress.companionStage) ?? null,
              nextStage:
                progress.nextStageXp === null ? null : (stages.find((s) => s.minXp === progress.nextStageXp) ?? null),
              stages,
              journey,
              recorded,
            }
          : null
        setState({ status: 'ready', active, pseudonym })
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
