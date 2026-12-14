import { useMemo, useState } from 'react'
import type { Phrase } from '../../api/client'
import { Notice, PlayButton, Spinner, ValidationBadges } from '../../components/ui'
import { GROUP_LABELS, digitOf, displayFrench, groupOf, searchPhrases, type PhraseGroup } from '../../domain/phrases'
import { usePhrases } from './usePhrases'

// Pavé téléphonique : 1 2 3 / 4 5 6 / 7 8 9 / _ 0 _
const KEYPAD_ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, null, 0, null] as const

export function FrenchToSusu() {
  const phrases = usePhrases()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  if (phrases.kind === 'loading') return <Spinner label="Chargement du vocabulaire…" />
  if (phrases.kind === 'error') return <Notice tone="error">{phrases.message}</Notice>

  const list = phrases.data
  const selected = list.find((p) => p.id === selectedId) ?? null
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <section aria-labelledby="choose-title" className="min-w-0 space-y-7">
        <div>
          <h2 id="choose-title" className="font-susu text-2xl font-bold">
            Choisissez une expression française
          </h2>
          <SearchBox phrases={list} query={query} onQuery={setQuery} onPick={setSelectedId} />
        </div>
        <Keypad phrases={list} selectedId={selectedId} onPick={setSelectedId} />
        <PhraseGroups phrases={list} selectedId={selectedId} onPick={setSelectedId} />
      </section>

      <section aria-live="polite" aria-labelledby="susu-title" className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <h2 id="susu-title" className="sr-only">
          Équivalent soussou
        </h2>
        {selected ? (
          <SusuCard phrase={selected} />
        ) : (
          <div className="rounded-3xl border border-dashed border-line p-6 text-slate">
            Sélectionnez une expression pour voir sa forme soussou et entendre un locuteur natif.
          </div>
        )}
      </section>
    </div>
  )
}

function SearchBox({
  phrases,
  query,
  onQuery,
  onPick,
}: {
  phrases: Phrase[]
  query: string
  onQuery: (q: string) => void
  onPick: (id: string) => void
}) {
  const matches = useMemo(() => searchPhrases(phrases, query), [phrases, query])
  return (
    <div className="mt-3">
      <label htmlFor="fr-search" className="text-sm text-slate">
        Rechercher dans le vocabulaire
      </label>
      <input
        id="fr-search"
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="ex. appelle, rien, 0, maman"
        className="mt-1 w-full rounded-xl border border-line bg-paper px-4 py-3 text-lg placeholder:text-slate/60 focus:border-indigo-ink focus:outline-none"
      />
      {query.trim() !== '' && (
        <div className="mt-2 flex flex-wrap gap-2">
          {matches.length === 0 ? (
            <p className="text-sm text-slate">
              Cette expression ne fait pas partie du vocabulaire. Le prototype ne connaît que les expressions
              ci-dessous.
            </p>
          ) : (
            matches.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPick(p.id)}
                className="rounded-full border border-indigo-ink px-3 py-1 text-sm hover:bg-indigo-soft"
              >
                {displayFrench(p)}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function Keypad({ phrases, selectedId, onPick }: { phrases: Phrase[]; selectedId: string | null; onPick: (id: string) => void }) {
  const byDigit = new Map(phrases.filter((p) => digitOf(p.id) !== null).map((p) => [digitOf(p.id), p]))
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate">{GROUP_LABELS.digits}</h3>
      <div className="mt-2 grid max-w-sm grid-cols-3 gap-2.5">
        {KEYPAD_ORDER.map((d, i) => {
          const p = d === null ? undefined : byDigit.get(d)
          if (!p) return <span key={`empty-${i}`} aria-hidden="true" />
          const active = p.id === selectedId
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onPick(p.id)}
              aria-pressed={active}
              aria-label={`${d} : ${displayFrench(p)}`}
              className={`flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border transition-colors ${
                active ? 'border-indigo-ink bg-indigo-ink text-paper' : 'border-line bg-paper hover:border-indigo-ink'
              }`}
            >
              <span className="text-3xl font-semibold tabular-nums">{d}</span>
              <span lang="sus" className={`font-susu text-sm ${active ? 'text-indigo-soft' : 'text-slate'}`}>
                {p.susu}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function PhraseGroups({ phrases, selectedId, onPick }: { phrases: Phrase[]; selectedId: string | null; onPick: (id: string) => void }) {
  const groups: PhraseGroup[] = ['contacts', 'answers', 'family', 'activation']
  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <div key={g}>
          <h3 className="text-sm font-semibold text-slate">{GROUP_LABELS[g]}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {phrases
              .filter((p) => groupOf(p.id) === g)
              .map((p) => {
                const active = p.id === selectedId
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onPick(p.id)}
                    aria-pressed={active}
                    className={`rounded-xl border px-4 py-2.5 text-left transition-colors ${
                      active ? 'border-indigo-ink bg-indigo-ink text-paper' : 'border-line bg-paper hover:border-indigo-ink'
                    }`}
                  >
                    {displayFrench(p)}
                  </button>
                )
              })}
          </div>
        </div>
      ))}
    </div>
  )
}

function SusuCard({ phrase }: { phrase: Phrase }) {
  return (
    <article className="rounded-3xl bg-indigo-ink p-6 text-paper sm:p-8">
      <p className="text-indigo-soft/80">{displayFrench(phrase)}</p>
      <p lang="sus" className="mt-3 font-susu text-5xl font-bold break-words sm:text-6xl">
        {phrase.susu}
      </p>
      {phrase.audio ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <PlayButton src={phrase.audio} label="Écouter (voix A)" variant="quiet" />
          {phrase.audio_alt && <PlayButton src={phrase.audio_alt} label="Voix B" variant="quiet" />}
        </div>
      ) : (
        <p className="mt-6 rounded-xl bg-paper/10 px-4 py-3 text-indigo-soft">
          Pas encore d'enregistrement pour cette expression.
        </p>
      )}
      <div className="mt-6 space-y-2 border-t border-paper/15 pt-4 text-sm text-indigo-soft/80">
        <div>
          <ValidationBadges phrase={phrase} />
        </div>
        {phrase.source === 'slr106' ? (
          <p>
            Enregistrements réels de deux locuteurs natifs du soussou, corpus SLR106 (Doumbouya et al., 2021),
            licence CC BY-SA 4.0. Aucune voix n'est synthétisée.
          </p>
        ) : (
          <p>Expression ajoutée et vérifiée par l'équipe SoussouVoice ; elle ne provient pas du corpus SLR106.</p>
        )}
        {!phrase.recognizable && (
          <p>
            Pas encore reconnue au micro : il faut d'abord l'enregistrer, l'ajouter aux données d'entraînement et
            évaluer le modèle.
          </p>
        )}
      </div>
    </article>
  )
}
