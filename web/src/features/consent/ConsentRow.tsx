import type { ConsentScope, ConsentState } from '../../services/consents'
import { Toggle } from '../../stitch/Toggle'
import type { ConsentCopy } from './consentCopy'

/**
 * Une autorisation : interrupteur, résumé court, et texte complet en base
 * (seul engageant) consultable à la demande. Absente si le texte n'existe pas.
 */
export function ConsentRow({
  copy,
  consents,
  checked,
  onChange,
  busy = false,
  note,
}: {
  copy: ConsentCopy
  consents: ConsentState[]
  checked: boolean
  onChange: (scope: ConsentScope, value: boolean) => void
  busy?: boolean
  /** Précision affichée sous l'interrupteur (ex. effet d'un retrait). */
  note?: string | undefined
}) {
  const text = consents.find((c) => c.scope === copy.scope)?.text
  if (!text) return null
  return (
    <div className="flex flex-col gap-gutter-xs">
      <Toggle
        checked={checked}
        onChange={(value) => onChange(copy.scope, value)}
        busy={busy}
        label={copy.title}
        description={copy.summary}
      />
      {note && <p className="px-gutter-md font-body text-label-sm text-on-surface-variant text-pretty">{note}</p>}
      <details className="px-gutter-md font-body text-label-sm text-on-surface-variant">
        <summary className="cursor-pointer text-primary underline underline-offset-2 w-fit">Lire le texte complet</summary>
        <p className="pt-gutter-xs text-pretty">
          {text.body} <span className="whitespace-nowrap">(version {text.version})</span>
        </p>
      </details>
    </div>
  )
}
