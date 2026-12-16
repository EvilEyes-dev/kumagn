import type { Category, Challenge } from '../../services/challenges'

/**
 * Parcours de la Collection : les catégories d'images, dans l'ordre. Règle de
 * jeu (pas de sécurité) : une catégorie s'ouvre quand la précédente compte
 * assez d'images envoyées (UNLOCK_RATIO : 5 sur 6), pour qu'un mot inconnu ne
 * bloque jamais le joueur. Une catégorie sans image (« Bientôt ») ne bloque
 * pas la suite.
 */
export const UNLOCK_RATIO = 0.8

/** Images à envoyer dans une catégorie pour ouvrir la suivante (5 sur 6, au moins 1). */
export function requiredToUnlock(total: number): number {
  return Math.max(1, Math.ceil(total * UNLOCK_RATIO))
}

export type StepStatus = 'done' | 'open' | 'locked' | 'soon'

export interface JourneyStep {
  category: Category
  challenges: Challenge[]
  recorded: number
  /** Images à envoyer pour ouvrir la catégorie suivante. */
  required: number
  status: StepStatus
  /** Pour une catégorie verrouillée : celle qu'il faut avancer d'abord. */
  lockedBy: Category | null
}

export function buildJourney(categories: Category[], challenges: Challenge[], recorded: ReadonlySet<string>): JourneyStep[] {
  let blocker: Category | null = null // première catégorie qui n'a pas encore assez d'images envoyées
  return [...categories]
    .sort((a, b) => a.position - b.position)
    .map((category) => {
      const own = challenges.filter((c) => c.categoryKey === category.key)
      const done = own.filter((c) => recorded.has(c.id)).length
      const required = requiredToUnlock(own.length)
      if (own.length === 0) return { category, challenges: own, recorded: 0, required, status: 'soon', lockedBy: null }
      const lockedBy: Category | null = blocker
      const status: StepStatus = lockedBy !== null ? 'locked' : done === own.length ? 'done' : 'open'
      if (blocker === null && done < required) blocker = category
      return { category, challenges: own, recorded: done, required, status, lockedBy }
    })
}

/**
 * Catégorie à jouer par défaut : la première qui n'a pas encore débloqué la
 * suite ; sinon la première encore incomplète ; sinon aucune (tout est fait).
 */
export function currentStep(journey: JourneyStep[]): JourneyStep | null {
  const open = journey.filter((s) => s.status === 'open')
  return open.find((s) => s.recorded < s.required) ?? open[0] ?? null
}

/** Une catégorie peut être jouée si elle est ouverte ou terminée (on peut rejouer). */
export function isPlayable(step: JourneyStep): boolean {
  return step.status === 'open' || step.status === 'done'
}
