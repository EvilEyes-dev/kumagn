import type { ReactNode } from 'react'
import { Icon } from './Icon'

/**
 * Carte d'option sélectionnable (maquettes choix_de_langue) : un vrai bouton
 * radio, masqué visuellement, porte la sélection, le clavier et l'accessibilité.
 *   sélectionnée : fond vert pâle, bordure verte, coche ;
 *   désactivée   : fond atténué, horloge, non sélectionnable.
 */
export function ChoiceCard({
  name,
  value,
  checked,
  disabled = false,
  onSelect,
  title,
  badge,
  description,
  compact = false,
}: {
  /** Nom du groupe radio. */
  name: string
  value: string
  checked: boolean
  disabled?: boolean
  onSelect?: (value: string) => void
  title: string
  badge?: ReactNode
  description?: string
  /** Variante courte (une ligne), pour la langue de l'interface. */
  compact?: boolean
}) {
  const tone = checked
    ? 'bg-primary-soft text-on-primary-soft border-primary'
    : disabled
      ? 'bg-surface-container-low text-on-surface-variant border-outline opacity-75 cursor-not-allowed'
      : 'bg-surface-container text-on-surface border-outline hover:border-primary cursor-pointer'
  return (
    <label
      className={`w-full rounded-xl border flex items-center justify-between gap-gutter-md transition-colors duration-state-change ease-state-change has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2 ${
        compact ? 'px-4 py-3 lg:py-3.5' : 'p-gutter-md'
      } ${tone}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect?.(value)}
        className="sr-only"
      />
      {compact ? (
        <span className="font-body text-body-lg">{title}</span>
      ) : (
        <span className="flex flex-col gap-gutter-xs min-w-0">
          <span className="flex items-center gap-gutter-sm flex-wrap">
            <span className="font-title text-title-md text-on-surface">{title}</span>
            {badge}
          </span>
          {description && <span className="font-body text-body-md text-on-surface-variant">{description}</span>}
        </span>
      )}
      {checked ? (
        <Icon name="check_circle" size={compact ? 20 : 24} filled className="text-primary" />
      ) : disabled ? (
        <Icon name="schedule" size={22} className="text-on-surface-variant" />
      ) : null}
    </label>
  )
}
