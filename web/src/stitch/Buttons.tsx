import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from './Icon'

/**
 * Boutons Stitch (data-component-id : button-with-icon / button-primary,
 * button-secondary, button-tertiary). Rendus en lien (`to`) ou en bouton.
 */
interface CommonProps {
  children: ReactNode
  icon?: IconName
  iconPosition?: 'start' | 'end'
  disabled?: boolean
  /** Affiche un indicateur et bloque le bouton pendant une action. */
  busy?: boolean
  fullWidth?: boolean
  className?: string
}

interface LinkProps extends CommonProps {
  to: string
  onClick?: never
  type?: never
}

interface ActionProps extends CommonProps {
  to?: never
  onClick?: () => void
  type?: 'button' | 'submit'
}

export type ButtonProps = LinkProps | ActionProps

const BASE =
  'inline-flex items-center justify-center gap-2.5 rounded-full font-body transition-transform duration-state-change ease-state-change active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50'

const VARIANTS = {
  primary: 'min-h-14 px-6 py-3 bg-primary text-on-primary shadow-sm hover:opacity-95',
  soft: 'min-h-12 px-4 py-3 bg-primary-soft text-on-primary-soft hover:opacity-90',
  outline: 'min-h-12 px-4 py-3 bg-surface-container text-on-surface border border-outline hover:bg-surface-container-low',
  ghost: 'min-h-11 px-4 py-2 text-on-surface-variant hover:text-on-surface',
} as const

type Variant = keyof typeof VARIANTS

function render(variant: Variant, props: ButtonProps) {
  const { children, icon, iconPosition = 'start', disabled = false, busy = false, fullWidth = false, className = '' } = props
  const classes = `${BASE} ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`
  const iconColor = variant === 'soft' ? 'text-primary' : ''
  const iconEl = busy ? (
    <Icon name="spinner" size={20} />
  ) : icon ? (
    <Icon name={icon} size={variant === 'primary' ? 22 : 20} className={iconColor} />
  ) : null
  const content = (
    <>
      {iconPosition === 'start' && iconEl}
      <span className="font-body text-label-lg">{children}</span>
      {iconPosition === 'end' && iconEl}
    </>
  )

  if (props.to !== undefined) {
    if (disabled || busy) {
      return (
        <span className={classes} aria-disabled="true">
          {content}
        </span>
      )
    }
    return (
      <Link to={props.to} className={classes}>
        {content}
      </Link>
    )
  }
  return (
    <button
      type={props.type ?? 'button'}
      onClick={props.onClick}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={classes}
    >
      {content}
    </button>
  )
}

/** Action principale : fond vert plein, hauteur 56 px. */
export function PrimaryButton(props: ButtonProps) {
  return render('primary', props)
}

/**
 * Action secondaire. `soft` : fond vert pâle (Réécouter) ; `outline` : bordure
 * (Recommencer, Incorrect) ; `ghost` : texte seul (Je ne sais pas).
 */
export function SecondaryButton({ variant = 'soft', ...props }: ButtonProps & { variant?: 'soft' | 'outline' | 'ghost' }) {
  return render(variant, props as ButtonProps)
}

/** Bouton rond à icône seule (retour, fermer). Libellé accessible obligatoire. */
export function IconButton({ icon, label, to, onClick }: { icon: IconName; label: string; to?: string; onClick?: () => void }) {
  const classes =
    'inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container text-on-surface border border-outline hover:bg-surface-container-low active:scale-[0.96] transition-transform duration-state-change ease-state-change shrink-0'
  if (to !== undefined) {
    return (
      <Link to={to} aria-label={label} className={classes}>
        <Icon name={icon} />
      </Link>
    )
  }
  return (
    <button type="button" aria-label={label} onClick={onClick} className={classes}>
      <Icon name={icon} />
    </button>
  )
}
