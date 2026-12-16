import type { Category, Challenge } from '../../services/challenges'

/**
 * Parcours de la Collection : les catégories d'images, dans l'ordre. Règle de
 * jeu (pas de sécurité) : une catégorie s'ouvre quand toutes les images de la
 * précédente ont été envoyées. Une catégorie sans image (« Bientôt ») ne
 * bloque pas la suite.
 */
export type StepStatus = 'done' | 'open' | 'locked' | 'soon'

export interface JourneyStep {
  category: Category
  challenges: Challenge[]
  recorded: number
  status: StepStatus
  /** Pour une catégorie verrouillée : celle qu'il faut terminer d'abord. */
  lockedBy: Category | null
}

export function buildJourney(categories: Category[], challenges: Challenge[], recorded: ReadonlySet<string>): JourneyStep[] {
  let blocker: Category | null = null // première catégorie non terminée rencontrée
  return [...categories]
    .sort((a, b) => a.position - b.position)
    .map((category) => {
      const own = challenges.filter((c) => c.categoryKey === category.key)
      const done = own.filter((c) => recorded.has(c.id)).length
      if (own.length === 0) return { category, challenges: own, recorded: 0, status: 'soon', lockedBy: null }
      const lockedBy: Category | null = blocker
      const status: StepStatus = lockedBy !== null ? 'locked' : done === own.length ? 'done' : 'open'
      if (blocker === null && done < own.length) blocker = category
      return { category, challenges: own, recorded: done, status, lockedBy }
    })
}

/** Catégorie à jouer par défaut : la première ouverte et non terminée (sinon aucune). */
export function currentStep(journey: JourneyStep[]): JourneyStep | null {
  return journey.find((s) => s.status === 'open') ?? null
}

/** Une catégorie peut être jouée si elle est ouverte ou terminée (on peut rejouer). */
export function isPlayable(step: JourneyStep): boolean {
  return step.status === 'open' || step.status === 'done'
}
