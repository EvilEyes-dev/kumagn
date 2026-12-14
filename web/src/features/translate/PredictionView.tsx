import type { Prediction } from '../../api/client'
import { PlayButton, ValidationBadges } from '../../components/ui'
import { displayFrench } from '../../domain/phrases'

/** Affiche une reconnaissance : traduction, ou rejet explicite, puis les 3 hypothèses. */
export function PredictionView({ prediction }: { prediction: Prediction }) {
  const { best, accepted, top3, score_kind } = prediction
  return (
    <div className="space-y-5">
      {accepted && best ? (
        <div className="rounded-2xl border border-ok/30 bg-ok-soft p-5 sm:p-6">
          <p className="text-sm font-medium text-ok">Commande reconnue</p>
          <p lang="sus" className="mt-2 font-susu text-4xl font-bold sm:text-5xl">
            {best.susu}
          </p>
          <p className="mt-1 text-2xl text-indigo-ink sm:text-3xl">{displayFrench(best)}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <ValidationBadges phrase={best} />
            {best.audio && <PlayButton src={best.audio} label="Écouter un locuteur natif" variant="quiet" />}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-reject/30 bg-reject-soft p-5 sm:p-6">
          <p className="text-sm font-medium text-reject">Expression non reconnue</p>
          <p className="mt-2 text-lg text-indigo-ink">
            Cette prononciation ne correspond avec assez de certitude à aucune des 20 expressions reconnues au micro.
            Rien n'est traduit.
          </p>
          <p className="mt-2 text-sm text-slate">
            Réessayez plus près du micro, ou choisissez une expression dans le sens Français → Soussou pour l'entendre.
          </p>
        </div>
      )}

      <div>
        <h3 className="text-sm font-semibold text-slate">Hypothèses les plus proches</h3>
        <ol className="mt-2 divide-y divide-line rounded-xl border border-line bg-paper">
          {top3.map((p, i) => (
            <li key={p.id} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
              <span>
                <span className="mr-2 text-slate">{i + 1}.</span>
                <span lang="sus" className="font-susu font-bold">
                  {p.susu}
                </span>
                <span className="text-slate"> · {displayFrench(p)}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-slate">
                {score_kind === 'distance' ? `distance ${p.score.toFixed(2).replace('.', ',')}` : `${Math.round(p.score * 100)} %`}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-slate">
          {score_kind === 'distance'
            ? 'Distance DTW aux exemples de référence : plus elle est petite, plus la prononciation est proche.'
            : "Probabilité estimée par le classifieur parmi les 20 expressions et la classe « inconnu »."}{' '}
          Système : {prediction.model}.
        </p>
      </div>
    </div>
  )
}
