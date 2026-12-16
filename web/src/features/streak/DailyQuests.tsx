import { Icon } from '../../stitch/Icon'
import { ProgressBar } from '../../stitch/Indicators'
import type { DailyQuest } from './streak'

/**
 * Objectifs du jour. Version complète (accueil) : une ligne par objectif avec sa
 * barre ; version compacte (fin de session) : une pastille par objectif.
 */
export function DailyQuests({ quests, compact = false }: { quests: DailyQuest[]; compact?: boolean }) {
  const completed = quests.filter((q) => q.done >= q.target).length
  const all = completed === quests.length

  if (compact) {
    return (
      <div className="flex flex-col gap-gutter-sm">
        <span className={`font-body text-label-sm ${all ? 'text-primary' : 'text-on-surface-variant'}`}>
          {all ? 'Objectifs du jour remplis, bravo !' : `Objectifs du jour · ${completed} / ${quests.length}`}
        </span>
        <ul className="flex flex-wrap gap-gutter-xs">
          {quests.map((q) => {
            const done = q.done >= q.target
            return (
              <li
                key={q.key}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-body text-label-sm tabular-nums ${
                  done ? 'bg-primary-soft text-on-primary-soft' : 'bg-surface-container-low text-on-surface-variant'
                }`}
              >
                <Icon name={done ? 'check_circle' : q.icon} size={14} filled={done} className={done ? 'text-primary' : ''} />
                {q.label} · {q.done}/{q.target}
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      <ul className="flex flex-col gap-gutter-md">
        {quests.map((q, index) => {
          const done = q.done >= q.target
          return (
            <li key={q.key} className="flex items-center gap-gutter-md animate-rise" style={{ animationDelay: `${120 + index * 80}ms` }}>
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  done ? 'bg-primary text-on-primary animate-pop' : 'bg-accent-soft text-warning'
                }`}
              >
                <Icon name={done ? 'check' : q.icon} size={20} filled={!done} />
              </span>
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-gutter-sm font-body text-body-md">
                  <span className={done ? 'text-on-surface-variant line-through decoration-primary/60' : 'text-on-surface'}>{q.label}</span>
                  <span className="text-label-sm text-on-surface-variant tabular-nums">
                    {q.done} / {q.target}
                  </span>
                </div>
                <ProgressBar value={q.done} max={q.target} label={`${q.label} : ${q.done} sur ${q.target}`} />
              </div>
            </li>
          )
        })}
      </ul>
      {all && (
        <p className="flex items-center gap-gutter-sm p-gutter-sm rounded-lg bg-primary-soft text-on-primary-soft font-body text-body-md animate-pop">
          <Icon name="star" size={18} filled className="text-primary shrink-0" />
          Tous tes objectifs du jour sont remplis. Reviens demain pour la suite !
        </p>
      )}
    </div>
  )
}
