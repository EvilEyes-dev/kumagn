import { useId } from 'react'

/**
 * Interrupteur Stitch (toggle-label). Contrôlé : l'état affiché est celui que
 * le parent confirme (ex. après l'enregistrement d'un consentement côté serveur).
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  busy = false,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description?: string
  disabled?: boolean
  busy?: boolean
}) {
  const labelId = useId()
  const descId = useId()
  return (
    <div className="flex items-center justify-between gap-gutter-md w-full p-gutter-md bg-surface-container rounded-xl border border-outline">
      <div className="flex flex-col gap-gutter-xs">
        <span id={labelId} className="font-body text-body-md text-on-surface">
          {label}
        </span>
        {description && (
          <span id={descId} className="font-body text-label-sm text-on-surface-variant">
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        aria-busy={busy || undefined}
        disabled={disabled || busy}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex items-center w-12 h-7 rounded-full p-1 shrink-0 transition-colors duration-state-change ease-state-change disabled:opacity-50 ${
          checked ? 'bg-primary' : 'bg-outline-strong'
        }`}
      >
        <span
          className={`inline-block w-5 h-5 rounded-full bg-on-primary transition-transform duration-state-change ease-state-change ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </div>
  )
}
