import { useState } from 'react'
import { FrenchToSusu } from './FrenchToSusu'
import { SusuToFrench } from './SusuToFrench'

type Direction = 'sus-fr' | 'fr-sus'

const DIRECTIONS: { id: Direction; from: string; to: string }[] = [
  { id: 'sus-fr', from: 'Soussou', to: 'Français' },
  { id: 'fr-sus', from: 'Français', to: 'Soussou' },
]

export function TranslatePage() {
  const [direction, setDirection] = useState<Direction>('sus-fr')
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-susu text-3xl font-bold sm:text-4xl">Assistant vocal soussou ↔ français</h1>
          <p className="mt-2 max-w-2xl text-slate">
            Vocabulaire restreint d'un assistant téléphonique : chiffres, oui, non et rien, gestion des contacts, maman
            et papa. 20 expressions sont reconnues au micro. Ce n'est pas un traducteur de conversations.
          </p>
        </div>
        <div role="tablist" aria-label="Sens de traduction" className="inline-flex shrink-0 rounded-full border border-line bg-paper p-1">
          {DIRECTIONS.map((d) => (
            <button
              key={d.id}
              role="tab"
              type="button"
              aria-selected={direction === d.id}
              onClick={() => setDirection(d.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                direction === d.id ? 'bg-indigo-ink text-paper' : 'text-indigo-ink hover:bg-indigo-soft'
              }`}
            >
              {d.from} → {d.to}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel">{direction === 'sus-fr' ? <SusuToFrench /> : <FrenchToSusu />}</div>
    </div>
  )
}
