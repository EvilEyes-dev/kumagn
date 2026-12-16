import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Icon } from '../../stitch/Icon'
import { Badge } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { CountUp } from '../../stitch/CountUp'
import { ChooseLanguageCard } from '../home/HomeCards'
import { DailyQuests } from '../streak/DailyQuests'
import { StreakBadge } from '../streak/StreakBadge'
import { useDaily } from '../streak/useStreak'
import { ChallengeRound } from './ChallengeRound'
import { buildJourney, type JourneyStep } from '../journey/journey'
import { GUARDIAN_NAME, GUARDIAN_XP } from '../review/guardian'
import { hasConsent, useChallengeData, type ChallengeData } from './useChallengeData'

/**
 * Défi de prononciation (/defi) : une image s'affiche avec son sens en français,
 * le joueur dit le mot dans sa langue. Session de 3 images de la catégorie en
 * cours du parcours, ou de celle demandée (?categorie=…) si elle est ouverte.
 * Les autorisations sont garanties en amont (RequireParticipation).
 */
export default function ChallengePage() {
  const [params] = useSearchParams()
  const { state, reload } = useChallengeData(params.get('categorie'))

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
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set())
  const [skipped, setSkipped] = useState(0)
  const answered = sent.size
  const stop = () => navigate('/accueil')
  const audience = {
    community: hasConsent(data.consents, 'community_review'),
    linguistic: hasConsent(data.consents, 'linguistic_review'),
  }

  const challenge = data.session[index]
  if (finished || !challenge) {
    return (
      <SessionSummary
        answered={answered}
        skipped={skipped}
        gained={xp - data.progress.xp}
        progressNews={progressNews(data, sent)}
        onReplay={onReplay}
      />
    )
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
        setSent((prev) => new Set(prev).add(challenge.id))
      }}
      onNext={() => (index + 1 >= data.session.length ? setFinished(true) : setIndex(index + 1))}
      onSkip={() => {
        setSkipped((n) => n + 1)
        if (index + 1 >= data.session.length) setFinished(true)
        else setIndex(index + 1)
      }}
      onStop={stop}
    />
  )
}

interface ProgressNews {
  completed: JourneyStep[]
  unlocked: JourneyStep[]
}

/** Catégories terminées et débloquées grâce aux images envoyées pendant la session. */
function progressNews(data: ChallengeData, sent: ReadonlySet<string>): ProgressNews {
  const { categories, challenges, recorded } = data.journey
  const before = new Map(buildJourney(categories, challenges, recorded).map((s) => [s.category.key, s.status]))
  const after = buildJourney(categories, challenges, new Set([...recorded, ...sent]))
  return {
    completed: after.filter((s) => s.status === 'done' && before.get(s.category.key) !== 'done'),
    unlocked: after.filter((s) => s.status === 'open' && before.get(s.category.key) === 'locked'),
  }
}

/** Fin de session : ce qui a été fait, l'XP gagnée, le parcours, la série et l'objectif du jour. */
function SessionSummary({
  answered,
  skipped,
  gained,
  progressNews: news,
  onReplay,
}: {
  answered: number
  skipped: number
  gained: number
  progressNews: ProgressNews
  onReplay: () => void
}) {
  const navigate = useNavigate()
  const daily = useDaily(answered) // relu à la fin de la session
  const next = news.unlocked[0]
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
          {skipped > 0 && (
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {skipped > 1
                ? `${skipped} images passées : demande autour de toi, elles te seront reproposées plus tard.`
                : 'Une image passée : demande autour de toi, elle te sera reproposée plus tard.'}
            </p>
          )}
          {gained > 0 && (
            <span className="animate-pop [animation-delay:250ms]">
              <Badge icon="star" label={`${gained} points d'expérience gagnés`}>
                +<CountUp to={gained} /> XP
              </Badge>
            </span>
          )}
        </div>
        {(news.completed.length > 0 || next) && (
          <div className="w-full max-w-md flex flex-col items-center gap-gutter-xs p-gutter-md rounded-xl bg-primary-soft text-on-primary-soft animate-pop [animation-delay:320ms]">
            {news.completed.map((s) => (
              <p key={s.category.key} className="font-title text-title-md">
                Catégorie « {s.category.name} » terminée !
              </p>
            ))}
            {next && (
              <p className="font-body text-body-md flex items-center gap-gutter-xs">
                <Icon name="star" size={16} className="shrink-0" /> Nouvelle catégorie débloquée : « {next.category.name} »
              </p>
            )}
          </div>
        )}
        {daily && (
          <div className="w-full max-w-md flex flex-col gap-gutter-md p-gutter-md rounded-xl bg-surface-container border border-outline animate-rise [animation-delay:240ms]">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-on-surface">Série en cours</span>
              <StreakBadge streak={daily.streak} />
            </div>
            <DailyQuests quests={daily.quests} compact />
          </div>
        )}
      </div>
      <div className="w-full flex flex-col gap-gutter-sm lg:max-w-md lg:mx-auto">
        {next ? (
          <PrimaryButton onClick={() => navigate(`/defi?categorie=${next.category.key}`)} icon="arrow_forward" fullWidth>
            Jouer : {next.category.name}
          </PrimaryButton>
        ) : (
          <PrimaryButton onClick={onReplay} icon="refresh" fullWidth>
            Continuer
          </PrimaryButton>
        )}
        <SecondaryButton variant="soft" to="/valider" icon="hearing" fullWidth>
          {GUARDIAN_NAME} : écoute un autre joueur (+{GUARDIAN_XP.decisive} XP)
        </SecondaryButton>
        <SecondaryButton variant="ghost" to="/collection" fullWidth>
          Voir mon parcours
        </SecondaryButton>
        <SecondaryButton variant="ghost" to="/accueil" fullWidth>
          Retour à l'accueil
        </SecondaryButton>
      </div>
    </StitchShell>
  )
}
