import { Badge } from '../../stitch/Indicators'
import { LanguageChip } from '../../stitch/LanguageChip'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { BrandLogo } from '../../stitch/BrandLogo'
import { ChallengeCard, ChooseLanguageCard, CommunityCard, KemoCard } from './HomeCards'
import { StreakBadge } from '../streak/StreakBadge'
import { useStreak } from '../streak/useStreak'
import type { Streak } from '../streak/streak'
import { useHomeData, type ActiveLanguage } from './useHomeData'

/**
 * Accueil (/accueil), maquettes accueil.html (mobile) et accueil_desktop.html.
 *   mobile  : langue et XP en haut, salutation et logo, puis cartes empilées ;
 *   desktop : salutation à gauche, langue et XP à droite, grille 2 colonnes.
 * Pas de série de jours ni de prénom : ces données n'existent pas côté serveur.
 */
export default function HomePage() {
  const { state, reload } = useHomeData()
  const streak = useStreak()
  const active = state.status === 'ready' ? state.active : null

  return (
    <StitchShell>
      <header className="flex flex-col gap-gutter-md lg:flex-row lg:items-center lg:justify-between">
        {active && (
          <div className="flex items-center justify-between gap-gutter-sm lg:order-2 lg:justify-end">
            <LanguageChip name={active.progress.languageName} to="/langue" />
            <span className="flex items-center gap-gutter-sm">
              {streak && <StreakBadge streak={streak} />}
              <Badge icon="star" label={`${active.progress.xp} points d'expérience`}>
                {active.progress.xp} XP
              </Badge>
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-gutter-sm lg:order-1">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface text-balance">
              Bonjour !
            </h1>
            {active && (
              <p className="hidden lg:block font-body text-body-md text-on-surface-variant">
                Un nouveau défi t'attend en {active.progress.languageName.toLowerCase()}.
              </p>
            )}
          </div>
          <span className="lg:hidden">
            <BrandLogo className="h-8" />
          </span>
        </div>
      </header>

      {state.status === 'loading' && <Loading label="Chargement de ta progression…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
      {state.status === 'ready' && (active ? <HomeGrid active={active} streak={streak} /> : <ChooseLanguageCard />)}
    </StitchShell>
  )
}

function HomeGrid({ active, streak }: { active: ActiveLanguage; streak: Streak | null }) {
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-2 lg:items-start">
      <div className="animate-rise">
        <KemoCard active={active} />
      </div>
      <section aria-label="Tes défis" className="flex flex-col gap-gutter-md">
        <div className="animate-rise [animation-delay:90ms]">
          <ChallengeCard active={active} streak={streak} />
        </div>
        <div className="animate-rise [animation-delay:180ms]">
          <CommunityCard />
        </div>
      </section>
    </div>
  )
}
