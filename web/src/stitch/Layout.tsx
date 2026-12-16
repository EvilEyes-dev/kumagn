import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { useMyRole } from '../auth/useMyRole'
import { IconButton } from './Buttons'
import { Icon, type IconName } from './Icon'
import { ProgressBar } from './Indicators'
import { BrandLogo } from './BrandLogo'

/**
 * Coquille des écrans du jeu, sur fond crème. Tous les styles Stitch (rayons,
 * police, fond) sont isolés dans .stitch.
 *
 * `bottomNav` (nom historique) active la navigation principale des écrans à
 * onglets (Accueil, Jouer, Collection, Profil), selon les maquettes :
 *   - mobile (< lg) : colonne max-w-md et barre d'onglets fixe en bas ;
 *   - desktop (≥ lg) : barre latérale KUMAGN de 256 px et colonne max-w-5xl.
 * Sans navigation (authentification, parcours d'un défi) : colonne max-w-md
 * centrée à toutes les tailles ; `width` l'élargit en desktop :
 *   2xl : parcours d'un défi (maquettes d_fi…, r_sultat…, validation… desktop) ;
 *   4xl : choix de langue ;
 *   5xl : évolution du compagnon.
 */
const FLOW_WIDTH = {
  md: { column: 'pb-gutter-lg', main: '' },
  '2xl': { column: 'pb-gutter-lg lg:max-w-2xl lg:pb-gutter-xl', main: 'lg:px-gutter-xl' },
  '4xl': { column: 'pb-gutter-lg lg:max-w-4xl lg:pb-gutter-xl', main: 'lg:px-gutter-xl lg:pt-gutter-xl' },
  '5xl': { column: 'pb-gutter-lg lg:max-w-5xl lg:pb-gutter-xl', main: 'lg:px-gutter-xl lg:pt-gutter-xl' },
} as const

export function StitchShell({
  children,
  bottomNav = true,
  width = 'md',
}: {
  children: ReactNode
  bottomNav?: boolean
  /** Largeur desktop d'un écran sans navigation. */
  width?: keyof typeof FLOW_WIDTH
}) {
  const column = bottomNav ? 'pb-28 lg:pb-gutter-lg lg:flex-1 lg:min-w-0 lg:max-w-5xl' : FLOW_WIDTH[width].column
  const main = bottomNav ? 'lg:px-gutter-xl lg:gap-gutter-xl' : FLOW_WIDTH[width].main
  return (
    <div className={`stitch ${bottomNav ? 'lg:flex' : ''}`}>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-40 focus:rounded-md focus:bg-surface-container focus:px-3 focus:py-2"
      >
        Aller au contenu
      </a>
      {bottomNav && <SideNav />}
      <div className={`w-full max-w-md mx-auto min-h-dvh flex flex-col ${column}`}>
        <main id="contenu" className={`flex-1 px-page-margin pt-gutter-lg flex flex-col gap-gutter-lg ${main}`}>
          {children}
        </main>
      </div>
      {bottomNav && <BottomNav />}
    </div>
  )
}

/**
 * Barre supérieure : bouton retour (lien ou action), titre ou progression,
 * et contenu facultatif à droite.
 */
export function TopBar({
  back,
  title,
  progress,
  right,
}: {
  back?: { to: string; label: string } | { onClick: () => void; label: string }
  title?: string
  progress?: { value: number; max: number; label: string }
  right?: ReactNode
}) {
  return (
    <header className="flex items-center justify-between gap-gutter-md">
      {back &&
        ('to' in back ? (
          <IconButton icon="arrow_back" label={back.label} to={back.to} />
        ) : (
          <IconButton icon="arrow_back" label={back.label} onClick={back.onClick} />
        ))}
      <div className="flex-1 flex flex-col gap-gutter-xs min-w-0">
        {title && <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface truncate">{title}</h1>}
        {progress && <ProgressBar value={progress.value} max={progress.max} label={progress.label} />}
      </div>
      {progress && (
        <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
          {progress.value} / {progress.max}
        </span>
      )}
      {right}
    </header>
  )
}

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/accueil', label: 'Accueil', icon: 'home' },
  { to: '/defi', label: 'Jouer', icon: 'mic' },
  { to: '/valider', label: 'Gardien', icon: 'hearing' },
  { to: '/collection', label: 'Collection', icon: 'book' },
  { to: '/profil', label: 'Profil', icon: 'person' },
]

/**
 * Barre latérale desktop (maquettes *_desktop : Accueil, Collection, Profil) :
 * logo, 4 entrées, devise en bas. Collée à l'écran pendant le défilement.
 * Une seule des deux navigations est affichée (display: none pour l'autre).
 */
/**
 * Menu d'un linguiste (rôle validator) : il ne joue pas, il décide. Affichage
 * seulement ; le serveur vérifie le rôle à chaque appel.
 */
const LINGUIST_TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/linguiste', label: 'Espace linguiste', icon: 'verified' },
  { to: '/profil', label: 'Profil', icon: 'person' },
]

function useTabs() {
  return useMyRole() === 'validator' ? LINGUIST_TABS : TABS
}

function SideNav() {
  const tabs = useTabs()
  return (
    <aside className="hidden lg:flex sticky top-0 h-dvh w-64 shrink-0 flex-col justify-between bg-surface-container border-r border-outline p-gutter-lg">
      <div className="flex flex-col gap-gutter-xl">
        <NavLink to={tabs[0]?.to ?? '/accueil'} aria-label="KUMAGN, retour à l'accueil" className="self-start rounded-md">
          <BrandLogo className="h-10" />
        </NavLink>
        <nav aria-label="Navigation principale" className="flex flex-col gap-gutter-sm">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex items-center gap-gutter-md px-4 py-3 rounded-xl transition-colors duration-state-change ease-state-change ${
                  isActive ? 'bg-primary-soft text-on-primary-soft' : 'text-on-surface-variant hover:bg-surface hover:text-on-surface'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    name={tab.icon}
                    size={22}
                    filled={isActive}
                    className={isActive ? 'text-primary [--icon-inner:var(--color-primary-soft)]' : ''}
                  />
                  <span className="font-body text-label-lg">{tab.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
      <p className="font-body text-label-sm text-on-surface-variant">Chaque voix fait grandir une langue.</p>
    </aside>
  )
}

const GRID_COLS: Record<number, string> = { 2: 'grid-cols-2', 4: 'grid-cols-4', 5: 'grid-cols-5' }

/** Navigation inférieure fixe (5 onglets, 2 pour un linguiste), masquée en desktop. */
export function BottomNav() {
  const tabs = useTabs()
  return (
    <nav aria-label="Navigation principale" className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container border-t border-outline">
      <div className={`max-w-md mx-auto grid ${GRID_COLS[tabs.length] ?? 'grid-cols-5'} px-gutter-sm py-gutter-sm gap-gutter-xs`}>
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 py-1.5 rounded-md ${
                isActive ? 'bg-primary-soft text-on-primary-soft' : 'text-on-surface-variant hover:text-on-surface'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={tab.icon} filled={isActive} className={isActive ? 'text-primary [--icon-inner:var(--color-primary-soft)]' : ''} />
                <span className="font-body text-label-sm">{tab.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
