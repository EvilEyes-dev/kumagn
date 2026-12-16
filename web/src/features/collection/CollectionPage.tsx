import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ConceptImage } from '../../stitch/ConceptImage'
import { Icon, type IconName } from '../../stitch/Icon'
import { ProgressBar, StatusChip, type ChipTone } from '../../stitch/Indicators'
import { PrimaryButton } from '../../stitch/Buttons'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { ChooseLanguageCard } from '../home/HomeCards'
import { isPlayable, type JourneyStep } from '../journey/journey'
import { useCollection, type CollectionWord, type WordState } from './useCollection'

/**
 * Collection, organisée en parcours de catégories.
 *   /collection              les catégories dans l'ordre ; une catégorie s'ouvre
 *                            quand la précédente compte 5 images envoyées sur 6 ;
 *   /collection/:categorie   les images d'une catégorie ouverte (maquettes
 *                            collection_linguistique(_desktop).html) et « Jouer ».
 * Écart assumé : filtre « Enregistrés » au lieu de « Maîtrisés » (notion absente du serveur).
 */
type Filter = 'all' | 'recorded' | 'undiscovered'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tous' },
  { value: 'recorded', label: 'Enregistrés' },
  { value: 'undiscovered', label: 'À découvrir' },
]

const CHIPS: Record<Exclude<WordState, 'undiscovered'>, { label: string; tone: ChipTone; icon: IconName }> = {
  validated: { label: 'Validé', tone: 'success', icon: 'check_circle' },
  pending: { label: 'En validation', tone: 'warning', icon: 'schedule' },
  unshared: { label: 'Non partagée', tone: 'neutral', icon: 'lock' },
  retry: { label: 'À réessayer', tone: 'neutral', icon: 'refresh' },
}

