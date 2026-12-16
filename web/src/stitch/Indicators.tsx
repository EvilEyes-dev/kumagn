import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/**
 * Barre d'XP vers le stade suivant du compagnon. Les valeurs viennent du
 * serveur (my_language_progress) : xp et next_stage_xp (null au dernier stade).
 */
export function XpBar({
  xp,
  nextStageXp,
  label,
  showNumbers = true,
}: {
  xp: number
  nextStageXp: number | null
  /** Nom accessible, ex. « Progression vers Jeune compagnon ». */
  label: string
  showNumbers?: boolean
}) {
  const atMax = nextStageXp === null
  const percent = atMax ? 100 : Math.max(0, Math.min(100, Math.round((xp / nextStageXp) * 100)))
  return (
    <div className="w-full flex flex-col gap-gutter-xs">
      {showNumbers && (
        <span className="self-end font-body text-label-sm text-on-surface-variant tabular-nums">
          {atMax ? `${xp} XP` : `${xp} / ${nextStageXp} XP`}
        </span>
      )}
      <div
        className="w-full h-3 rounded-full bg-primary-soft overflow-hidden"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={atMax ? xp : nextStageXp}
        aria-valuenow={xp}
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-progress-fill ease-progress-fill"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

/** Barre de progression fine (étapes d'un défi, lecture audio). */
export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <div
      className="w-full h-2.5 rounded-full bg-primary-soft overflow-hidden"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-primary origin-left animate-grow" style={{ width: `${percent}%` }} />
    </div>
  )
}

const TONES = {
  primary: { box: 'bg-primary-soft text-on-primary-soft', icon: 'text-primary' },
  success: { box: 'bg-success-container text-on-success-container', icon: 'text-success' },
  warning: { box: 'bg-warning-container text-on-warning-container', icon: 'text-warning' },
  error: { box: 'bg-error-container text-on-error-container', icon: 'text-error' },
  neutral: { box: 'bg-surface-container-low text-on-surface-variant', icon: 'text-on-surface-variant' },
} as const

export type ChipTone = keyof typeof TONES

/** Pastille de statut (cartes de collection, contributions). */
export function StatusChip({ tone, icon, children }: { tone: ChipTone; icon?: IconName; children: ReactNode }) {
  const t = TONES[tone]
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${t.box}`}>
      {icon && <Icon name={icon} size={14} filled className={t.icon} />}
      <span className="font-body text-label-sm">{children}</span>
    </span>
  )
}

/** Badge numérique de l'en-tête (XP). */
export function Badge({ icon, children, label }: { icon: IconName; children: ReactNode; label: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-accent-soft text-on-accent-soft shrink-0"
    >
      <Icon name={icon} size={16} filled className="text-warning" />
      <span className="font-body text-label-sm tabular-nums">{children}</span>
    </span>
  )
}
