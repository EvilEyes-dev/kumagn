import { useState } from 'react'
import { Link } from 'react-router'
import { PrimaryButton } from '../../stitch/Buttons'
import { ConceptImage } from '../../stitch/ConceptImage'
import { CountUp } from '../../stitch/CountUp'
import { Icon } from '../../stitch/Icon'
import { ProgressBar, XpBar } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { toKemoStage } from '../../stitch/kemoStage'
import { currentStep, type JourneyStep } from '../journey/journey'
import { DailyQuests } from '../streak/DailyQuests'
import type { Daily } from '../streak/useStreak'
import { GUARDIAN_NAME, GUARDIAN_XP } from '../review/guardian'
import { kemoMessages, nextStep } from './homeMessage'
import type { ActiveLanguage } from './useHomeData'

const CARD = 'w-full bg-surface-container text-on-surface-container rounded-xl border border-outline shadow-sm'

/**
 * Kémo, vivant : il parle (message selon la situation du joueur) et saute quand
 * on le touche, en passant au message suivant. Son stade et l'XP vers le stade
 * suivant, avec l'équivalent en images à nommer (+10 XP par réponse).
 */
export function KemoHero({ active, daily }: { active: ActiveLanguage; daily: Daily | null }) {
  const { progress, stage, nextStage } = active
  const stageLabel = stage?.label ?? `stade ${progress.companionStage}`
  const messages = kemoMessages(active, daily)
  const [turn, setTurn] = useState(0)
  const message = messages[turn % messages.length] ?? ''
  const missing = progress.nextStageXp === null ? 0 : progress.nextStageXp - progress.xp
  return (
    <section aria-label="Ton compagnon Kémo" className={`${CARD} h-full p-gutter-lg lg:p-gutter-xl flex flex-col items-center text-center gap-gutter-md`}>
      <div className="flex-1 flex flex-col items-center justify-center gap-gutter-md">
        <p
          key={turn}
          role="status"
          className="relative max-w-sm px-gutter-md py-gutter-sm rounded-2xl bg-accent-soft text-on-surface font-body text-body-md text-pretty animate-pop after:content-[''] after:absolute after:left-1/2 after:-bottom-2 after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-accent-soft after:border-b-0"
        >
          {message}
        </p>
        <button
          type="button"
          onClick={() => setTurn((n) => n + 1)}
          aria-label="Toucher Kémo pour qu'il te parle"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
        >
          <span key={turn} className={`block ${turn === 0 ? 'animate-float' : 'animate-hop'}`}>
            <Kemo pose={toKemoStage(progress.companionStage)} size="hero" stageLabel={stageLabel} />
          </span>
        </button>
      </div>
      <div className="w-full flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link to="/compagnon" className="font-title text-title-md lg:font-headline lg:text-headline-md text-on-surface hover:text-primary">
            Kémo · {stageLabel}
          </Link>
          <span className="font-body text-label-sm lg:text-body-md text-on-surface-variant tabular-nums">
            <CountUp to={progress.xp} /> {progress.nextStageXp === null ? 'XP' : `/ ${progress.nextStageXp} XP`}
          </span>
        </div>
        <XpBar
          xp={progress.xp}
          nextStageXp={progress.nextStageXp}
          showNumbers={false}
          label={nextStage ? `Progression vers le stade ${nextStage.label}` : 'Dernier stade atteint'}
        />
        <p className="font-body text-label-sm lg:text-body-md text-on-surface-variant text-left">
          {nextStage
            ? `Encore ${missing} XP avant « ${nextStage.label} », environ ${Math.ceil(missing / 10)} image${Math.ceil(missing / 10) > 1 ? 's' : ''} à nommer.`
            : 'Kémo a atteint son dernier stade. Continue à faire entendre ta voix !'}
        </p>
      </div>
    </section>
  )
}

