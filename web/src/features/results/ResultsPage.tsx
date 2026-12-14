import { useState } from 'react'
import { api, type ResultsPayload, type SystemResults } from '../../api/client'
import { Notice, Spinner } from '../../components/ui'
import { pct } from '../../lib/format'
import { useLoad } from '../translate/usePhrases'
import { ConfusionMatrix } from './ConfusionMatrix'

const MOTHERTONGUE: Record<string, string> = { susu: 'Soussou', maninka: 'Maninka', pular: 'Pular' }

export function ResultsPage() {
  const results = useLoad<ResultsPayload>(api.results)
  if (results.kind === 'loading') return <Spinner label="Chargement des résultats…" />
  if (results.kind === 'error') return <Notice tone="error">{results.message}</Notice>
  return <Results data={results.data} />
}

function Results({ data }: { data: ResultsPayload }) {
  const [shown, setShown] = useState(data.selected)
  const system = data.systems.find((s) => s.name === shown) ?? data.systems[0]
  if (!system) return <Notice tone="error">Aucun résultat disponible.</Notice>
  const t = data.test
  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-susu text-3xl font-bold sm:text-4xl">Résultats mesurés</h1>
        <p className="mt-2 max-w-3xl text-slate">
          Évaluation unique sur {t.n_speakers} locuteurs jamais utilisés comme références : {t.n_files} fichiers,
          soit {t.n_pronunciations} prononciations distinctes (un même énoncé peut avoir été capté par plusieurs
          appareils). Réglages faits sur un jeu séparé ; aucun paramètre n'a été modifié après cette évaluation.
        </p>
      </header>

      <section aria-labelledby="cmp-title">
        <h2 id="cmp-title" className="font-susu text-2xl font-bold">
          Comparaison des systèmes
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line text-slate">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Système</th>
                <th scope="col" className="px-4 py-3 font-medium">Bonne expression en 1er choix</th>
                <th scope="col" className="px-4 py-3 font-medium">Dans les 3 premiers</th>
                <th scope="col" className="px-4 py-3 font-medium">Expressions connues rejetées</th>
                <th scope="col" className="px-4 py-3 font-medium">Exactitude si acceptée</th>
                <th scope="col" className="px-4 py-3 font-medium">Hors vocabulaire accepté à tort</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {data.systems.map((s) => (
                <SystemRow key={s.name} s={s} selected={s.name === data.selected} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-3xl text-sm text-slate">
          Hors vocabulaire : {t.n_oov} énoncés. {data.oov_note}
        </p>
      </section>

      <section aria-labelledby="mt-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="mt-title" className="font-susu text-2xl font-bold">
            Détail : {system.name}
          </h2>
          {data.systems.length > 1 && (
            <label className="text-sm text-slate">
              Système affiché{' '}
              <select
                value={shown}
                onChange={(e) => setShown(e.target.value)}
                className="ml-1 rounded-lg border border-line bg-paper px-2 py-1 text-indigo-ink"
              >
                {data.systems.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <h3 className="mt-6 text-sm font-semibold text-slate">Par langue maternelle des locuteurs</h3>
        <div className="mt-2 overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[520px] text-left text-sm tabular-nums">
            <thead className="border-b border-line text-slate">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Langue maternelle</th>
                <th scope="col" className="px-4 py-3 font-medium">Locuteurs</th>
                <th scope="col" className="px-4 py-3 font-medium">Fichiers</th>
                <th scope="col" className="px-4 py-3 font-medium">1er choix correct</th>
                <th scope="col" className="px-4 py-3 font-medium">Rejetées à tort</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(system.by_mothertongue).map(([k, m]) => (
                <tr key={k} className="border-b border-line last:border-0">
                  <td className="px-4 py-2.5">{MOTHERTONGUE[k] ?? k}</td>
                  <td className="px-4 py-2.5">{m.n_speakers}</td>
                  <td className="px-4 py-2.5">{m.n_files}</td>
                  <td className="px-4 py-2.5">{pct(m.top1)}</td>
                  <td className="px-4 py-2.5">{pct(m.false_rejection_rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate">
          Seuls 2 locuteurs natifs du soussou figurent dans le jeu de test : leur résultat est indicatif.
        </p>

        <h3 className="mt-8 text-sm font-semibold text-slate">Matrice de confusion</h3>
        <div className="mt-2">
          <ConfusionMatrix classes={data.classes} matrix={system.confusion_with_reject} />
        </div>
      </section>
    </div>
  )
}

function SystemRow({ s, selected }: { s: SystemResults; selected: boolean }) {
  return (
    <tr className="border-b border-line last:border-0">
      <th scope="row" className="px-4 py-3 font-normal">
        <span className="font-semibold">{s.name}</span>
        <span className="block text-xs text-slate">
          {s.trained ? 'Modèle entraîné' : 'Sans entraînement'}
          {selected ? ' · utilisé dans la démo' : ''}
        </span>
      </th>
      <td className="px-4 py-3">{pct(s.per_file.top1)}</td>
      <td className="px-4 py-3">{pct(s.top3)}</td>
      <td className="px-4 py-3">{pct(s.per_file.false_rejection_rate)}</td>
      <td className="px-4 py-3">{pct(s.per_file.accuracy_when_accepted)}</td>
      <td className="px-4 py-3">{pct(s.per_file.oov_false_acceptance)}</td>
    </tr>
  )
}
