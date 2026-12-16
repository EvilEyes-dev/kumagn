import { useCallback, useState } from 'react'
import { useRecorder } from '../../hooks/useRecorder'
import { precheckBlob, type PrecheckResult } from '../../services/audioPrecheck'
import { submitRecording } from '../../services/contributions'
import { listMyProgress } from '../../services/progress'

/**
 * Une prise de voix pour un mot : capture -> pré-contrôle technique (indicatif)
 * -> réécoute -> envoi, seulement si la personne le décide.
 */
export type TakeState =
  | { step: 'idle' }
  | { step: 'checking' }
  | { step: 'review'; blob: Blob; precheck: PrecheckResult }
  | { step: 'sending'; blob: Blob; precheck: PrecheckResult }
  | { step: 'sent'; blob: Blob; xpAfter: number }
  | { step: 'failed'; message: string }

export function useTake(challengeId: string, languageCode: string) {
  const [take, setTake] = useState<TakeState>({ step: 'idle' })
  const [sendError, setSendError] = useState<unknown>(null)

  const onRecorded = useCallback((blob: Blob) => {
    setTake({ step: 'checking' })
    precheckBlob(blob).then(
      (precheck) => setTake({ step: 'review', blob, precheck }),
      () => setTake({ step: 'failed', message: "L'enregistrement n'a pas pu être lu. Réessaie." }),
    )
  }, [])

  const recorder = useRecorder(onRecorded)

  const restart = useCallback(() => {
    recorder.reset()
    setSendError(null)
    setTake({ step: 'idle' })
  }, [recorder])

  const send = useCallback(async () => {
    if (take.step !== 'review') return
    const { blob, precheck } = take
    setSendError(null)
    setTake({ step: 'sending', blob, precheck })
    try {
      await submitRecording(challengeId, blob, precheck)
      // XP relue sur le serveur : aucun montant n'est calculé côté client.
      const progress = (await listMyProgress()).find((p) => p.languageCode === languageCode)
      setTake({ step: 'sent', blob, xpAfter: progress?.xp ?? 0 })
    } catch (error) {
      setSendError(error)
      setTake({ step: 'review', blob, precheck })
    }
  }, [take, challengeId, languageCode])

  return { take, recorder, restart, send, sendError }
}
