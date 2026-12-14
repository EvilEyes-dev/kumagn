import { useState } from 'react'
import { api, ApiError, type ClipPrediction, type DemoClip } from '../../api/client'
import { Notice, PlayButton, Spinner } from '../../components/ui'
import { displayFrench } from '../../domain/phrases'
import { PredictionView } from '../translate/PredictionView'
import { useLoad } from '../translate/usePhrases'

const MOTHERTONGUE: Record<string, string> = { susu: 'soussou', maninka: 'maninka', pular: 'pular' }

/**
 * Mode démonstration : clips de locuteurs du split TEST, jamais utilisés comme
 * références. Sert aussi de solution de secours si le micro ou la salle posent problème.
 */
export function DemoPage() {
  const clips = useLoad<DemoClip[]>(api.demoClips)
  const [selected, setSelected] = useState<DemoClip | null>(null)
  const [result, setResult] = useState<
    { kind: 'idle' } | { kind: 'running' } | { kind: 'done'; data: ClipPrediction } | { kind: 'error'; message: string }
  >({ kind: 'idle' })

  const run = (clip: DemoClip) => {
    setSelected(clip)
    setResult({ kind: 'running' })
    api
      .recognizeClip(clip.file)
      .then((data) => setResult({ kind: 'done', data }))
      .catch((e: unknown) =>
        setResult({ kind: 'error', message: e instanceof ApiError ? e.message : 'La reconnaissance a échoué.' }),
      )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-susu text-3xl font-bold sm:text-4xl">Démonstration avec des voix jamais entendues</h1>
        <p className="mt-2 max-w-2xl text-slate">
          Chaque clip provient d'un locuteur du jeu de test : sa voix n'a jamais servi de référence au système. La
          reconnaissance est calculée en direct, comme pour le micro.
        </p>
      </div>

      {clips.kind === 'loading' && <Spinner label="Chargement des clips…" />}
      {clips.kind === 'error' && <Notice tone="error">{clips.message}</Notice>}
      {clips.kind === 'ready' && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <ul className="divide-y divide-line self-start rounded-2xl border border-line bg-paper">
            {clips.data.map((c) => {
              const active = selected?.file === c.file
              return (
                <li
                  key={c.file}
                  className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${active ? 'bg-indigo-soft' : ''}`}
                >
                  <div className="min-w-0">
                    <p>
                      <span lang="sus" className="font-susu text-lg font-bold">
                        {c.expected.susu}
                      </span>
                      <span className="text-slate"> · {displayFrench(c.expected)}</span>
                    </p>
                    <p className="text-xs text-slate">
                      Locuteur {c.speaker}, langue maternelle : {MOTHERTONGUE[c.mothertongue] ?? c.mothertongue}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <PlayButton src={c.audio} label="Écouter" variant="quiet" />
                    <button
                      type="button"
                      onClick={() => run(c)}
                      className="rounded-full bg-indigo-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-indigo-deep"
                    >
                      Reconnaître
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>

          <section aria-live="polite" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
            {result.kind === 'idle' && (
              <div className="rounded-2xl border border-dashed border-line p-6 text-slate">
                Choisissez un clip puis « Reconnaître ».
              </div>
            )}
            {result.kind === 'running' && <Spinner label="Reconnaissance en cours…" />}
            {result.kind === 'error' && <Notice tone="error">{result.message}</Notice>}
            {result.kind === 'done' && (
              <div className="space-y-4">
                <p className="text-sm text-slate">
                  Attendu :{' '}
                  <span lang="sus" className="font-susu font-bold text-indigo-ink">
                    {result.data.expected.susu}
                  </span>{' '}
                  ({displayFrench(result.data.expected)}) —{' '}
                  {result.data.accepted && result.data.best?.id === result.data.expected.id ? (
                    <span className="font-semibold text-ok">correct</span>
                  ) : result.data.accepted ? (
                    <span className="font-semibold text-reject">erreur de reconnaissance</span>
                  ) : (
                    <span className="font-semibold text-reject">rejeté à tort</span>
                  )}
                </p>
                <PredictionView prediction={result.data} />
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
