import type { ReactNode } from 'react'
import { toServiceError } from '../services/errors'
import { SecondaryButton } from './Buttons'
import { Icon, type IconName } from './Icon'

/** Chargement en cours (annoncé aux lecteurs d'écran). */
export function Loading({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-gutter-sm py-gutter-xl text-on-surface-variant">
      <Icon name="spinner" size={22} className="text-primary" />
      <span className="font-body text-body-md">{label}</span>
    </div>
  )
}

/**
 * Erreur explicite. Le message vient de ServiceError : messages des RPC
 * (en français, prévus pour l'affichage) ou message générique.
 */
export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = toServiceError(error)
  return (
    <div
      role="alert"
      className="w-full flex flex-col gap-gutter-sm p-gutter-md rounded-xl bg-error-container text-on-error-container border border-error/20"
    >
      <div className="flex items-start gap-gutter-sm">
        <Icon name="error" size={20} filled className="text-error shrink-0 mt-0.5" />
        <p className="font-body text-body-md text-pretty">{e.message}</p>
      </div>
      {onRetry && (
        <div>
          <SecondaryButton variant="outline" icon="refresh" onClick={onRetry}>
            Réessayer
          </SecondaryButton>
        </div>
      )}
    </div>
  )
}

/** État vide : dit ce qui se passe et propose l'action utile. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="w-full flex flex-col items-center text-center gap-gutter-md py-gutter-xl px-gutter-md">
      <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-soft text-primary">
        <Icon name={icon} size={26} />
      </span>
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
        {children && <div className="font-body text-body-md text-on-surface-variant text-pretty">{children}</div>}
      </div>
      {action}
    </div>
  )
}
