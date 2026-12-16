import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listCategories, listChallenges, type Challenge } from '../../services/challenges'
import { buildJourney, type JourneyStep } from '../journey/journey'
import { getMyConsentStates } from '../../services/consents'
import { listMyContributions, type MyContribution } from '../../services/contributions'
import { isUnshared } from '../contributions/statusLabel'

/**
 * Collection : les défis actifs de la langue (des images) et, pour chacun, l'état
 * de MES contributions. Aucune notion de « maîtrise » n'existe côté serveur :
 * un mot est « enregistré » dès qu'une contribution non retirée existe.
 */
export type WordState = 'validated' | 'pending' | 'unshared' | 'retry' | 'undiscovered'

export interface CollectionWord {
  challenge: Challenge
  state: WordState
}

export type CollectionState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'no_language' }
  | { status: 'ready'; words: CollectionWord[]; journey: JourneyStep[] }

/** Ordre de priorité quand un mot a plusieurs contributions. */
const RANK: Record<WordState, number> = { validated: 4, pending: 3, unshared: 2, retry: 1, undiscovered: 0 }

function toWordState(c: MyContribution, linguisticReviewGranted: boolean): WordState | null {
  if (isUnshared(c, linguisticReviewGranted)) return 'unshared'
  switch (c.status) {
    case 'accepted':
      return 'validated'
    case 'awaiting_review':
    case 'awaiting_decision':
      return 'pending'
    case 'rejected':
    case 'rerecord_requested':
    case 'variant_reported':
      return 'retry'
    case 'withdrawn':
      return null
  }
}

export function useCollection() {
  const [state, setState] = useState<CollectionState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async (): Promise<CollectionState> => {
      const profile = await getMyProfile()
      const code = profile.activeLanguageCode
      if (code === null) return { status: 'no_language' }
      const [challenges, contributions, consents, categories] = await Promise.all([
        listChallenges(code),
        listMyContributions(),
        getMyConsentStates(),
        listCategories(),
      ])
      const linguistic = consents.some((c) => c.scope === 'linguistic_review' && c.granted)
      const best = new Map<string, WordState>()
      for (const c of contributions) {
        const s = toWordState(c, linguistic)
        if (s === null) continue
        const prev = best.get(c.challengeId)
        if (!prev || RANK[s] > RANK[prev]) best.set(c.challengeId, s)
      }
      const recorded = new Set(contributions.filter((c) => c.status !== 'withdrawn').map((c) => c.challengeId))
      return {
        status: 'ready',
        words: challenges.map((challenge) => ({ challenge, state: best.get(challenge.id) ?? 'undiscovered' })),
        journey: buildJourney(categories, challenges, recorded),
      }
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
