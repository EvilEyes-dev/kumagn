import { Icon } from '../../stitch/Icon'
import { ProgressBar } from '../../stitch/Indicators'
import { DAILY_GOAL, type Streak } from './streak'

/** Série de jours consécutifs (maquette accueil : flamme + « 5 j »). */
export function StreakBadge({ streak }: { streak: Streak }) {
  const label = `Série de ${streak.days} jour${streak.days > 1 ? 's' : ''}${streak.atRisk ? ', à prolonger aujourd’hui' : ''}`
  return (
    <span
      role="status"
      aria-label={label}
      title={label}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-surface-container border border-outline text-on-surface shrink-0"
    >
      <Icon name="flame" size={16} filled className={streak.days > 0 ? 'text-warning' : 'text-secondary-gray'} />
      <span className="font-body text-label-sm tabular-nums">{streak.days} j</span>
    </span>
  )
}

/** Objectif du jour : nombre d'actions récompensées (réponses, avis). */
export function DailyGoal({ streak }: { streak: Streak }) {
  const done = Math.min(streak.today, DAILY_GOAL)
  const reached = done >= DAILY_GOAL
  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-sm font-body text-label-sm">
        <span className={reached ? 'text-primary' : 'text-on-surface-variant'}>
          {reached ? 'Objectif du jour atteint, bravo !' : 'Objectif du jour'}
        </span>
        <span className="text-on-surface-variant tabular-nums">
          {done} / {DAILY_GOAL}
        </span>
      </div>
      <ProgressBar value={done} max={DAILY_GOAL} label="Objectif du jour" />
    </div>
  )
}
