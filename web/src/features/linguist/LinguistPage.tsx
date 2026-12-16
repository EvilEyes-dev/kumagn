import { useState } from 'react'
import type { OfficialDecision } from '../../services/contributions'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Icon } from '../../stitch/Icon'
import { StatusChip } from '../../stitch/Indicators'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { CATEGORIES, DECISIONS, type CategoryId } from './categories'
import { ConceptHeading, ContributionAudio, JustificationField, QueueItem, ReviewCounts } from './QueueItem'
import { useLinguistQueue, type DecisionOutcome, type HistoryItemData, type LinguistData } from './useLinguistQueue'

/**
 * Espace linguiste (/linguiste), rôle validator. Pas de maquette Stitch :
 * composants existants. Les avis des joueurs restent indicatifs ; la décision
 * officielle est rendue ici, une contribution à la fois (decide_contribution),
 * y compris pour une sélection.
 */
export default function LinguistPage() {
  const { state, setLanguage, decideMany } = useLinguistQueue()
  const [view, setView] = useState<'queue' | 'history'>('queue')

  return (
    <StitchShell>
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Espace linguiste</h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Tu rends ici les décisions officielles. Les avis des joueurs sont indicatifs ; aucune identité n'est affichée.
        </p>
      </header>

      {state.status === 'loading' && <Loading label="Chargement de la file…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} />}
      {state.status === 'no_language' && <EmptyState icon="info" title="Aucune langue disponible" />}

      {state.status === 'ready' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <Pills
              label="Vue"
              value={view}
              onChange={setView}
              options={[
                { value: 'queue', label: `À traiter (${state.data.queue.length})` },
                { value: 'history', label: `Décidés (${state.data.history.length})` },
              ]}
            />
            {state.data.languages.length > 1 && (
              <select
                aria-label="Langue"
                value={state.data.languageCode}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-3 py-2 rounded-full bg-surface-container border border-outline font-body text-label-lg"
              >
                {state.data.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {view === 'queue' ? (
            <QueueView data={state.data} decideMany={decideMany} />
          ) : (
            <HistoryView history={state.data.history} />
          )}
        </>
      )}
    </StitchShell>
  )
}

function Pills<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap items-center gap-1 p-1 rounded-3xl bg-surface-container-low">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`px-4 py-1.5 rounded-full font-body text-label-sm transition-colors duration-state-change ease-state-change ${
            value === o.value ? 'bg-surface-container text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

type Decide = (ids: string[], decision: OfficialDecision, justification?: string) => Promise<DecisionOutcome[]>

function QueueView({ data, decideMany }: { data: LinguistData; decideMany: Decide }) {
  const counts = Object.fromEntries(CATEGORIES.map((c) => [c.id, data.queue.filter((q) => q.category === c.id).length]))
  const firstNonEmpty = CATEGORIES.find((c) => (counts[c.id] ?? 0) > 0)?.id ?? 'disputed'
  const [category, setCategory] = useState<CategoryId>(firstNonEmpty)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [report, setReport] = useState<DecisionOutcome[] | null>(null)
  const items = data.queue.filter((q) => q.category === category)
  const current = CATEGORIES.find((c) => c.id === category)
  const selectedHere = items.filter((i) => selected.has(i.contributionId)).map((i) => i.contributionId)

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="flex flex-col gap-gutter-md">
      <Pills
        label="Catégories"
        value={category}
        onChange={(c) => {
          setCategory(c)
          setSelected(new Set())
          setReport(null)
        }}
        options={CATEGORIES.map((c) => ({ value: c.id, label: `${c.label} (${counts[c.id] ?? 0})` }))}
      />
      {current && <p className="font-body text-body-md text-on-surface-variant">{current.hint}</p>}
      {data.pendingCount > 0 && (
        <p className="flex items-start gap-gutter-xs font-body text-label-sm text-on-surface-variant">
          <Icon name="schedule" size={16} className="shrink-0 mt-px" />
          {data.pendingCount > 1
            ? `${data.pendingCount} enregistrements sont encore en avis communautaire : ils apparaîtront ici une fois cette phase terminée.`
            : '1 enregistrement est encore en avis communautaire : il apparaîtra ici une fois cette phase terminée.'}
        </p>
      )}

      {report && <BatchReport report={report} />}
      {items.length === 0 ? (
        <EmptyState icon="check_circle" title="Rien à traiter dans cette catégorie" />
      ) : (
        <>
          <BatchBar
            ids={selectedHere}
            allIds={items.map((i) => i.contributionId)}
            onSelectAll={(all) => setSelected(new Set(all))}
            decideMany={decideMany}
            onStart={() => setReport(null)}
            onDone={(outcomes) => {
              setReport(outcomes)
              setSelected(new Set(outcomes.filter((o) => !o.ok).map((o) => o.contributionId)))
            }}
          />
          <ul className="flex flex-col gap-gutter-md">
            {items.map((item) => (
              <QueueItem
                key={item.contributionId}
                item={item}
                selected={selected.has(item.contributionId)}
                onToggle={() => toggle(item.contributionId)}
                onDecide={(decision, justification) => decideMany([item.contributionId], decision, justification)}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/** Actions groupées : chaque contribution est décidée séparément, résultats détaillés. */
function BatchBar({
  ids,
  allIds,
  onSelectAll,
  decideMany,
  onStart,
  onDone,
}: {
  ids: string[]
  allIds: string[]
  onSelectAll: (ids: string[]) => void
  decideMany: Decide
  onStart: () => void
  onDone: (outcomes: DecisionOutcome[]) => void
}) {
  const [rejecting, setRejecting] = useState(false)
  const [justification, setJustification] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (decision: OfficialDecision) => {
    setBusy(true)
    onStart()
    const outcomes = await decideMany(ids, decision, decision === 'accepted' ? undefined : justification.trim())
    onDone(outcomes)
    setRejecting(false)
    setJustification('')
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-xl bg-surface-container-low border border-outline">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-md text-on-surface" aria-live="polite">
          {ids.length === 0 ? 'Aucune sélection' : `${ids.length} sélectionné${ids.length > 1 ? 's' : ''}`}
        </span>
        <SecondaryButton variant="ghost" onClick={() => onSelectAll(ids.length === allIds.length ? [] : allIds)} disabled={busy}>
          {ids.length === allIds.length ? 'Tout désélectionner' : 'Tout sélectionner'}
        </SecondaryButton>
      </div>
      {ids.length > 0 && !rejecting && (
        <div className="flex flex-wrap gap-gutter-sm">
          <PrimaryButton icon="check" onClick={() => void run('accepted')} busy={busy} className="min-h-12">
            Accepter la sélection
          </PrimaryButton>
          <SecondaryButton variant="outline" icon="close" onClick={() => setRejecting(true)} disabled={busy}>
            Rejeter la sélection
          </SecondaryButton>
        </div>
      )}
      {ids.length > 0 && rejecting && (
        <div className="flex flex-col gap-gutter-sm">
          <JustificationField value={justification} onChange={setJustification} label="Justification commune (obligatoire)" />
          <div className="flex flex-wrap gap-gutter-sm">
            <SecondaryButton variant="outline" onClick={() => void run('rejected')} disabled={justification.trim() === ''} busy={busy}>
              Confirmer le rejet de {ids.length}
            </SecondaryButton>
            <SecondaryButton variant="ghost" onClick={() => setRejecting(false)} disabled={busy}>
              Annuler
            </SecondaryButton>
          </div>
        </div>
      )}
    </div>
  )
}

/** Résultat d'une décision groupée : réussites et échecs, jamais une réussite globale supposée. */
function BatchReport({ report }: { report: DecisionOutcome[] }) {
  const succeeded = report.filter((o) => o.ok).length
  const failed = report.filter((o) => !o.ok)
  return (
    <div role="status" className="flex flex-col gap-gutter-xs p-gutter-md rounded-xl bg-surface-container border border-outline font-body text-body-md">
      <p className="text-on-surface">
        {succeeded} décision{succeeded > 1 ? 's' : ''} enregistrée{succeeded > 1 ? 's' : ''}
        {failed.length > 0 ? `, ${failed.length} échec${failed.length > 1 ? 's' : ''} (restés sélectionnés)` : ''}.
      </p>
      {failed.map((f) => (
        <p key={f.contributionId} className="text-on-error-container bg-error-container rounded-lg px-gutter-sm py-gutter-xs">
          {f.message ?? 'Décision refusée.'}
        </p>
      ))}
    </div>
  )
}

function HistoryView({ history }: { history: HistoryItemData[] }) {
  if (history.length === 0) return <EmptyState icon="info" title="Aucune décision pour le moment" />
  return (
    <ul className="flex flex-col gap-gutter-md">
      {history.map((h) => {
        const decision = h.decision ? DECISIONS[h.decision.decision] : null
        return (
          <li key={h.contributionId} className="bg-surface-container rounded-xl border border-outline p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
              <ConceptHeading
                entry={h}
                meta={
                  h.decision
                    ? `Décidé le ${new Date(h.decision.decidedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`
                    : 'Décision'
                }
              />
              {decision && <StatusChip tone={decision.tone}>{decision.label}</StatusChip>}
            </div>
            {h.decision?.justification && (
              <p className="font-body text-body-md text-on-surface-variant">Justification : « {h.decision.justification} »</p>
            )}
            <ReviewCounts correct={h.reviewsCorrect} incorrect={h.reviewsIncorrect} unsure={h.reviewsUnsure} />
            <div className="p-gutter-sm rounded-lg bg-surface border border-outline">
              <ContributionAudio storagePath={h.storagePath} label={`Écouter la réponse pour « ${h.gloss} »`} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
