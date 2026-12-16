import { Link } from 'react-router'
import { Icon } from './Icon'

/**
 * Pastille de la langue active (maquettes accueil) : mène au choix de langue.
 * Le nom affiché vient de la base (languages.name_fr).
 */
export function LanguageChip({ name, to }: { name: string; to: string }) {
  return (
    <Link
      to={to}
      aria-label={`Changer de langue : ${name}`}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-full bg-surface-container border border-outline text-on-surface hover:border-primary transition-colors duration-state-change ease-state-change shrink-0"
    >
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary-soft text-primary">
        <Icon name="translate" size={14} />
      </span>
      <span className="font-body text-label-sm">{name}</span>
      <Icon name="expand_more" size={18} className="text-on-surface-variant" />
    </Link>
  )
}
