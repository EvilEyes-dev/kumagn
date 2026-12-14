import { NavLink, Route, Routes } from 'react-router'
import { DataLimitsPage } from './features/about/DataLimitsPage'
import { DemoPage } from './features/demo/DemoPage'
import { ResultsPage } from './features/results/ResultsPage'
import { TranslatePage } from './features/translate/TranslatePage'

const NAV = [
  { to: '/', label: 'Traduire' },
  { to: '/demo', label: 'Démonstration' },
  { to: '/resultats', label: 'Résultats' },
  { to: '/donnees', label: 'Données et limites' },
] as const

export default function App() {
  return (
    <div className="min-h-dvh">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-10 focus:rounded focus:bg-paper focus:px-3 focus:py-2">
        Aller au contenu
      </a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <NavLink to="/" className="flex items-baseline gap-3">
            <span className="font-susu text-2xl font-bold">SoussouVoice</span>
            <span className="text-sm text-slate">Prototype, vocabulaire restreint</span>
          </NavLink>
          <nav aria-label="Navigation principale" className="-mx-1 flex flex-wrap gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-indigo-ink text-paper' : 'text-indigo-ink hover:bg-indigo-soft'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main id="contenu" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Routes>
          <Route path="/" element={<TranslatePage />} />
          <Route path="/demo" element={<DemoPage />} />
          <Route path="/resultats" element={<ResultsPage />} />
          <Route path="/donnees" element={<DataLimitsPage />} />
          <Route path="*" element={<p>Page introuvable.</p>} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-slate sm:px-6">
        Données : corpus SLR106 (Doumbouya et al., 2021), CC BY-SA 4.0. Fonctionne entièrement en local.
      </footer>
    </div>
  )
}
