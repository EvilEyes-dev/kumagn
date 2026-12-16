import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'recording'; startedAt: number }
  | { kind: 'done'; blob: Blob; url: string }
  | { kind: 'error'; message: string }

const MAX_MS = 4000 // les expressions durent moins de 2 s : 4 s laissent de la marge

function pickMimeType(): string | undefined {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
  return candidates.find((t) => MediaRecorder.isTypeSupported(t))
}

/**
 * Enregistrement micro via MediaRecorder (prise limitée à 4 s). Le hook ne
 * fait que capturer : il n'envoie rien. L'appelant décide quoi faire du Blob
 * (réécoute, pré-contrôle, envoi après consentement).
 *
 * Repris de l'ancien laboratoire de reconnaissance, conservé pour le défi de
 * prononciation de KUMAGN.
 */
export function useRecorder(onComplete: (blob: Blob) => void) {
  const [state, setState] = useState<RecorderState>({ kind: 'idle' })
  const recorderRef = useRef<MediaRecorder | null>(null)
  const onCompleteRef = useRef(onComplete)
  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])
  const timerRef = useRef<number | null>(null)
  const urlRef = useRef<string | null>(null)

  const releaseUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
  }

  const stop = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = null
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }, [])

  const start = useCallback(async () => {
    releaseUrl()
    if (!navigator.mediaDevices?.getUserMedia) {
      setState({ kind: 'error', message: "Ce navigateur ne permet pas l'enregistrement audio." })
      return
    }
    setState({ kind: 'requesting' })
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } })
    } catch {
      setState({
        kind: 'error',
        message: "Accès au micro refusé. Autorisez le micro dans le navigateur, puis réessayez.",
      })
      return
    }
    const mimeType = pickMimeType()
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
      const url = URL.createObjectURL(blob)
      urlRef.current = url
      setState({ kind: 'done', blob, url })
      onCompleteRef.current(blob)
    }
    recorderRef.current = recorder
    recorder.start()
    setState({ kind: 'recording', startedAt: Date.now() })
    timerRef.current = window.setTimeout(stop, MAX_MS)
  }, [stop])

  const reset = useCallback(() => {
    releaseUrl()
    setState({ kind: 'idle' })
  }, [])

  useEffect(
    () => () => {
      stop()
      releaseUrl()
    },
    [stop],
  )

  return { state, start, stop, reset, maxMs: MAX_MS }
}
