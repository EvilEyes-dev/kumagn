import { useState } from 'react'
import { attestAdult } from '../../services/auth'
import { setConsent, type ConsentScope, type ConsentState } from '../../services/consents'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { Kemo } from '../../stitch/Kemo'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { EmptyState, ErrorNotice } from '../../stitch/States'
import { Toggle } from '../../stitch/Toggle'
import { COLLECTION_COPY, SHARE_FOR_REVIEW } from '../consent/consentCopy'
import { ConsentRow } from '../consent/ConsentRow'

/**
 * Avant le premier enregistrement (aucune maquette Stitch : composants existants).
 * Obligatoire pour enregistrer : attestation de majorité + autorisation de collecte.
 * Les cinq autres autorisations sont facultatives, indépendantes et désactivées
 * tant que la personne ne les active pas. Refuser ne bloque que la voix.
 */
export function VoiceConsentGate({
  isAdult,
  consents,
  onDone,
}: {
  isAdult: boolean
  consents: ConsentState[]
  onDone: () => void
}) {
  const [adult, setAdult] = useState(isAdult)
  const [minor, setMinor] = useState(false)
  const [choices, setChoices] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(consents.map((c) => [c.scope, c.granted])),
  )
  // Un seul choix pour les deux finalités de vérification (enregistrées séparément).
  const [share, setShare] = useState(() =>
    SHARE_FOR_REVIEW.scopes.every((scope) => consents.some((c) => c.scope === scope && c.granted)),
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const choose = (scope: ConsentScope, value: boolean) => setChoices((prev) => ({ ...prev, [scope]: value }))
  const canContinue = adult && choices.collection === true
  const shareTexts = consents.filter((c) => (SHARE_FOR_REVIEW.scopes as readonly string[]).includes(c.scope))

  const save = async () => {
    setSaving(true)
    setError(null)
    try {
      if (!isAdult) await attestAdult()
      // N'enregistre que les choix qui changent, finalité par finalité.
      // Les autres finalités (IA, entraînement, publication) ne sont jamais touchées.
      const wanted: Partial<Record<ConsentScope, boolean>> = { collection: choices.collection === true }
      for (const scope of SHARE_FOR_REVIEW.scopes) wanted[scope] = share
      for (const state of consents) {
        const value = wanted[state.scope]
        if (value !== undefined && value !== state.granted) await setConsent(state.text.id, value)
      }
      onDone()
    } catch (e) {
      setError(e)
      setSaving(false)
    }
  }

  if (minor) {
    return (
      <StitchShell bottomNav={false} width="2xl">
        <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Défis vocaux" />
        <EmptyState
          icon="lock"
          title="Les défis vocaux sont réservés aux adultes"
          action={
            <PrimaryButton to="/accueil" icon="home">
              Retour à l'accueil
            </PrimaryButton>
          }
        >
          Aucune voix n'est enregistrée. Tu pourras continuer à découvrir les mots et à faire grandir Kémo sans
          enregistrer ta voix.
        </EmptyState>
      </StitchShell>
    )
  }

  return (
    <StitchShell bottomNav={false} width="2xl">
      <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Avant de jouer avec ta voix" />

      <Card as="section" label="Ce qui se passe quand tu enregistres">
        <div className="flex items-start gap-gutter-md">
          <Kemo pose={1} size="sm" />
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-title text-title-md text-on-surface">Ta voix sera enregistrée</p>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Une image s'affiche et tu dis ce que tu vois dans ta langue. Chaque enregistrement est envoyé seulement
              si tu le décides, après l'avoir réécouté. Ta voix est une donnée personnelle : elle sert uniquement au
              jeu et, si tu l'acceptes, à sa vérification par d'autres joueurs et par des linguistes. Tu peux retirer
              chaque enregistrement.
            </p>
          </div>
        </div>
      </Card>

      <section aria-label="Obligatoire pour enregistrer" className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-on-surface">Obligatoire pour enregistrer</h2>
        <Toggle
          checked={adult}
          onChange={setAdult}
          disabled={isAdult}
          label="J'ai 18 ans ou plus"
          description={
            isAdult
              ? 'Déclaration déjà enregistrée.'
              : 'Déclaration sur l’honneur, enregistrée une fois pour toutes. Les défis vocaux sont réservés aux adultes.'
          }
        />
        <ConsentRow copy={COLLECTION_COPY} consents={consents} checked={choices.collection === true} onChange={choose} />
      </section>

      <section aria-label="Facultatif" className="flex flex-col gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-md text-on-surface">Facultatif</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Sans cet accord, tu peux quand même jouer avec ta voix. Tu pourras le modifier dans ton profil.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <Toggle checked={share} onChange={setShare} label={SHARE_FOR_REVIEW.title} description={SHARE_FOR_REVIEW.summary} />
          <details className="px-gutter-md font-body text-label-sm text-on-surface-variant">
            <summary className="cursor-pointer text-primary underline underline-offset-2 w-fit">Lire les textes complets</summary>
            {shareTexts.map((c) => (
              <p key={c.scope} className="pt-gutter-xs text-pretty">
                {c.text.body} <span className="whitespace-nowrap">(version {c.text.version})</span>
              </p>
            ))}
          </details>
        </div>
      </section>

      <footer className="mt-auto pt-gutter-sm flex flex-col gap-gutter-sm">
        {error !== null && <ErrorNotice error={error} />}
        <PrimaryButton onClick={() => void save()} disabled={!canContinue} busy={saving} fullWidth>
          Continuer
        </PrimaryButton>
        {!isAdult && (
          <SecondaryButton variant="ghost" onClick={() => setMinor(true)} fullWidth>
            J'ai moins de 18 ans
          </SecondaryButton>
        )}
        <SecondaryButton variant="ghost" to="/accueil" fullWidth>
          Pas maintenant
        </SecondaryButton>
      </footer>
    </StitchShell>
  )
}
