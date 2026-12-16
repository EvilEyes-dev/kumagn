import { useState, type FormEvent } from 'react'
import { MIN_PASSWORD_LENGTH, toAuthError, validatePassword } from '../../auth/authMessages'
import { useSession } from '../../auth/session'
import { updatePassword } from '../../services/auth'
import type { ServiceError } from '../../services/errors'
import { PrimaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { TextField } from '../../stitch/TextField'
import { AuthHeader } from './AuthHeader'

/**
 * Nouveau mot de passe (/nouveau-mot-de-passe), ouvert par le lien reçu par
 * e-mail : ce lien ouvre une session temporaire, qui permet de choisir le
 * nouveau mot de passe. Sans session (lien expiré ou déjà utilisé), on propose
 * d'en demander un autre.
 */
export default function ResetPasswordPage() {
  const session = useSession()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<ServiceError | null>(null)
  const passwordError = submitted ? validatePassword(password) : null
  const confirmError =
    submitted && confirm !== password ? (confirm === '' ? 'Confirme ton mot de passe.' : 'Les deux mots de passe sont différents.') : null

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (validatePassword(password) !== null || confirm !== password) return
    setBusy(true)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      setError(toAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  let content
  if (session.status === 'loading') {
    content = <Loading label="Vérification du lien…" />
  } else if (done) {
    content = (
      <EmptyState
        icon="check_circle"
        title="Mot de passe modifié"
        action={
          <PrimaryButton to="/accueil" icon="arrow_forward" iconPosition="end">
            Continuer
          </PrimaryButton>
        }
      >
        Ton nouveau mot de passe est enregistré. Tu es connecté.
      </EmptyState>
    )
  } else if (session.status !== 'signed_in') {
    content = (
      <EmptyState
        icon="info"
        title="Lien expiré ou déjà utilisé"
        action={
          <PrimaryButton to="/mot-de-passe-oublie" icon="mail">
            Demander un nouveau lien
          </PrimaryButton>
        }
      >
        Ce lien de réinitialisation n'est plus valable : il a expiré, ou il a déjà servi, ou un lien plus récent l'a
        remplacé. Demande-en un nouveau, puis ouvre le dernier e-mail reçu dès son arrivée.
      </EmptyState>
    )
  } else {
    content = (
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-lg text-on-surface">Nouveau mot de passe</h1>
        <TextField
          label="Nouveau mot de passe"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={passwordError}
          hint={`Au moins ${MIN_PASSWORD_LENGTH} caractères.`}
          disabled={busy}
          required
        />
        <TextField
          label="Confirme le mot de passe"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
          error={confirmError}
          disabled={busy}
          required
        />
        {error && <ErrorNotice error={error} />}
        <PrimaryButton type="submit" busy={busy} fullWidth>
          {busy ? 'Enregistrement…' : 'Enregistrer mon mot de passe'}
        </PrimaryButton>
      </form>
    )
  }

  return (
    <StitchShell bottomNav={false}>
      <AuthHeader />
      <Card as="section" label="Nouveau mot de passe">
        {content}
      </Card>
    </StitchShell>
  )
}
