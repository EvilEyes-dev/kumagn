import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toAuthError, validateEmail } from '../../auth/authMessages'
import { requestPasswordReset } from '../../services/auth'
import type { ServiceError } from '../../services/errors'
import { PrimaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice } from '../../stitch/States'
import { TextField } from '../../stitch/TextField'
import { AuthHeader } from './AuthHeader'

/**
 * Mot de passe oublié (/mot-de-passe-oublie). La réponse est la même que
 * l'adresse corresponde à un compte ou non : la page ne révèle jamais si un
 * compte existe.
 */
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<ServiceError | null>(null)
  const emailError = submitted ? validateEmail(email) : null

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (validateEmail(email) !== null) return
    setBusy(true)
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(toAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <StitchShell bottomNav={false}>
      <AuthHeader />
      <Card as="section" label="Mot de passe oublié">
        {sent ? (
          <EmptyState
            icon="mail"
            title="Vérifie ta boîte mail"
            action={
              <PrimaryButton to="/connexion" icon="arrow_back">
                Retour à la connexion
              </PrimaryButton>
            }
          >
            Si un compte existe pour cette adresse, tu vas recevoir un lien pour choisir un nouveau mot de passe. Pense à
            regarder dans les courriers indésirables.
          </EmptyState>
        ) : (
          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
            <h1 className="font-headline text-headline-lg text-on-surface">Mot de passe oublié</h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Indique l'adresse e-mail de ton compte : nous t'envoyons un lien pour choisir un nouveau mot de passe.
            </p>
            <TextField
              label="Adresse e-mail"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={setEmail}
              error={emailError}
              disabled={busy}
              required
            />
            {error && <ErrorNotice error={error} />}
            <PrimaryButton type="submit" busy={busy} fullWidth>
              {busy ? 'Envoi…' : 'Recevoir le lien'}
            </PrimaryButton>
          </form>
        )}
      </Card>
      <p className="text-center font-body text-body-md text-on-surface-variant">
        Tu t'en souviens ?{' '}
        <Link to="/connexion" className="text-primary underline underline-offset-2 hover:opacity-80">
          Se connecter
        </Link>
      </p>
    </StitchShell>
  )
}
