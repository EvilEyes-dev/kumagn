import { useCallback, useEffect, useState } from 'react'
import type { OfficialDecision } from '../../services/contributions'
import { toServiceError } from '../../services/errors'
import { decide, listDecisions, listLinguistQueue, type DecisionRecord, type QueueEntry } from '../../services/linguist'
import { listTargetLanguages, type TargetLanguage } from '../../services/progress'
import { categoryOf, type CategoryId } from './categories'

/**
 * File et historique de l'Espace linguiste. Le serveur filtre déjà : rôle,
 * consentement linguistique de l'auteur, conflit d'intérêts, démo / réel.
 */
export interface QueueItemData extends QueueEntry {
  category: CategoryId
}

export interface HistoryItemData extends QueueEntry {
  decision: DecisionRecord | null
}

export interface LinguistData {
  languages: TargetLanguage[]
  languageCode: string
  queue: QueueItemData[]
  /** Contributions encore en avis communautaire : comptées, non proposées. */
  pendingCount: number
  history: HistoryItemData[]
}

export type LinguistState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'no_language' }
  | { status: 'ready'; data: LinguistData }

/** Résultat d'une décision, contribution par contribution. */
export interface DecisionOutcome {
  contributionId: string
  ok: boolean
  message?: string
}

const DECIDED = new Set(['accepted', 'rejected', 'rerecord_requested', 'variant_reported'])

async function load(preferred: string | null): Promise<LinguistState> {
  const languages = (await listTargetLanguages()).filter((l) => l.canStart)
  const language = languages.find((l) => l.code === preferred) ?? languages[0]
  if (!language) return { status: 'no_language' }
  const code = language.code
  // Le serveur fournit le concept (sens et image) de chaque contribution.
  const [open, all] = await Promise.all([listLinguistQueue(code, false), listLinguistQueue(code, true)])

  const queue: QueueItemData[] = []
  let pendingCount = 0
  for (const entry of open) {
    const category = categoryOf(entry.communityResult)
    if (category === null) pendingCount += 1
    else queue.push({ ...entry, category })
  }

  const decided = all.filter((e) => DECIDED.has(e.status))
  const decisions = await listDecisions(decided.map((e) => e.contributionId))
  // listDecisions est trié du plus récent au plus ancien : la première décision fait foi.
  const latest = new Map<string, DecisionRecord>()
  for (const d of decisions) if (!latest.has(d.contributionId)) latest.set(d.contributionId, d)
  const history = decided
    .map((e) => ({ ...e, decision: latest.get(e.contributionId) ?? null }))
    .sort((a, b) => (b.decision?.decidedAt ?? '').localeCompare(a.decision?.decidedAt ?? ''))

  return { status: 'ready', data: { languages, languageCode: code, queue, pendingCount, history } }
}

export function useLinguistQueue() {
  const [state, setState] = useState<LinguistState>({ status: 'loading' })
  const [language, setLanguage] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    load(language).then(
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
  }, [language, attempt])

  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  /**
   * Décide une ou plusieurs contributions, UNE PAR UNE via decide_contribution.
   * Chaque résultat est rendu séparément ; aucune réussite globale n'est supposée.
   */
  const decideMany = useCallback(
    async (ids: string[], decision: OfficialDecision, justification?: string): Promise<DecisionOutcome[]> => {
      const outcomes: DecisionOutcome[] = []
      for (const id of ids) {
        try {
          await decide(id, decision, justification)
          outcomes.push({ contributionId: id, ok: true })
        } catch (error) {
          outcomes.push({ contributionId: id, ok: false, message: toServiceError(error).message })
        }
      }
      setAttempt((n) => n + 1) // relit la file : l'état serveur fait foi
      return outcomes
    },
    [],
  )

  return { state, setLanguage, reload, decideMany }
}