export default function CollectionPage() {
  const { state, reload } = useCollection()
  const { categorie } = useParams()

  if (state.status !== 'ready') {
    return (
      <StitchShell>
        <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Collection</h1>
        {state.status === 'loading' && <Loading label="Chargement de ta collection…" />}
        {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
        {state.status === 'no_language' && <ChooseLanguageCard />}
      </StitchShell>
    )
  }
  const states = new Map(state.words.map((w) => [w.challenge.id, w.state]))
  if (categorie === undefined) return <JourneyView journey={state.journey} words={state.words} />
  const step = state.journey.find((s) => s.category.key === categorie)
  return <CategoryView step={step} states={states} />
}

/** « 1 image », « 5 images ». */
const images = (n: number) => `${n} image${n > 1 ? 's' : ''}`

/** Bandeau : des réponses que personne ne peut écouter (non partagées). */
function UnsharedNotice() {
  return (
    <Link
      to="/profil"
      className="flex items-center justify-between gap-gutter-md p-gutter-md rounded-xl bg-surface-container border border-outline hover:border-primary transition-colors duration-state-change ease-state-change"
    >
      <span className="flex items-center gap-gutter-sm">
        <Icon name="lock" size={20} className="text-on-surface-variant shrink-0" />
        <span className="font-body text-body-md text-on-surface text-pretty">
          Certaines réponses ne sont pas partagées : personne ne peut les valider. Tu peux les partager depuis ton profil.
        </span>
      </span>
      <Icon name="chevron_right" size={20} className="text-primary shrink-0" />
    </Link>
  )
}

function JourneyView({ journey, words }: { journey: JourneyStep[]; words: CollectionWord[] }) {
  const total = journey.reduce((n, s) => n + s.challenges.length, 0)
  const recorded = journey.reduce((n, s) => n + s.recorded, 0)
  return (
    <StitchShell>
      <header className="flex flex-col gap-gutter-sm lg:gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Collection</h1>
          <span className="inline-flex items-center px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-body text-label-sm tabular-nums">
            {recorded} / {total} images
          </span>
        </div>
        <ProgressBar value={recorded} max={total} label="Images envoyées" />
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Nomme 5 images sur 6 d'une catégorie pour débloquer la suivante.
        </p>
      </header>
      {words.some((w) => w.state === 'unshared') && <UnsharedNotice />}
      <ol aria-label="Parcours des catégories" className="grid gap-gutter-md lg:grid-cols-2 lg:gap-gutter-lg">
        {journey.map((step, index) => (
          <li key={step.category.key} className="animate-rise" style={{ animationDelay: `${index * 60}ms` }}>
            <StepCard step={step} rank={index + 1} blocker={journey.find((s) => s.category.key === step.lockedBy?.key) ?? null} />
          </li>
        ))}
      </ol>
    </StitchShell>
  )
}

const STEP_CHIP: Record<JourneyStep['status'], { label: string; tone: ChipTone; icon: IconName }> = {
  done: { label: 'Terminée', tone: 'success', icon: 'check_circle' },
  open: { label: 'En cours', tone: 'primary', icon: 'play_circle' },
  locked: { label: 'Verrouillée', tone: 'neutral', icon: 'lock' },
  soon: { label: 'Bientôt', tone: 'neutral', icon: 'schedule' },
}

function StepCard({ step, rank, blocker }: { step: JourneyStep; rank: number; blocker: JourneyStep | null }) {
  const playable = isPlayable(step)
  const cover = step.challenges[0]
  const chip = STEP_CHIP[step.status]
  const content = (
    <>
      <div className={`relative shrink-0 ${playable ? '' : 'grayscale opacity-60'}`}>
        {cover ? (
          <ConceptImage imagePath={cover.imagePath} gloss={cover.gloss} size="thumb" />
        ) : (
          <span className="w-20 h-20 lg:w-24 lg:h-24 rounded-xl bg-surface-container-low border border-outline flex items-center justify-center">
            <Icon name="schedule" size={28} className="text-on-surface-variant" />
          </span>
        )}
        <span
          className={`absolute -top-2 -left-2 w-7 h-7 rounded-full flex items-center justify-center font-body text-label-sm tabular-nums border-2 border-surface-container ${
            playable ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant'
          }`}
          aria-hidden="true"
        >
          {step.status === 'locked' ? <Icon name="lock" size={14} /> : rank}
        </span>
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
        <span className="font-title text-title-md text-on-surface">{step.category.name}</span>
        {step.status === 'soon' ? (
          <span className="font-body text-label-sm text-on-surface-variant">De nouvelles images arrivent bientôt.</span>
        ) : step.status === 'locked' ? (
          <span className="font-body text-label-sm text-on-surface-variant text-pretty">
            {blocker
              ? `Nomme encore ${images(blocker.required - blocker.recorded)} de « ${blocker.category.name} » pour débloquer`
              : 'Verrouillée'}{' '}
            · {images(step.challenges.length)}
          </span>
        ) : (
          <>
            <span className="font-body text-label-sm text-on-surface-variant tabular-nums">
              {step.recorded} / {images(step.challenges.length)}
            </span>
            <ProgressBar value={step.recorded} max={step.challenges.length} label={`Progression : ${step.category.name}`} />
          </>
        )}
        <span className="mt-1">
          <StatusChip tone={chip.tone} icon={chip.icon}>
            {chip.label}
          </StatusChip>
        </span>
      </div>
      {playable && <Icon name="chevron_right" size={22} className="text-primary shrink-0" />}
    </>
  )
  const box = 'h-full flex items-center gap-gutter-md p-gutter-md lg:p-gutter-lg rounded-xl border shadow-sm'
  return playable ? (
    <Link
      to={`/collection/${step.category.key}`}
      className={`${box} ${step.status === 'open' ? 'bg-surface-container border-primary' : 'bg-surface-container border-outline'} hover:border-primary transition-colors duration-state-change ease-state-change`}
    >
      {content}
    </Link>
  ) : (
    <div className={`${box} bg-surface-container-low border-outline`} aria-disabled="true">
      {content}
    </div>
  )
}

function CategoryView({ step, states }: { step: JourneyStep | undefined; states: Map<string, WordState> }) {
  const [filter, setFilter] = useState<Filter>('all')
  const back = { to: '/collection', label: 'Revenir à la collection' }
  if (!step || !isPlayable(step)) {
    return (
      <StitchShell>
        <TopBar back={back} title="Collection" />
        <EmptyState
          icon="lock"
          title={step ? `« ${step.category.name} » n'est pas encore ouverte` : 'Catégorie introuvable'}
          action={
            <PrimaryButton to="/collection" icon="arrow_back">
              Voir le parcours
            </PrimaryButton>
          }
        >
          {step?.status === 'locked'
            ? `Avance d'abord dans « ${step.lockedBy?.name} » : nomme 5 images sur 6 pour débloquer celle-ci.`
            : step?.status === 'soon'
              ? 'De nouvelles images arrivent bientôt dans cette catégorie.'
              : "Cette catégorie n'existe pas."}
        </EmptyState>
      </StitchShell>
    )
  }
  const words = step.challenges.map((challenge) => ({ challenge, state: states.get(challenge.id) ?? 'undiscovered' }))
  const shown = words.filter((w) =>
    filter === 'all' ? true : filter === 'recorded' ? w.state !== 'undiscovered' : w.state === 'undiscovered',
  )
  return (
    <StitchShell>
      <TopBar back={back} title="Collection" />
      <header className="flex flex-col gap-gutter-sm lg:gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">{step.category.name}</h1>
          <span className="inline-flex items-center px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-body text-label-sm tabular-nums">
            {step.recorded} / {images(step.challenges.length)}
          </span>
        </div>
        <ProgressBar value={step.recorded} max={step.challenges.length} label={`Progression : ${step.category.name}`} />
        <div className="lg:self-start">
          <PrimaryButton to={`/defi?categorie=${step.category.key}`} icon="mic" fullWidth>
            {step.status === 'done' ? 'Rejouer cette catégorie' : 'Jouer cette catégorie'}
          </PrimaryButton>
        </div>
      </header>
      <div role="group" aria-label="Filtrer les images" className="self-start inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-1.5 lg:px-5 lg:py-2 rounded-full font-body text-label-sm transition-colors duration-state-change ease-state-change ${
              filter === f.value ? 'bg-surface-container text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">
          {filter === 'recorded' ? 'Aucune image envoyée dans cette catégorie pour le moment.' : 'Tu as déjà nommé toutes les images de cette catégorie.'}
        </p>
      ) : (
        <ul aria-label={`Images : ${step.category.name}`} className="grid grid-cols-2 lg:grid-cols-3 items-stretch gap-gutter-md lg:gap-gutter-lg">
          {shown.map((w) => (
            <WordCard key={w.challenge.id} word={w} />
          ))}
        </ul>
      )}
    </StitchShell>
  )
}

function WordCard({ word }: { word: CollectionWord }) {
  const { challenge, state } = word
  const undiscovered = state === 'undiscovered'
  return (
    <li
      className={`h-full rounded-xl border border-outline p-gutter-md lg:p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm lg:gap-gutter-md ${
        undiscovered ? 'bg-surface-container-low' : 'bg-surface-container'
      }`}
    >
      <div className={undiscovered ? 'opacity-60' : ''}>
        <ConceptImage imagePath={challenge.imagePath} gloss={challenge.gloss} size="sm" />
      </div>
      <h2 className="font-title text-title-md lg:font-headline lg:text-headline-md text-on-surface break-words">{challenge.gloss}</h2>
      <div>
        {undiscovered ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container border border-outline text-on-surface-variant">
            <Icon name="lock" size={14} />
            <span className="font-body text-label-sm">À découvrir</span>
          </span>
        ) : (
          <StatusChip tone={CHIPS[state].tone} icon={CHIPS[state].icon}>
            {CHIPS[state].label}
          </StatusChip>
        )}
      </div>
    </li>
  )
}
