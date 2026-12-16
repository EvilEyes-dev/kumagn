import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

type PlayState = 'idle' | 'playing' | 'paused' | 'ended' | 'error'

const STATUS: Record<PlayState, string> = {
  idle: 'Appuie pour écouter',
  playing: 'Lecture en cours…',
  paused: 'En pause',
  ended: 'Écouté',
  error: 'Lecture impossible',
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const s = Math.round(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

interface AudioButtonProps {
  source: Blob | null
  /** Nom accessible du bouton, ex. « Écouter l'enregistrement ». */
  label: string
  /** Appelé quand l'enregistrement a été écouté jusqu'au bout. */
  onListenedFully?: () => void
}

/**
 * Lecteur Stitch (bouton rond + barre + statut). Lit un enregistrement RÉEL
 * fourni sous forme de Blob (téléchargement authentifié ou prise locale) :
 * aucune lecture simulée.
 *
 * Cycle de vie de l'URL Blob : créée et libérée dans le MÊME effet, puis
 * affectée directement à l'élément <audio> (pas d'état React). Ainsi :
 *   - changement de source : l'ancienne URL est révoquée avant la nouvelle ;
 *   - démontage : l'URL est révoquée ;
 *   - StrictMode (montage, démontage, remontage) : chaque montage crée sa
 *     propre URL et chaque nettoyage libère la sienne, sans fuite ni URL morte.
 * L'affichage est remis à zéro par les événements du lecteur (emptied,
 * loadstart) ; une promesse play() d'une ancienne source est ignorée.
 */
export function AudioButton({ source, label, onListenedFully }: AudioButtonProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [state, setState] = useState<PlayState>('idle')
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !source) return
    const url = URL.createObjectURL(source)
    audio.src = url
    return () => {
      audio.pause()
      audio.removeAttribute('src')
      audio.load() // abandonne la ressource en cours de lecture
      URL.revokeObjectURL(url)
    }
  }, [source])

  const reset = () => {
    setState('idle')
    setProgress(0)
    setDuration(0)
  }

  const toggle = () => {
    const audio = audioRef.current
    if (!audio || !source) return
    if (audio.paused) {
      const requested = audio.src
      audio.play().then(
        () => {
          if (audio.src === requested) setState('playing')
        },
        (err: unknown) => {
          // AbortError : la source a changé pendant le démarrage, rien à signaler.
          const aborted = err instanceof DOMException && err.name === 'AbortError'
          if (audio.src === requested && !aborted) setState('error')
        },
      )
    } else {
      audio.pause()
      setState('paused')
    }
  }

  return (
    <div className="w-full flex items-center gap-gutter-md">
      <button
        type="button"
        onClick={toggle}
        disabled={!source}
        aria-label={label}
        className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary text-on-primary shrink-0 hover:opacity-95 active:scale-[0.96] transition-transform duration-state-change ease-state-change disabled:opacity-50"
      >
        <Icon name={state === 'playing' ? 'pause' : 'play'} size={24} />
      </button>
      <div className="flex-1 flex flex-col gap-1.5 text-left">
        <div className="w-full h-2 rounded-full bg-primary-soft overflow-hidden">
          <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="flex items-center justify-between">
          <span className="font-body text-label-sm text-on-surface-variant" aria-live="polite">
            {source ? STATUS[state] : 'Audio indisponible'}
          </span>
          <span className="font-body text-label-sm text-on-surface-variant tabular-nums">{formatDuration(duration)}</span>
        </div>
      </div>
      <audio
        ref={audioRef}
        preload="metadata"
        onEmptied={reset}
        onLoadStart={reset}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => {
          const a = e.currentTarget
          if (a.duration > 0) setProgress(a.currentTime / a.duration)
        }}
        onEnded={() => {
          setState('ended')
          setProgress(1)
          onListenedFully?.()
        }}
        onError={(e) => {
          // Une erreur sans source (après libération) n'est pas une erreur de lecture.
          if (e.currentTarget.getAttribute('src')) setState('error')
        }}
      />
    </div>
  )
}
