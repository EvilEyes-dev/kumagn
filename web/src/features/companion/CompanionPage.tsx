import type { CompanionStage } from '../../services/progress'
import { PrimaryButton } from '../../stitch/Buttons'
import { Badge, XpBar } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { toKemoStage } from '../../stitch/kemoStage'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { ChooseLanguageCard } from '../home/HomeCards'
import { useHomeData, type ActiveLanguage } from '../home/useHomeData'

const CARD = 'bg-surface-container text-on-surface-container rounded-xl border border-outline shadow-sm'

/**
 * Évolution du compagnon (/compagnon), maquettes volution_du_compagnon(_desktop).html.
 * Stades, libellés et seuils viennent du serveur (0, 100, 300 XP). Écarts
 * assumés : pas de « niveau » (notion absente du serveur).
 */
export default function CompanionPage() {
  const { state, reload } = useHomeData()
  const active = state.status === 'ready' ? state.active : null
  return (
    <StitchShell bottomNav={false} width="5xl">
      <TopBar
        back={{ to: '/accueil', label: "Revenir à l'accueil" }}
        title="Mon compagnon"
        right={
          active ? (
            <Badge icon="star" label={`${active.progress.xp} points d'expérience`}>
              {active.progress.xp} XP
            </Badge>
          ) : undefined
        }
      />
      {state.status === 'loading' && <Loading label="Kémo arrive…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
      {state.status === 'ready' && (active ? <Evolution active={active} /> : <ChooseLanguageCard />)}
    </StitchShell>
  )
}

function Evolution({ active }: { active: ActiveLanguage }) {
  const { progress, stage, nextStage, stages } = active
  const remaining = progress.nextStageXp === null ? 0 : progress.nextStageXp - progress.xp
  const quote = nextStage
    ? `« Chaque mot que tu prononces me donne des forces ! Plus que ${remaining} XP. »`
    : '« Grâce à toi, j’ai atteint mon dernier stade ! »'

  const progressBlock = (
    <div className="w-full flex flex-col gap-gutter-sm text-left">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-label-sm lg:font-title lg:text-title-md text-on-surface-variant lg:text-on-surface">
          {nextStage ? `Prochaine évolution : ${nextStage.label}` : 'Dernier stade atteint'}
        </span>
        <span className="font-body text-label-sm lg:text-body-md text-on-surface tabular-nums whitespace-nowrap">
          {progress.nextStageXp === null ? `${progress.xp} XP` : `${progress.xp} / ${progress.nextStageXp} XP`}
        </span>
      </div>
      <XpBar
        xp={progress.xp}
        nextStageXp={progress.nextStageXp}
        showNumbers={false}
        label={nextStage ? `Progression vers le stade ${nextStage.label}` : 'Dernier stade atteint'}
      />
    </div>
  )

  return (
    <div className="flex-1 grid gap-gutter-lg lg:grid-cols-12 lg:items-center lg:gap-gutter-xl">
      <section aria-label="Kémo" className={`${CARD} p-gutter-lg lg:p-gutter-xl lg:col-span-6 flex flex-col items-center text-center gap-gutter-md`}>
        <span className="px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft font-body text-label-sm">
          Stade {progress.companionStage} · {stage?.label ?? ''}
        </span>
        <Kemo pose={toKemoStage(progress.companionStage)} size="portrait" stageLabel={stage?.label ?? ''} />
        <h2 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface">Kémo</h2>
        <div className="w-full lg:hidden">{progressBlock}</div>
        <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">{quote}</p>
      </section>

      <section aria-label="Évolutions de Kémo" className="lg:col-span-6 flex flex-col gap-gutter-lg">
        <div className={`${CARD} hidden lg:flex p-gutter-lg`}>{progressBlock}</div>
        <div className="flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-surface">Ses évolutions</h2>
          <ul className="grid grid-cols-3 items-stretch gap-gutter-sm lg:gap-gutter-md">
            {stages.map((s) => (
              <StageCard key={s.stage} stage={s} current={progress.companionStage} />
            ))}
          </ul>
        </div>
        <PrimaryButton to="/defi" icon="mic" fullWidth>
          Faire grandir Kémo
        </PrimaryButton>
      </section>
    </div>
  )
}

function StageCard({ stage, current }: { stage: CompanionStage; current: number }) {
  const isCurrent = stage.stage === current
  const reached = stage.stage < current
  const future = stage.stage > current
  return (
    <li
      aria-current={isCurrent ? 'step' : undefined}
      className={`h-full rounded-xl p-gutter-sm lg:p-gutter-md flex flex-col items-center text-center gap-gutter-xs ${
        isCurrent ? 'bg-surface-container border-2 border-primary' : future ? 'bg-surface-container-low border border-outline' : 'bg-surface-container border border-outline'
      }`}
    >
      <span className={future ? 'opacity-70' : ''}>
        <Kemo pose={toKemoStage(stage.stage)} size="sm" stageLabel={stage.label} />
      </span>
      <span className="font-body text-label-sm lg:text-body-md text-on-surface">{stage.label}</span>
      <span className={`font-body text-label-sm tabular-nums ${isCurrent || reached ? 'text-primary' : 'text-on-surface-variant'}`}>
        {isCurrent ? 'Actuel' : reached ? 'Atteint' : `${stage.minXp} XP`}
      </span>
    </li>
  )
}
