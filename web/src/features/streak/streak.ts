/**
 * Série de jours et objectif du jour, à partir des dates de mes gains d'XP
 * (réponse vocale, avis, quiz). Jours comptés dans le fuseau du navigateur.
 */

/** Nombre d'actions récompensées visé chaque jour. */
export const DAILY_GOAL = 3

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export interface Streak {
  /** Jours consécutifs avec au moins une action, jusqu'à aujourd'hui (ou hier). */
  days: number
  /** Actions récompensées aujourd'hui. */
  today: number
  /** Vrai si la série est encore à prolonger aujourd'hui. */
  atRisk: boolean
}

export function computeStreak(isoDates: string[], now: Date = new Date()): Streak {
  const counts = new Map<string, number>()
  for (const iso of isoDates) {
    const key = dayKey(new Date(iso))
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const today = counts.get(dayKey(now)) ?? 0
  const cursor = new Date(now)
  if (today === 0) cursor.setDate(cursor.getDate() - 1) // la série d'hier compte encore
  let days = 0
  while (counts.has(dayKey(cursor))) {
    days += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return { days, today, atRisk: days > 0 && today === 0 }
}
