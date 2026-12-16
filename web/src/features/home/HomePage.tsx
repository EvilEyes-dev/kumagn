import { useState } from 'react'
import { Badge } from '../../stitch/Indicators'
import { LanguageChip } from '../../stitch/LanguageChip'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { BrandLogo } from '../../stitch/BrandLogo'
import { ChooseLanguageCard, GuardianCard, JourneyCard, KemoHero, QuestsCard } from './HomeCards'
import { StreakBadge } from '../streak/StreakBadge'
import { useDaily, type Daily } from '../streak/useStreak'
import { useHomeData, type ActiveLanguage } from './useHomeData'

/**
 * Accueil (/accueil), maquettes accueil.html (mobile) et accueil_desktop.html.
 *   mobile  : langue et XP en haut, salutation et logo, puis cartes empilées ;
 *   desktop : salutation à gauche, langue et XP à droite, grille 2 colonnes.
 * Kémo parle et réagit au toucher ; parcours, objectifs du jour et série
 * viennent des données réelles du joueur (aucune valeur inventée).
 */
export default function HomePage() {
  const { state, reload } = useHomeData()
  const daily = useDaily()
  // Salutation selon l'heure, lue une fois à l'ouverture de l'accueil.
  const [greetingWord] = useState(() => (new Date().getHours() >= 18 ? 'Bonsoir' : 'Bonjour'))
  const pseudonym = state.status === 'ready' ? state.pseudonym : null
  const greeting = pseudonym ? `${greetingWord}, ${pseudonym} !` : `${greetingWord} !`
  const streak = daily?.streak ?? null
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
              {greeting}
            </h1>
            {active && (
              <p className="font-body text-body-md text-on-surface-variant">
                Prêt pour un nouveau défi en {active.progress.languageName.toLowerCase()} ?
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
      {state.status === 'ready' && (active ? <HomeGrid active={active} daily={daily} /> : <ChooseLanguageCard />)}
    </StitchShell>
  )
}

function HomeGrid({ active, daily }: { active: ActiveLanguage; daily: Daily | null }) {
  // Mobile : Kémo, parcours, objectifs, communauté. Desktop : deux colonnes.
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-2 lg:items-start">
      <div className="flex flex-col gap-gutter-lg">
        <div className="animate-rise">
          <KemoHero active={active} daily={daily} />
        </div>
        <div className="hidden lg:block animate-rise [animation-delay:180ms]">
          <QuestsCard daily={daily} />
        </div>
      </div>
      <div className="flex flex-col gap-gutter-lg">
        <div className="animate-rise [animation-delay:90ms]">
          <JourneyCard active={active} />
        </div>
        <div className="lg:hidden animate-rise [animation-delay:180ms]">
          <QuestsCard daily={daily} />
        </div>
        <div className="animate-rise [animation-delay:270ms]">
          <GuardianCard daily={daily} />
        </div>
      </div>
    </div>
  )
}
