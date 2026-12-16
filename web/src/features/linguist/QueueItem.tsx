import { useEffect, useId, useState } from 'react'
import type { OfficialDecision } from '../../services/contributions'
import { downloadContributionAudio } from '../../services/linguist'
import { AudioButton } from '../../stitch/AudioButton'
import { ConceptImage } from '../../stitch/ConceptImage'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { StatusChip } from '../../stitch/Indicators'
import { ErrorNotice } from '../../stitch/States'
import { DECISIONS } from './categories'
import type { QueueEntry } from '../../services/linguist'
import type { DecisionOutcome, QueueItemData } from './useLinguistQueue'

const CARD = 'bg-surface-container text-on-surface-container rounded-xl border border-outline shadow-sm'

/** Décompte des avis communautaires (indicatifs) : jamais d'identité d'évaluateur. */
export function ReviewCounts({ correct, incorrect, unsure }: { correct: number; incorrect: number; unsure: number }) {
  return (
    <div className="flex flex-wrap gap-gutter-xs" aria-label="Avis des joueurs">
      <StatusChip tone="success" icon="check">{`${correct} correct${correct > 1 ? 's' : ''}`}</StatusChip>
      <StatusChip tone="error" icon="close">{`${incorrect} incorrect${incorrect > 1 ? 's' : ''}`}</StatusChip>
      <StatusChip tone="neutral">{`${unsure} « je ne sais pas »`}</StatusChip>
    </div>
  )
}

/** Image du concept et son sens ; le mot écrit n'existe que pour les anciens défis. */
export function ConceptHeading({ entry, meta }: { entry: QueueEntry; meta: string }) {
  return (
    <div className="flex items-center gap-gutter-md min-w-0">
      <ConceptImage imagePath={entry.imagePath} gloss={entry.gloss} size="thumb" />
      <div className="flex flex-col gap-gutter-xs min-w-0">
        <span className="font-headline text-headline-md text-on-surface">{entry.gloss}</span>
        {entry.itemText && (
          <span lang={entry.languageCode} className="font-body text-body-md text-on-surface-variant">
            Mot attendu : {entry.itemText}
          </span>
        )}
        <span className="font-body text-label-sm text-on-surface-variant">{meta}</span>
      </div>
    </div>
  )
}

/** Audio téléchargé de façon authentifiée à l'affichage de la carte. */
export function ContributionAudio({ storagePath, label }: { storagePath: string; label: string }) {
  const [audio, setAudio] = useState<{ blob: Blob } | { error: unknown } | null>(null)
  useEffect(() => {
    let cancelled = false
    downloadContributionAudio(storagePath).then(
      (blob) => !cancelled && setAudio({ blob }),
      (error: unknown) => !cancelled && setAudio({ error }),
    )
    return () => {
      cancelled = true
    }
  }, [storagePath])
  if (audio && 'error' in audio) return <ErrorNotice error={audio.error} />
  return <AudioButton source={audio ? audio.blob : null} label={label} />
}

/** Champ de justification (obligatoire sauf pour « Accepter »). */
export function JustificationField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="font-body text-label-lg text-on-surface">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        maxLength={1000}
        className="w-full px-4 py-3 rounded-xl bg-surface-container border border-outline text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:border-primary focus:ring-primary/30"
      />
    </div>
  )
}

export function QueueItem({
  item,
  selected,
  onToggle,
  onDecide,
}: {
  item: QueueItemData
  selected: boolean
  onToggle: () => void
  onDecide: (decision: OfficialDecision, justification?: string) => Promise<DecisionOutcome[]>
}) {
  const [pendingDecision, setPendingDecision] = useState<OfficialDecision | null>(null)
  const [justification, setJustification] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const checkboxId = useId()

  const submit = async (decision: OfficialDecision) => {
    setBusy(true)
    setFailure(null)
    const [outcome] = await onDecide(decision, decision === 'accepted' ? undefined : justification.trim())
    // En cas de succès, la carte disparaît de la file au rechargement.
    if (outcome && !outcome.ok) setFailure(outcome.message ?? 'Décision refusée.')
    setBusy(false)
  }

  return (
    <li className={`${CARD} p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md ${selected ? 'ring-2 ring-primary' : ''}`}>
      <div className="flex items-start gap-gutter-md">
        <input
          id={checkboxId}
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="mt-1.5 w-5 h-5 accent-[var(--color-primary)] shrink-0"
          aria-label={`Sélectionner « ${item.gloss} »`}
        />
        <ConceptHeading
          entry={item}
          meta={`Envoyé le ${new Date(item.submittedOn).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}
        />
      </div>
      <ReviewCounts correct={item.reviewsCorrect} incorrect={item.reviewsIncorrect} unsure={item.reviewsUnsure} />
      <div className="p-gutter-sm rounded-lg bg-surface border border-outline">
        <ContributionAudio storagePath={item.storagePath} label={`Écouter la réponse pour « ${item.gloss} »`} />
      </div>

      {pendingDecision === null ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          <PrimaryButton icon="check" onClick={() => void submit('accepted')} busy={busy} className="min-h-12">
            {DECISIONS.accepted.action}
          </PrimaryButton>
          {(['rejected', 'rerecord_requested', 'variant_reported'] as const).map((d) => (
            <SecondaryButton key={d} variant="outline" onClick={() => setPendingDecision(d)} disabled={busy}>
              {DECISIONS[d].action}
            </SecondaryButton>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm p-gutter-md rounded-lg bg-surface-container-low">
          <JustificationField
            value={justification}
            onChange={setJustification}
            label={`Justification obligatoire : ${DECISIONS[pendingDecision].label.toLowerCase()}`}
          />
          <div className="flex flex-wrap gap-gutter-sm">
            <SecondaryButton
              variant="outline"
              onClick={() => void submit(pendingDecision)}
              disabled={justification.trim() === ''}
              busy={busy}
            >
              Confirmer : {DECISIONS[pendingDecision].action.toLowerCase()}
            </SecondaryButton>
            <SecondaryButton variant="ghost" onClick={() => setPendingDecision(null)} disabled={busy}>
              Annuler
            </SecondaryButton>
          </div>
        </div>
      )}
      {failure && (
        <p role="alert" className="font-body text-body-md text-on-error-container bg-error-container rounded-lg p-gutter-sm">
          Décision non enregistrée : {failure}
        </p>
      )}
    </li>
  )
}
