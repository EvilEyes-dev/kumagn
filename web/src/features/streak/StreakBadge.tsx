import { Icon } from '../../stitch/Icon'
import type { Streak } from './streak'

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
