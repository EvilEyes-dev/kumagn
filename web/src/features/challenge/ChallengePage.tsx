import { useState } from 'react'
import { useNavigate } from 'react-router'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Badge } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { CountUp } from '../../stitch/CountUp'
import { ChooseLanguageCard } from '../home/HomeCards'
import { DailyGoal, StreakBadge } from '../streak/StreakBadge'
import { useStreak } from '../streak/useStreak'
import { ChallengeRound } from './ChallengeRound'
import { hasConsent, useChallengeData, type ChallengeData } from './useChallengeData'
import { VoiceConsentGate } from './VoiceConsentGate'

/**
 * Défi de prononciation (/defi) : une image s'affiche avec son sens en français,
 * le joueur dit le mot dans sa langue. Session de 3 images tirées au hasard
 * parmi les défis actifs de la langue active. Avant toute voix : attestation de majorité
 * et autorisation de collecte (VoiceConsentGate).
 */
export default function ChallengePage() {
  const { state, reload } = useChallengeData()

  if (state.status === 'loading' || state.status === 'error' || state.status === 'no_language') {
    return (
      <StitchShell bottomNav={false} width="2xl">
        <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Défi de prononciation" />
        {state.status === 'loading' && <Loading label="Préparation du défi…" />}
        {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
        {state.status === 'no_language' && <ChooseLanguageCard />}
      </StitchShell>
    )
  }

  const { data } = state
  if (!data.isAdult || !hasConsent(data.consents, 'collection')) {
    return <VoiceConsentGate isAdult={data.isAdult} consents={data.consents} onDone={reload} />
  }
  if (data.session.length === 0) {
    return (
      <StitchShell bottomNav={false} width="2xl">
        <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Défi de prononciation" />
        <EmptyState icon="info" title="Aucun défi pour le moment">
          Cette langue n'a pas encore d'image à nommer.
        </EmptyState>
      </StitchShell>
    )
  }
  // Nouvelle session à chaque rechargement des données (clé = tirage).
  return <Session key={data.session.map((c) => c.id).join()} data={data} onReplay={reload} />
}

function Session({ data, onReplay }: { data: ChallengeData; onReplay: () => void }) {
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [xp, setXp] = useState(data.progress.xp)
  const [finished, setFinished] = useState(false)
  const [answered, setAnswered] = useState(0)
  const stop = () => navigate('/accueil')
  const audience = {
    community: hasConsent(data.consents, 'community_review'),
    linguistic: hasConsent(data.consents, 'linguistic_review'),
  }

  const challenge = data.session[index]
  if (finished || !challenge) {
    return <SessionSummary answered={answered} gained={xp - data.progress.xp} onReplay={onReplay} />
  }

  return (
    <ChallengeRound
      key={challenge.id}
      challenge={challenge}
      index={index}
      total={data.session.length}
      languageCode={data.progress.languageCode}
      languageName={data.progress.languageName}
      xpBefore={xp}
      stages={data.stages}
      audience={audience}
      onSent={(xpAfter) => {
        setXp(xpAfter)
        setAnswered((n) => n + 1)
      }}
      onNext={() => (index + 1 >= data.session.length ? setFinished(true) : setIndex(index + 1))}
      onStop={stop}
    />
  )
}

/** Fin de session : ce qui a été fait, l'XP gagnée, la série et l'objectif du jour. */
function SessionSummary({ answered, gained, onReplay }: { answered: number; gained: number; onReplay: () => void }) {
  const streak = useStreak(answered) // relu à la fin de la session
  return (
    <StitchShell bottomNav={false} width="2xl">
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg">
        <span className="animate-hop">
          <Kemo pose="joie" size="hero" />
        </span>
        <div className="flex flex-col items-center gap-gutter-sm animate-rise [animation-delay:120ms]">
          <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Session terminée !</h1>
          <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant">
            {answered > 1 ? `Tu as nommé ${answered} images.` : answered === 1 ? 'Tu as nommé une image.' : 'À bientôt pour la suite !'}
          </p>
          {gained > 0 && (
            <span className="animate-pop [animation-delay:250ms]">
              <Badge icon="star" label={`${gained} points d'expérience gagnés`}>
                +<CountUp to={gained} /> XP
              </Badge>
            </span>
          )}
        </div>
        {streak && (
          <div className="w-full max-w-md flex flex-col gap-gutter-md p-gutter-md rounded-xl bg-surface-container border border-outline animate-rise [animation-delay:240ms]">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-on-surface">Série en cours</span>
              <StreakBadge streak={streak} />
            </div>
            <DailyGoal streak={streak} />
          </div>
        )}
      </div>
      <div className="w-full flex flex-col gap-gutter-sm lg:max-w-md lg:mx-auto">
        <PrimaryButton onClick={onReplay} icon="refresh" fullWidth>
          Rejouer
        </PrimaryButton>
        <SecondaryButton variant="ghost" to="/accueil" fullWidth>
          Retour à l'accueil
        </SecondaryButton>
      </div>
    </StitchShell>
  )
}
