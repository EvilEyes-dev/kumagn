import { Link } from 'react-router'
import { PrimaryButton } from '../../stitch/Buttons'
import { CardLink } from '../../stitch/Card'
import { Icon } from '../../stitch/Icon'
import { XpBar } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { toKemoStage } from '../../stitch/kemoStage'
import { DailyGoal } from '../streak/StreakBadge'
import type { Streak } from '../streak/streak'
import type { ActiveLanguage } from './useHomeData'

const CARD = 'w-full bg-surface-container text-on-surface-container rounded-xl border border-outline shadow-sm'

/** Kémo, son stade et sa progression (lien vers l'évolution du compagnon). */
export function KemoCard({ active }: { active: ActiveLanguage }) {
  const { progress, stage, nextStage } = active
  const stageLabel = stage?.label ?? `stade ${progress.companionStage}`
  return (
    <section aria-label="Ton compagnon Kémo">
      <Link
        to="/compagnon"
        className={`${CARD} block p-gutter-lg lg:p-gutter-xl hover:border-primary transition-colors duration-state-change ease-state-change`}
      >
        <div className="flex flex-col items-center text-center gap-gutter-md lg:gap-gutter-lg">
          <span className="animate-float">
            <Kemo pose={toKemoStage(progress.companionStage)} size="hero" stageLabel={stageLabel} />
          </span>
          <div className="w-full flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-title text-title-md lg:font-headline lg:text-headline-md text-on-surface">
                Kémo · {stageLabel}
              </span>
              <span className="font-body text-label-sm lg:text-body-md text-on-surface-variant tabular-nums">
                {progress.nextStageXp === null ? `${progress.xp} XP` : `${progress.xp} / ${progress.nextStageXp} XP`}
              </span>
            </div>
            <XpBar
              xp={progress.xp}
              nextStageXp={progress.nextStageXp}
              showNumbers={false}
              label={nextStage ? `Progression vers le stade ${nextStage.label}` : 'Dernier stade atteint'}
            />
            <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty pt-gutter-xs">
              « Chaque voix fait grandir notre langue. »
            </p>
          </div>
        </div>
      </Link>
    </section>
  )
}

/** Défi principal : nommer des images à voix haute. Les montants d'XP restent côté serveur. */
export function ChallengeCard({ active, streak }: { active: ActiveLanguage; streak: Streak | null }) {
  const { progress, nextStage } = active
  const language = progress.languageName.toLowerCase()
  const hint =
    nextStage && progress.nextStageXp !== null
      ? `Encore ${progress.nextStageXp - progress.xp} XP avant le stade ${nextStage.label}.`
      : 'Kémo a atteint son dernier stade. Continue à faire entendre ta voix.'
  return (
    <article className={`${CARD} p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md lg:gap-gutter-lg`}>
      <header className="flex items-start justify-between gap-gutter-sm lg:gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm text-primary">
            {active.step ? `Catégorie « ${active.step.name} » · ${active.step.recorded} / ${active.step.total}` : 'Parcours terminé · rejoue tes images'}
          </span>
          <h2 className="font-headline text-headline-md lg:text-headline-lg text-on-surface">Dis ce que tu vois en {language}</h2>
          <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant">{hint}</p>
        </div>
        <span className="inline-flex items-center justify-center w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-accent-soft shrink-0">
          <Icon name="mic" size={24} filled className="text-warning" />
        </span>
      </header>
      {streak && <DailyGoal streak={streak} />}
      <PrimaryButton to="/defi" icon="play" fullWidth>
        Commencer à jouer
      </PrimaryButton>
    </article>
  )
}

/** Participation à la communauté : écouter et évaluer des prononciations. */
export function CommunityCard() {
  return (
    <CardLink
      to="/valider"
      icon="hearing"
      title="Vérifier une prononciation"
      description="Mission facultative · aide la communauté"
    />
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
