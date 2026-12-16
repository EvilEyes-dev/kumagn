import { useState } from 'react'
import { ConceptImage } from '../../stitch/ConceptImage'
import { Icon, type IconName } from '../../stitch/Icon'
import { ProgressBar, StatusChip, type ChipTone } from '../../stitch/Indicators'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { ChooseLanguageCard } from '../home/HomeCards'
import { useCollection, type CollectionWord, type WordState } from './useCollection'

/**
 * Collection (/collection), maquettes collection_linguistique(_desktop).html.
 * Grille de 2 colonnes en mobile, 3 en desktop : une carte par image (concept),
 * avec l'état de mes réponses vocales. Écart assumé : filtre « Enregistrés »
 * au lieu de « Maîtrisés » (notion absente du serveur).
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
  retry: { label: 'À réessayer', tone: 'neutral', icon: 'refresh' },
}

export default function CollectionPage() {
  const { state, reload } = useCollection()
  const [filter, setFilter] = useState<Filter>('all')
  const words = state.status === 'ready' ? state.words : []
  const recorded = words.filter((w) => w.state !== 'undiscovered').length
  const shown = words.filter((w) =>
    filter === 'all' ? true : filter === 'recorded' ? w.state !== 'undiscovered' : w.state === 'undiscovered',
  )

  return (
    <StitchShell>
      <header className="flex flex-col gap-gutter-sm lg:gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Collection</h1>
          {state.status === 'ready' && (
            <span className="inline-flex items-center px-3 py-1 lg:px-3.5 lg:py-1.5 rounded-full bg-primary-soft text-on-primary-soft font-body text-label-sm tabular-nums">
              {recorded} / {words.length} images
            </span>
          )}
        </div>
        {state.status === 'ready' && <ProgressBar value={recorded} max={words.length} label="Images enregistrées" />}
      </header>

      {state.status === 'loading' && <Loading label="Chargement de ta collection…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
      {state.status === 'no_language' && <ChooseLanguageCard />}

      {state.status === 'ready' && (
        <>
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
              {filter === 'recorded' ? 'Aucune image enregistrée pour le moment. Relève un défi pour commencer !' : 'Tu as déjà enregistré toutes les images.'}
            </p>
          ) : (
            <ul aria-label="Images de ta collection" className="grid grid-cols-2 lg:grid-cols-3 items-stretch gap-gutter-md lg:gap-gutter-lg">
              {shown.map((w) => (
                <WordCard key={w.challenge.id} word={w} />
              ))}
            </ul>
          )}
        </>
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