/** Le parcours : catégorie en cours, ses images (envoyées en couleur), ce qu'il reste avant le déblocage. */
export function JourneyCard({ active }: { active: ActiveLanguage }) {
  const { journey, recorded } = active
  const step = currentStep(journey)
  const playable = journey.filter((s) => s.status !== 'soon')
  const doneCount = journey.filter((s) => s.status === 'done').length
  const totalImages = journey.reduce((n, s) => n + s.challenges.length, 0)
  const sentImages = journey.reduce((n, s) => n + s.recorded, 0)
  const language = active.progress.languageName.toLowerCase()

  if (!step) {
    return (
      <article className={`${CARD} h-full p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md`}>
        <span className="font-body text-label-sm text-primary">Ton parcours</span>
        <h2 className="font-headline text-headline-md text-on-surface">Parcours terminé, bravo !</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Tu as nommé les {totalImages} images en {language}. De nouvelles catégories arrivent bientôt.
        </p>
        <PrimaryButton to="/defi" icon="refresh" fullWidth>
          Rejouer mes images
        </PrimaryButton>
      </article>
    )
  }

  const left = step.challenges.length - step.recorded
  const toUnlock = step.required - step.recorded
  const next = nextStep(journey, step)
  const plural = (n: number) => `${n} image${n > 1 ? 's' : ''}`
  const rank = playable.indexOf(step) + 1
  return (
    <article className={`${CARD} h-full p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md`}>
      <header className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm text-primary">
            Ton parcours · catégorie {rank} sur {playable.length}
          </span>
          <h2 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">{step.category.name}</h2>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            {next && toUnlock > 0
              ? `Plus que ${plural(toUnlock)} à nommer en ${language} pour débloquer « ${next.category.name} ».`
              : next
                ? `« ${next.category.name} » est débloquée ! Il te reste ${plural(left)} pour compléter cette catégorie.`
                : `Plus que ${plural(left)} à nommer en ${language} pour terminer le parcours.`}
          </p>
        </div>
        <span className="inline-flex items-center justify-center w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-accent-soft shrink-0">
          <Icon name="mic" size={24} filled className="text-warning" />
        </span>
      </header>

      <ImageStrip step={step} recorded={recorded} />

      <div className="flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm font-body text-label-sm text-on-surface-variant tabular-nums">
          <span>Cette catégorie</span>
          <span>
            {step.recorded} / {step.challenges.length}
          </span>
        </div>
        <ProgressBar value={step.recorded} max={step.challenges.length} label={`Progression : ${step.category.name}`} />
        <p className="font-body text-label-sm text-on-surface-variant tabular-nums">
          Collection : {sentImages} / {totalImages} images · {doneCount} catégorie{doneCount > 1 ? 's' : ''} terminée
          {doneCount > 1 ? 's' : ''}
        </p>
      </div>

      <div className="mt-auto flex flex-col gap-gutter-md">
        <PrimaryButton to={`/defi?categorie=${step.category.key}`} icon="play" fullWidth>
          {step.recorded === 0 ? `Commencer « ${step.category.name} »` : `Continuer « ${step.category.name} »`}
        </PrimaryButton>
        {next && next.status === 'locked' && (
          <Link
            to="/collection"
            className="flex items-center gap-gutter-sm p-gutter-sm rounded-lg bg-surface-container-low text-on-surface-variant font-body text-label-sm hover:text-on-surface"
          >
            <Icon name="lock" size={16} className="shrink-0" />
            <span className="flex-1">Ensuite : « {next.category.name} » · {next.challenges.length} images à découvrir</span>
            <Icon name="chevron_right" size={16} className="shrink-0" />
          </Link>
        )}
      </div>
    </article>
  )
}

