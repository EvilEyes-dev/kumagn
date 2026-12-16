import { useEffect, useState } from 'react'
import { listMyActivity } from '../../services/progress'
import { computeQuests, computeStreak, type DailyQuest, type Streak } from './streak'

export interface Daily {
  streak: Streak
  quests: DailyQuest[]
}

/** Série de jours et objectifs du jour ; null tant que non chargés (ou en cas d'erreur). */
export function useDaily(reloadKey: unknown = 0): Daily | null {
  const [daily, setDaily] = useState<Daily | null>(null)
  useEffect(() => {
    let cancelled = false
    listMyActivity().then(
      (events) => {
        if (!cancelled) setDaily({ streak: computeStreak(events.map((e) => e.createdAt)), quests: computeQuests(events) })
      },
      () => {
        // Indicateurs secondaires : en cas d'erreur, ils ne sont simplement pas affichés.
      },
    )
    return () => {
      cancelled = true
    }
  }, [reloadKey])
  return daily
}

/** Série de jours seule. */
export function useStreak(reloadKey: unknown = 0): Streak | null {
  return useDaily(reloadKey)?.streak ?? null
}
