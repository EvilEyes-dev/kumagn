import type { ResultsPayload } from '../../api/client'

// Rampe séquentielle mono-teinte (indigo), clair -> foncé. Couleur = proportion de la ligne.
const RAMP = ['#f7f8fb', '#e4e7f2', '#b9c0dd', '#8893c2', '#5463a0', '#1c2554'] as const
const DARK_FROM = 4 // à partir de ce pas, texte clair pour garder le contraste

function step(share: number): number {
  if (share === 0) return 0
  return Math.min(RAMP.length - 1, 1 + Math.floor(share * (RAMP.length - 1)))
}

export function ConfusionMatrix({ classes, matrix }: { classes: ResultsPayload['classes']; matrix: number[][] }) {
  const cols = [...classes.map((c) => c.susu), 'rejeté']
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-paper p-3">
      <table className="border-separate border-spacing-[2px] text-[11px] tabular-nums">
        <caption className="sr-only">
          Matrice de confusion : lignes = expression prononcée, colonnes = expression reconnue ou rejet.
        </caption>
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 bg-paper px-2 text-left font-normal text-slate">
              prononcé ↓ / reconnu →
            </th>
            {cols.map((c, j) => [
              j === classes.length ? <td key="gap" aria-hidden="true" className="w-2" /> : null,
              <th key={c} scope="col" className="relative h-28 min-w-7 max-w-7 font-normal text-slate">
                <span
                  lang={j === classes.length ? 'fr' : 'sus'}
                  className="absolute bottom-1 left-1/2 origin-bottom-left -rotate-60 whitespace-nowrap font-susu"
                >
                  {c}
                </span>
              </th>,
            ])}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0)
            const cls = classes[i]
            if (!cls) return null
            return (
              <tr key={cls.id}>
                <th scope="row" lang="sus" className="sticky left-0 bg-paper pr-2 text-left font-susu font-normal whitespace-nowrap">
                  {cls.susu}
                </th>
                {row.map((n, j) => {
                  const s = step(total ? n / total : 0)
                  const isDiag = i === j
                  const isReject = j === classes.length
                  const target = isReject ? 'rejeté' : (classes[j]?.susu ?? '')
                  return [
                    isReject ? <td key="gap" aria-hidden="true" className="w-2" /> : null,
                    <td
                      key={j}
                      title={`${cls.susu} → ${target} : ${n} sur ${total}`}
                      className={`h-7 min-w-7 max-w-7 rounded-[4px] text-center ${
                        isDiag ? 'ring-1 ring-indigo-ink ring-inset' : ''
                      }`}
                      style={{ background: RAMP[s], color: s >= DARK_FROM ? '#fbfbf8' : '#1c2554' }}
                    >
                      {n > 0 ? n : ''}
                    </td>,
                  ]
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-2 px-2 text-xs text-slate">
        Chaque case indique un nombre de fichiers ; la teinte donne la part de la ligne. La diagonale encadrée = bonnes
        reconnaissances.
      </p>
    </div>
  )
}
