import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, type Prediction } from '../../api/client'
import { Notice, Spinner } from '../../components/ui'
import { PredictionView } from './PredictionView'
import { useRecorder } from './useRecorder'

type Phase = { kind: 'ready' } | { kind: 'sending' } | { kind: 'result'; prediction: Prediction } | { kind: 'error'; message: string }

export function SusuToFrench() {
  const [phase, setPhase] = useState<Phase>({ kind: 'ready' })
  const [elapsed, setElapsed] = useState(0)

  // Envoi automatique, déclenché par l'événement « fin d'enregistrement »
  const recognize = useCallback((blob: Blob) => {
    setPhase({ kind: 'sending' })
    api
      .recognize(blob)
      .then((prediction) => setPhase({ kind: 'result', prediction }))
      .catch((e: unknown) =>
        setPhase({ kind: 'error', message: e instanceof ApiError ? e.message : 'La reconnaissance a échoué.' }),
      )
  }, [])
  const recorder = useRecorder(recognize)
  const rec = recorder.state

  // Chronomètre visible pendant l'enregistrement (synchronisation avec une horloge externe)
  useEffect(() => {
    if (rec.kind !== 'recording') return
    const id = window.setInterval(() => setElapsed(Date.now() - rec.startedAt), 100)
    return () => window.clearInterval(id)
  }, [rec])

  const recording = rec.kind === 'recording'
  const onMic = () => {
    if (recording) {
      recorder.stop()
    } else {
      setElapsed(0)
      setPhase({ kind: 'ready' })
      void recorder.start()
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="rounded-3xl bg-indigo-ink p-6 text-paper sm:p-8" aria-labelledby="mic-title">
        <h2 id="mic-title" className="font-susu text-2xl font-bold">
          Dites une expression en soussou
        </h2>
        <p className="mt-2 text-indigo-soft/80">
          Une seule expression par enregistrement, par exemple <span lang="sus" className="font-susu">saxan</span> ou{' '}
          <span lang="sus" className="font-susu">na xili</span>.
        </p>

        <div className="mt-10 flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={onMic}
            disabled={rec.kind === 'requesting' || phase.kind === 'sending'}
            aria-pressed={recording}
            className={`relative grid size-36 place-items-center rounded-full text-lg font-semibold transition-colors disabled:opacity-60 ${
              recording ? 'bg-mango text-indigo-deep' : 'bg-paper text-indigo-ink hover:bg-indigo-soft'
            }`}
          >
            {recording && (
              <span className="absolute inset-0 animate-ping rounded-full bg-mango/40 motion-reduce:hidden" aria-hidden="true" />
            )}
            <span className="relative">{recording ? 'Arrêter' : 'Parler'}</span>
          </button>
          <p className="h-5 text-sm tabular-nums text-indigo-soft/80" aria-live="polite">
            {recording
              ? `Enregistrement… ${(elapsed / 1000).toFixed(1).replace('.', ',')} s (arrêt automatique à ${recorder.maxMs / 1000} s)`
              : rec.kind === 'requesting'
                ? 'Autorisation du micro…'
                : 'Appuyez, parlez, puis appuyez de nouveau.'}
          </p>
          {rec.kind === 'done' && (
            <audio controls src={rec.url} className="w-full max-w-xs" aria-label="Réécouter mon enregistrement" />
          )}
        </div>
      </section>

      <section aria-live="polite" aria-labelledby="result-title" className="min-w-0">
        <h2 id="result-title" className="sr-only">
          Résultat
        </h2>
        {rec.kind === 'error' && <Notice tone="error">{rec.message}</Notice>}
        {phase.kind === 'error' && <Notice tone="error">{phase.message}</Notice>}
        {phase.kind === 'sending' && <Spinner label="Reconnaissance en cours…" />}
        {phase.kind === 'result' && <PredictionView prediction={phase.prediction} />}
        {phase.kind === 'ready' && rec.kind !== 'error' && (
          <div className="rounded-2xl border border-dashed border-line p-6 text-slate">
            <p>La traduction française apparaîtra ici.</p>
            <p className="mt-2 text-sm">
              Le système reconnaît uniquement les 20 expressions du vocabulaire. Pour toute autre parole, il doit
              répondre « non reconnue » plutôt que d'inventer une traduction.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}
