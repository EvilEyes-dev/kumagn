import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listChallenges, type Challenge } from '../../services/challenges'
import { getMyConsentStates, type ConsentState } from '../../services/consents'
import { listMyContributions } from '../../services/contributions'
import { listCompanionStages, listMyProgress, type CompanionStage, type LanguageProgress } from '../../services/progress'

/** Nombre d'images par session de jeu (maquette : « 2 / 3 »). */
export const SESSION_SIZE = 3

export interface ChallengeData {
  progress: LanguageProgress
  isAdult: boolean
  consents: ConsentState[]
  /** Images de la session : d'abord celles que je n'ai pas encore enregistrées. */
  session: Challenge[]
  /** Stades de Kémo (seuils serveur), pour fêter un changement de stade. */
  stages: CompanionStage[]
}

export type ChallengeDataState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'no_language' }
  | { status: 'ready'; data: ChallengeData }

function shuffle<T>(items: T[]): T[] {
  const pool = [...items]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const a = pool[i]
    const b = pool[j]
    if (a && b) {
      pool[i] = b
      pool[j] = a
    }
  }
  return pool
}

/** Les images jamais enregistrées d'abord (la collection avance), puis les autres. */
function pickSession(challenges: Challenge[], recorded: Set<string>): Challenge[] {
  const fresh = challenges.filter((c) => !recorded.has(c.id))
  const known = challenges.filter((c) => recorded.has(c.id))
  return [...shuffle(fresh), ...shuffle(known)].slice(0, SESSION_SIZE)
}

export function hasConsent(consents: ConsentState[], scope: ConsentState['scope']): boolean {
  return consents.some((c) => c.scope === scope && c.granted)
}

export function useChallengeData() {
  const [state, setState] = useState<ChallengeDataState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const profile = await getMyProfile()
      const code = profile.activeLanguageCode
      if (code === null) return { status: 'no_language' } as const
      const [progressList, consents, challenges, contributions, stages] = await Promise.all([
        listMyProgress(),
        getMyConsentStates(),
        listChallenges(code),
        listMyContributions(),
        listCompanionStages(),
      ])
      const recorded = new Set(contributions.filter((c) => c.status !== 'withdrawn').map((c) => c.challengeId))
      const progress = progressList.find((p) => p.languageCode === code)
      if (!progress) return { status: 'no_language' } as const
      return {
        status: 'ready',
        data: {
          progress,
          isAdult: profile.isAdultAttested,
          consents,
          session: pickSession(challenges, recorded),
          stages,
        },
      } as const
    })().then(
      (next) => {
        if (!cancelled) setState(next)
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

  return { state, reload }
}
