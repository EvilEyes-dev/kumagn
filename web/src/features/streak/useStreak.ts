import { useEffect, useState } from 'react'
import { listMyActivityDates } from '../../services/progress'
import { computeStreak, type Streak } from './streak'

/** Série de jours et objectif du jour ; null tant que non chargés (ou en cas d'erreur). */
export function useStreak(reloadKey: unknown = 0): Streak | null {
  const [streak, setStreak] = useState<Streak | null>(null)
  useEffect(() => {
    let cancelled = false
    listMyActivityDates().then(
      (dates) => {
        if (!cancelled) setStreak(computeStreak(dates))
      },
      () => {
        // Indicateur secondaire : en cas d'erreur, il n'est simplement pas affiché.
      },
    )
    return () => {
      cancelled = true
    }
  }, [reloadKey])
  return streak
}
