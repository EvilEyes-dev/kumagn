import { currentStep, type JourneyStep } from '../journey/journey'
import type { DailyQuest, Streak } from '../streak/streak'
import type { ActiveLanguage } from './useHomeData'

/** Ce que dit Kémo : un message selon la situation du joueur, puis des conseils (au toucher). */
export function kemoMessages(active: ActiveLanguage, daily: { streak: Streak; quests: DailyQuest[] } | null): string[] {
  const messages: string[] = []
  const step = currentStep(active.journey)
  const toUnlock = step ? step.required - step.recorded : 0
  const { progress, nextStage } = active

  if (daily && daily.streak.atRisk) {
    messages.push(`Ta série de ${daily.streak.days} jour${daily.streak.days > 1 ? 's' : ''} t'attend : joue aujourd'hui pour la garder !`)
  }
  if (daily && daily.quests.every((q) => q.done >= q.target)) {
    messages.push('Tous tes objectifs du jour sont remplis. Tu es incroyable !')
  }
  if (step && toUnlock > 0 && toUnlock <= 2) {
    messages.push(`Plus que ${toUnlock} image${toUnlock > 1 ? 's' : ''} et tu débloques la catégorie suivante !`)
  }
  if (nextStage && progress.nextStageXp !== null && progress.nextStageXp - progress.xp <= 30) {
    messages.push(`Encore ${progress.nextStageXp - progress.xp} XP et je deviens « ${nextStage.label} » !`)
  }
  if (progress.xp === 0) messages.push('Salut ! Montre-moi une image et dis-moi son nom dans ta langue.')
  messages.push(
    'Chaque voix fait grandir notre langue.',
    'Deviens Gardien des voix : écouter les autres joueurs te rapporte de l’XP.',
    'Prends ton temps : tu peux te réécouter avant d’envoyer.',
  )
  return messages
}

/** La catégorie suivante dans le parcours (non vide), ouverte ou non. */
export function nextStep(journey: JourneyStep[], current: JourneyStep): JourneyStep | null {
  const index = journey.indexOf(current)
  return journey.slice(index + 1).find((s) => s.status !== 'soon') ?? null
}
