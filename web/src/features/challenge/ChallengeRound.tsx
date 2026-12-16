import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { Challenge } from '../../services/challenges'
import type { CompanionStage } from '../../services/progress'
import { CountUp } from '../../stitch/CountUp'
import { ServiceError } from '../../services/errors'
import { AudioButton } from '../../stitch/AudioButton'
import { IconButton, PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { ConceptImage } from '../../stitch/ConceptImage'
import { Icon } from '../../stitch/Icon'
import { Badge, XpBar } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { toKemoStage } from '../../stitch/kemoStage'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { MicButton } from '../../stitch/MicButton'
import { ErrorNotice } from '../../stitch/States'
import { audienceText, type Audience } from './audience'
import { useTake } from './useTake'

/**
 * Un mot de la session. Maquettes : d_fi_de_prononciation (prononcer) puis
 * r_sultat_de_l_enregistrement (réécouter, puis remerciement).
 */
export function ChallengeRound({
  challenge,
  index,
  total,
  languageCode,
  languageName,
  xpBefore,
  stages,
  audience,
  onSent,
  onNext,
  onSkip,
  onStop,
}: {
  challenge: Challenge
  index: number
  total: number
  languageCode: string
  /** Nom de la langue (ex. « Pular »), pour la consigne. */
  languageName: string
  xpBefore: number
  /** Stades de Kémo (seuils serveur). */
  stages: CompanionStage[]
  audience: Audience
  onSent: (xpAfter: number) => void
  onNext: () => void
  /** Le joueur ne connaît pas le mot : image suivante, sans enregistrement (elle reviendra plus tard). */
  onSkip: () => void
  onStop: () => void
}) {
  const { take, recorder, restart, send, sendError } = useTake(challenge.id, languageCode)
  const isLast = index + 1 >= total
  const stage = stageOf(stages, xpBefore)?.stage ?? 1

  if (take.step === 'review' || take.step === 'sending') {
    return (
      <RoundShell onStop={onStop}>
        <Centered>
          <Kemo pose={toKemoStage(stage)} size="md" />
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Écoute ta prise</h1>
            <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">
              Vérifie qu'on t'entend bien dire « {challenge.gloss} » en {languageName.toLowerCase()} avant de l'envoyer.
            </p>
          </div>
          <div className="w-full p-gutter-md rounded-xl bg-surface-container border border-outline">
            <AudioButton source={take.blob} label="Réécouter ta prise" />
          </div>
          {!take.precheck.ok && (
            <div role="alert" className="w-full flex items-start gap-gutter-sm p-gutter-md rounded-xl bg-warning-container text-on-warning-container text-left">
              <Icon name="info" size={20} className="text-warning shrink-0 mt-0.5" />
              <p className="font-body text-body-md">{take.precheck.problems.join(' ')} Recommence ta prise.</p>
            </div>
          )}
          <InfoBanner>{audienceText(audience, false)}</InfoBanner>
        </Centered>
        <Actions>
          {sendError !== null && <ErrorNotice error={sendError} />}
          <PrimaryButton
            onClick={() => void send()}
            disabled={!take.precheck.ok}
            busy={take.step === 'sending'}
            icon="arrow_forward"
            iconPosition="end"
            fullWidth
          >
            Envoyer ma voix
          </PrimaryButton>
          <SecondaryButton variant="outline" icon="refresh" onClick={restart} disabled={take.step === 'sending'} fullWidth>
            Recommencer
          </SecondaryButton>
          <SecondaryButton variant="ghost" onClick={onSkip} disabled={take.step === 'sending'} fullWidth>
            Passer cette image
          </SecondaryButton>
        </Actions>
      </RoundShell>
    )
  }

  if (take.step === 'sent') {
    const gained = take.xpAfter - xpBefore
    const before = stageOf(stages, xpBefore)
    const after = stageOf(stages, take.xpAfter)
    // Kémo grandit quand le seuil du stade suivant (serveur) vient d'être franchi.
    const grew = before !== null && after !== null && after.stage > before.stage
    return (
      <RoundShell
        onStop={onStop}
        right={
          gained > 0 ? (
            <span className="animate-pop [animation-delay:200ms]">
              <Badge icon="star" label={`${gained} points d'expérience gagnés`}>
                +<CountUp to={gained} /> XP
              </Badge>
            </span>
          ) : undefined
        }
      >
        <Centered>
          {grew && after ? (
            <span className="animate-pop">
              <Kemo pose={toKemoStage(after.stage)} size="hero" stageLabel={after.label} />
            </span>
          ) : (
            <span className="animate-hop">
              <Kemo pose="joie" size="hero" />
            </span>
          )}
          <div className="flex flex-col gap-gutter-xs animate-rise [animation-delay:120ms]">
            <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">
              {grew ? 'Kémo a grandi !' : 'Bien joué !'}
            </h1>
            <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">
              {grew && after
                ? `Grâce à ta voix, Kémo devient « ${after.label} ».`
                : `Kémo a adoré t'entendre dire « ${challenge.gloss} » en ${languageName.toLowerCase()}.`}
            </p>
          </div>
          <GrowingXpBar from={xpBefore} to={take.xpAfter} stages={stages} />
          <InfoBanner>{audienceText(audience, true)}</InfoBanner>
        </Centered>
        <Actions>
          <PrimaryButton
            onClick={() => {
              onSent(take.xpAfter)
              onNext()
            }}
            icon="arrow_forward"
            iconPosition="end"
            fullWidth
          >
            {isLast ? 'Terminer la session' : 'Image suivante'}
          </PrimaryButton>
          <SecondaryButton
            variant="ghost"
            onClick={() => {
              onSent(take.xpAfter)
              onStop()
            }}
            fullWidth
          >
            S'arrêter
          </SecondaryButton>
        </Actions>
      </RoundShell>
    )
  }

  // Prononcer : idle, enregistrement, vérification, échec de lecture
  const recording = recorder.state.kind === 'recording'
  const checking = take.step === 'checking'
  const micError = recorder.state.kind === 'error' ? recorder.state.message : take.step === 'failed' ? take.message : null
  return (
    <StitchShell bottomNav={false} width="2xl">
      <TopBar
        back={{ to: '/accueil', label: 'Quitter le défi' }}
        progress={{ value: index + 1, max: total, label: 'Progression de la session' }}
      />
      <h1 className="sr-only">Défi de prononciation, image {index + 1} sur {total}</h1>
      <div className="flex-1 flex flex-col justify-center">
        <Card as="section" label="Image à nommer" padding="lg" className="lg:p-gutter-xl">
          <div className="flex flex-col items-center text-center gap-gutter-md">
            <ConceptImage imagePath={challenge.imagePath} gloss={challenge.gloss} size="lg" />
            <p className="font-headline text-headline-md text-on-surface-variant">{challenge.gloss}</p>
          </div>
        </Card>
      </div>
      <div className="flex flex-col items-center gap-gutter-md pb-gutter-md text-center">
        <p aria-live="polite" className="font-body text-body-lg text-on-surface">
          {recording
            ? "Je t'écoute… appuie pour arrêter"
            : checking
              ? 'Vérification du son…'
              : `Dis-le en ${languageName.toLowerCase()}`}
        </p>
        <MicButton
          recording={recording}
          disabled={checking || recorder.state.kind === 'requesting'}
          onClick={() => (recording ? recorder.stop() : void recorder.start())}
        />
        <p className="font-body text-label-sm text-on-surface-variant">
          L'enregistrement s'arrête seul après {Math.round(recorder.maxMs / 1000)} secondes.
        </p>
        {micError && <ErrorNotice error={new ServiceError('invalid', micError)} onRetry={restart} />}
        <SecondaryButton variant="ghost" icon="arrow_forward" iconPosition="end" onClick={onSkip} disabled={recording || checking}>
          Je ne connais pas ce mot · Passer
        </SecondaryButton>
      </div>
    </StitchShell>
  )
}

function RoundShell({ children, onStop, right }: { children: ReactNode; onStop: () => void; right?: ReactNode }) {
  return (
    <StitchShell bottomNav={false} width="2xl">
      <header className="flex items-center justify-between gap-gutter-md">
        <IconButton icon="close" label="Quitter le défi" onClick={onStop} />
        {right}
      </header>
      {children}
    </StitchShell>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg">{children}</div>
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="w-full flex flex-col gap-gutter-sm lg:max-w-md lg:mx-auto">{children}</div>
}

function InfoBanner({ children }: { children: ReactNode }) {
  return (
    <div className="w-full flex items-start gap-gutter-sm p-gutter-md rounded-xl bg-primary-soft text-on-primary-soft text-left">
      <Icon name="groups" size={20} className="text-primary shrink-0 mt-0.5" />
      <p className="font-body text-body-md text-pretty">{children}</p>
    </div>
  )
}

/** Stade atteint pour une XP donnée (seuils serveur) ; null si inconnus. */
function stageOf(stages: CompanionStage[], xp: number): CompanionStage | null {
  let found: CompanionStage | null = null
  for (const s of stages) if (s.minXp <= xp && (!found || s.minXp > found.minXp)) found = s
  return found
}

/** Barre vers le stade suivant, qui avance de l'XP d'avant à l'XP d'après. */
function GrowingXpBar({ from, to, stages }: { from: number; to: number; stages: CompanionStage[] }) {
  const [xp, setXp] = useState(from)
  useEffect(() => {
    const t = window.setTimeout(() => setXp(to), 250)
    return () => window.clearTimeout(t)
  }, [to])
  const next = stages.filter((s) => s.minXp > to).sort((a, b) => a.minXp - b.minXp)[0] ?? null
  return (
    <div className="w-full max-w-md flex flex-col gap-gutter-xs text-left">
      <XpBar
        xp={xp}
        nextStageXp={next ? next.minXp : null}
        showNumbers={false}
        label={next ? `Progression vers le stade ${next.label}` : 'Dernier stade atteint'}
      />
      <span className="font-body text-label-sm text-on-surface-variant">
        {next ? `Encore ${next.minXp - to} XP avant « ${next.label} »` : 'Kémo a atteint son dernier stade'}
      </span>
    </div>
  )
}
