/**
 * Série de jours et objectif du jour, à partir des dates de mes gains d'XP
 * (réponse vocale, avis, quiz). Jours comptés dans le fuseau du navigateur.
 */

import type { ActivityEvent } from '../../services/progress'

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

/** Un objectif du jour : sa progression est calculée depuis mes gains d'XP d'aujourd'hui. */
export interface DailyQuest {
  key: 'name' | 'review' | 'xp'
  label: string
  icon: 'mic' | 'hearing' | 'star'
  done: number
  target: number
}

/**
 * Trois objectifs par jour, remis à zéro à minuit (fuseau du navigateur). Ils ne
 * donnent pas d'XP en plus : ils orientent le joueur (jouer, vérifier, persévérer).
 */
export function computeQuests(events: ActivityEvent[], now: Date = new Date()): DailyQuest[] {
  const today = events.filter((e) => dayKey(new Date(e.createdAt)) === dayKey(now))
  const count = (source: ActivityEvent['source']) => today.filter((e) => e.source === source).length
  const xp = today.reduce((sum, e) => sum + e.amount, 0)
  return [
    { key: 'name', label: 'Nomme 3 images', icon: 'mic', done: Math.min(count('contribution'), 3), target: 3 },
    { key: 'review', label: 'Écoute 2 voix en gardien', icon: 'hearing', done: Math.min(count('review'), 2), target: 2 },
    { key: 'xp', label: 'Gagne 50 XP', icon: 'star', done: Math.min(xp, 50), target: 50 },
  ]
}
