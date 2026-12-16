import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toAuthError, validateEmail } from '../../auth/authMessages'
import { signIn } from '../../services/auth'
import type { ServiceError } from '../../services/errors'
import { PrimaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice } from '../../stitch/States'
import { TextField } from '../../stitch/TextField'
import { AuthHeader } from './AuthHeader'

/**
 * Connexion par e-mail et mot de passe (Supabase Auth via services/auth).
 * Après succès, la session est émise par Supabase ; le garde GuestOnly
 * redirige alors l'utilisateur.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ServiceError | null>(null)

  const emailError = submitted ? validateEmail(email) : null
  const passwordError = submitted && password === '' ? 'Indique ton mot de passe.' : null

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (validateEmail(email) !== null || password === '') return
    setBusy(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(toAuthError(err))
      setBusy(false)
    }
  }

  return (
    <StitchShell bottomNav={false}>
      <AuthHeader />
      <Card as="section" label="Connexion">
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Connexion</h1>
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
          <TextField
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={passwordError}
            disabled={busy}
            required
          />
          <Link to="/mot-de-passe-oublie" className="self-end -mt-gutter-xs font-body text-label-sm text-primary underline underline-offset-2 hover:opacity-80">
            Mot de passe oublié ?
          </Link>
          {error && <ErrorNotice error={error} />}
          <PrimaryButton type="submit" busy={busy} fullWidth>
            {busy ? 'Connexion…' : 'Se connecter'}
          </PrimaryButton>
        </form>
      </Card>
      <p className="text-center font-body text-body-md text-on-surface-variant">
        Pas encore de compte ?{' '}
        <Link to="/inscription" className="text-primary underline underline-offset-2 hover:opacity-80">
          Créer un compte
        </Link>
      </p>
    </StitchShell>
  )
}
