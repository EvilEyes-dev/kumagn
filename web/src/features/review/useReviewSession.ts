import { useCallback, useEffect, useRef, useState } from 'react'
import { attestAdult, getMyProfile } from '../../services/auth'
import { ServiceError, toServiceError } from '../../services/errors'
import { listMyProgress } from '../../services/progress'
import {
  downloadAssignmentAudio,
  requestReview,
  submitReview,
  type ReviewAssignment,
  type ReviewVerdict,
} from '../../services/reviews'

/**
 * Validation communautaire : le serveur choisit l'enregistrement (jamais le
 * sien, jamais deux fois le même) et ne transmet aucune information sur son
 * auteur. L'audio est téléchargé de façon authentifiée.
 */
export interface ReviewItem {
  /** Contient l'image et le sens du concept, fournis par le serveur. */
  assignment: ReviewAssignment
  audio: Blob
  /** Langue du vocal (ex. « Pular »), pour la question posée. */
  languageName: string
}

export type ReviewState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'no_language' }
  | { status: 'not_adult' }
  | { status: 'empty' }
  | { status: 'ready'; item: ReviewItem; xpBefore: number }
  | { status: 'submitting'; item: ReviewItem; xpBefore: number }
  | { status: 'done'; verdict: ReviewVerdict; xpGained: number }
  | { status: 'unavailable' }

interface Loaded {
  next: ReviewState
  language: string | null
}

/** Profil, puis UNE demande d'attribution, puis l'audio et l'XP de départ. */
async function loadItem(): Promise<Loaded> {
  const profile = await getMyProfile()
  const code = profile.activeLanguageCode
  if (code === null) return { next: { status: 'no_language' }, language: null }
  if (!profile.isAdultAttested) return { next: { status: 'not_adult' }, language: code }
  const assignment = await requestReview(code)
  if (!assignment) return { next: { status: 'empty' }, language: code }
  const [audio, progress] = await Promise.all([downloadAssignmentAudio(assignment.storagePath), listMyProgress()])
  const mine = progress.find((p) => p.languageCode === code)
  return {
    next: {
      status: 'ready',
      item: { assignment, audio, languageName: mine?.languageName ?? code },
      xpBefore: mine?.xp ?? 0,
    },
    language: code,
  }
}

export function useReviewSession() {
  const [state, setState] = useState<ReviewState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [language, setLanguage] = useState<string | null>(null)

  // request_review CRÉE une attribution : un seul appel par chargement. Le
  // double montage de React (StrictMode) ou un remontage relanceraient sinon
  // un second appel concurrent qui, la contribution étant verrouillée, ne
  // trouverait rien ; l'attribution du premier appel serait perdue (et un
  // évaluateur ne reçoit jamais deux fois le même enregistrement).
  const inflight = useRef<{ attempt: number; promise: Promise<Loaded> } | null>(null)

  useEffect(() => {
    let cancelled = false
    if (inflight.current?.attempt !== attempt) {
      inflight.current = { attempt, promise: loadItem() }
    }
    inflight.current.promise.then(
      ({ next, language: code }) => {
        if (cancelled) return
        setLanguage(code)
        setState(next)
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  const next = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  const answer = useCallback(
    async (verdict: ReviewVerdict) => {
      if (state.status !== 'ready' || language === null) return
      const { item, xpBefore } = state
      setState({ status: 'submitting', item, xpBefore })
      try {
        const outcome = await submitReview(item.assignment.assignmentId, verdict)
        if (outcome === 'no_longer_available') {
          setState({ status: 'unavailable' })
          return
        }
        const xpAfter = (await listMyProgress()).find((p) => p.languageCode === language)?.xp ?? xpBefore
        setState({ status: 'done', verdict, xpGained: Math.max(0, xpAfter - xpBefore) })
      } catch (error) {
        // 22023 : attribution expirée ou contribution qui n'attend plus d'avis
        // (retrait de l'auteur, phase communautaire terminée).
        const e = toServiceError(error)
        if (e instanceof ServiceError && e.kind === 'invalid') setState({ status: 'unavailable' })
        else setState({ status: 'error', error: e })
      }
    },
    [state, language],
  )

  /** Attestation de majorité (déclarative), puis nouvel essai. */
  const confirmAdult = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      await attestAdult()
      setAttempt((n) => n + 1)
    } catch (error) {
      setState({ status: 'error', error })
    }
  }, [])

  return { state, next, answer, confirmAdult }
}
