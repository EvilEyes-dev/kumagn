import { useRef, useState, type ReactNode } from 'react'
import type { Phrase } from '../api/client'
import { AUDIO_LABELS, LINGUISTIC_LABELS } from '../domain/phrases'

function badgeStyle(status: string): string {
  if (status === 'valide') return 'bg-ok-soft text-ok'
  if (status === 'a_corriger') return 'bg-reject-soft text-reject'
  return 'bg-indigo-soft text-slate'
}

/** Deux mentions distinctes : valider le sens ne valide pas l'enregistrement. */
export function ValidationBadges({ phrase }: { phrase: Pick<Phrase, 'linguistic_status' | 'audio_status'> }) {
  const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium'
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      <span className={`${base} ${badgeStyle(phrase.linguistic_status)}`}>{LINGUISTIC_LABELS[phrase.linguistic_status]}</span>
      {phrase.audio_status !== 'sans_audio' && (
        <span className={`${base} ${badgeStyle(phrase.audio_status)}`}>{AUDIO_LABELS[phrase.audio_status]}</span>
      )}
    </span>
  )
}

/** Bouton lecture/arrêt d'un fichier audio. */
export function PlayButton({ src, label, variant = 'solid' }: { src: string; label: string; variant?: 'solid' | 'quiet' }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (playing) {
      el.pause()
      el.currentTime = 0
      setPlaying(false)
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
    }
  }
  const base =
    'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50'
  const styles =
    variant === 'solid'
      ? 'bg-indigo-ink text-paper hover:bg-indigo-deep'
      : 'border border-line bg-paper text-indigo-ink hover:border-indigo-ink'
  return (
    <>
      <button type="button" onClick={toggle} className={`${base} ${styles}`} aria-pressed={playing}>
        <span aria-hidden="true">{playing ? '■' : '▶'}</span>
        {playing ? 'Arrêter' : label}
      </button>
      <audio ref={audioRef} src={src} preload="none" onEnded={() => setPlaying(false)} />
    </>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: ReactNode }) {
  const style = tone === 'error' ? 'border-reject/40 bg-reject-soft text-reject' : 'border-line bg-paper text-slate'
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${style}`}>
      {children}
    </div>
  )
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate" role="status">
      <span className="size-4 animate-spin rounded-full border-2 border-line border-t-indigo-ink" aria-hidden="true" />
      {label}
    </span>
  )
}
