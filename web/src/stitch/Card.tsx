import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from './Icon'

/**
 * Cartes Stitch : `card-action` / `card-elevated` (ombre légère) et
 * `card-interactive` (carte-lien avec chevron).
 */
export function Card({
  children,
  as: Tag = 'article',
  padding = 'lg',
  elevated = true,
  className = '',
  label,
}: {
  children: ReactNode
  as?: 'article' | 'section' | 'div'
  padding?: 'md' | 'lg'
  elevated?: boolean
  className?: string
  /** Nom accessible d'une section. */
  label?: string
}) {
  return (
    <Tag
      aria-label={label}
      className={`w-full bg-surface-container text-on-surface-container rounded-xl border border-outline ${
        padding === 'lg' ? 'p-gutter-lg' : 'p-gutter-md'
      } ${elevated ? 'shadow-sm' : ''} ${className}`}
    >
      {children}
    </Tag>
  )
}

/** Carte entière cliquable, icône ronde à gauche et chevron à droite. */
export function CardLink({
  to,
  icon,
  title,
  description,
}: {
  to: string
  icon: IconName
  title: string
  description?: string
}) {
  return (
    <Link
      to={to}
      className="w-full bg-surface-container text-on-surface-container rounded-xl border border-outline p-gutter-md hover:border-primary transition-colors duration-state-change ease-state-change flex items-center justify-between gap-gutter-md"
    >
      <span className="flex items-center gap-gutter-md">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary-soft text-primary shrink-0">
          <Icon name={icon} size={20} />
        </span>
        <span className="flex flex-col gap-gutter-xs">
          <span className="font-title text-title-md text-on-surface">{title}</span>
          {description && <span className="font-body text-body-md text-on-surface-variant">{description}</span>}
        </span>
      </span>
      <Icon name="chevron_right" className="text-on-surface-variant" />
    </Link>
  )
}