/** Les images de la catégorie : en couleur avec une coche si envoyées, grisées sinon. */
function ImageStrip({ step, recorded }: { step: JourneyStep; recorded: ReadonlySet<string> }) {
  return (
    <ul aria-label={`Images : ${step.category.name}`} className="flex flex-wrap gap-gutter-sm">
      {step.challenges.map((c, index) => {
        const sent = recorded.has(c.id)
        return (
          <li key={c.id} className="relative animate-pop" style={{ animationDelay: `${150 + index * 60}ms` }}>
            <span className={`block ${sent ? '' : 'grayscale opacity-50'}`}>
              <ConceptImage imagePath={c.imagePath} gloss={c.gloss} size="mini" />
            </span>
            {sent && (
              <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center border-2 border-surface-container">
                <Icon name="check" size={12} />
              </span>
            )}
            <span className="sr-only">{sent ? `${c.gloss} : envoyée` : `${c.gloss} : à nommer`}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** Objectifs du jour et série. */
export function QuestsCard({ daily }: { daily: Daily | null }) {
  return (
    <section aria-labelledby="objectifs" className={`${CARD} h-full p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md`}>
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id="objectifs" className="font-title text-title-md lg:font-headline lg:text-headline-md text-on-surface">
          Objectifs du jour
        </h2>
        {daily && (
          <span className="inline-flex items-center gap-1 font-body text-label-sm text-on-surface-variant">
            <Icon name="flame" size={16} filled className={daily.streak.days > 0 ? 'text-warning' : ''} />
            {daily.streak.days > 0
              ? `Série : ${daily.streak.days} jour${daily.streak.days > 1 ? 's' : ''}`
              : 'Lance ta série aujourd’hui'}
          </span>
        )}
      </div>
      {daily ? (
        <DailyQuests quests={daily.quests} />
      ) : (
        <p className="font-body text-body-md text-on-surface-variant">Chargement de tes objectifs…</p>
      )}
    </section>
  )
}

/**
 * Gardien des voix : écouter les réponses des autres joueurs et les confirmer.
 * Mise en avant (pas une option discrète) : c'est ce qui fait avancer la
 * validation de la langue. Gains d'XP du serveur (voir review/guardian.ts).
 */
export function GuardianCard({ daily }: { daily: Daily | null }) {
  const quest = daily?.quests.find((q) => q.key === 'review')
  return (
    <article className={`${CARD} h-full p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md overflow-hidden relative`}>
      <div className="flex items-start gap-gutter-md">
        <span className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 animate-pop">
          <Icon name="hearing" size={26} />
        </span>
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <span className="font-body text-label-sm text-primary">Ta mission pour la communauté</span>
          <h2 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">{GUARDIAN_NAME}</h2>
        </div>
      </div>
      <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">
        D’autres joueurs attendent ton oreille. Écoute leur réponse et dis si elle nomme bien l’image : ton avis aide
        les linguistes à valider notre langue.
      </p>
      <div className="flex flex-wrap gap-gutter-xs">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent-soft text-on-surface font-body text-label-sm">
          <Icon name="star" size={14} filled className="text-warning" /> +{GUARDIAN_XP.decisive} XP par avis
        </span>
        {quest && (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-body text-label-sm tabular-nums ${
              quest.done >= quest.target ? 'bg-primary-soft text-on-primary-soft' : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <Icon name={quest.done >= quest.target ? 'check_circle' : 'schedule'} size={14} />
            Aujourd’hui : {quest.done} / {quest.target} voix
          </span>
        )}
      </div>
      <div className="mt-auto">
        <PrimaryButton to="/valider" icon="hearing" fullWidth>
          Écouter une voix
        </PrimaryButton>
      </div>
    </article>
  )
}

/** Aucune langue cible choisie : rien n'est imposé, on invite à choisir. */
export function ChooseLanguageCard() {
  return (
    <article className={`${CARD} p-gutter-lg lg:p-gutter-xl flex flex-col items-center text-center gap-gutter-md`}>
      <Kemo pose={1} size="md" />
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">Choisis la langue à découvrir</h2>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Kémo t'accompagnera et grandira avec chacun de tes progrès.
        </p>
      </div>
      <PrimaryButton to="/langue" icon="arrow_forward" iconPosition="end">
        Choisir ma langue
      </PrimaryButton>
    </article>
  )
}
