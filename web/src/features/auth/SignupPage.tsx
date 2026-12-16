import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { MIN_PASSWORD_LENGTH, toAuthError, validateEmail, validatePassword } from '../../auth/authMessages'
import { getSession, isPseudonymAvailable, signUp } from '../../services/auth'
import type { ServiceError } from '../../services/errors'
import { PrimaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice } from '../../stitch/States'
import { TextField } from '../../stitch/TextField'
import { AuthHeader } from './AuthHeader'
import { validatePseudonym } from './pseudonym'

/**
 * Création de compte (Supabase Auth via services/auth). Deux issues réelles :
 *  - une session existe : l'utilisateur est connecté et GuestOnly le redirige ;
 *  - aucune session (confirmation par e-mail exigée) : on l'indique, sans
 *    prétendre qu'il est connecté.
 */
export default function SignupPage() {
  const [pseudonym, setPseudonymValue] = useState('')
  const [pseudonymTaken, setPseudonymTaken] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ServiceError | null>(null)
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  const pseudonymError = submitted ? (validatePseudonym(pseudonym) ?? (pseudonymTaken ? 'Ce pseudonyme est déjà pris. Choisis-en un autre.' : null)) : null
  const emailError = submitted ? validateEmail(email) : null
  const passwordError = submitted ? validatePassword(password) : null
  const confirmError =
    submitted && confirm !== password ? (confirm === '' ? 'Confirme ton mot de passe.' : 'Les deux mots de passe sont différents.') : null

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    setPseudonymTaken(false)
    if (validatePseudonym(pseudonym) !== null || validateEmail(email) !== null || validatePassword(password) !== null || confirm !== password)
      return
    setBusy(true)
    try {
      // Vérifié avant de créer le compte, pour signaler tout de suite un pseudonyme déjà pris.
      if (!(await isPseudonymAvailable(pseudonym.trim()))) {
        setPseudonymTaken(true)
        setBusy(false)
        return
      }
      await signUp(email.trim(), password, pseudonym.trim())
      // Sans session, Supabase attend la confirmation de l'adresse e-mail.
      if ((await getSession()) === null) {
        setAwaitingConfirmation(true)
        setBusy(false)
      }
    } catch (err) {
      setError(toAuthError(err))
      setBusy(false)
    }
  }

  if (awaitingConfirmation) {
    return (
      <StitchShell bottomNav={false}>
        <AuthHeader />
        <Card as="section" label="Confirmation de l'adresse e-mail">
          <EmptyState
            icon="mail"
            title="Vérifie ta boîte mail"
            action={
              <PrimaryButton to="/connexion" icon="arrow_forward" iconPosition="end">
                Aller à la connexion
              </PrimaryButton>
            }
          >
            Si cette adresse n'est pas déjà utilisée, un lien de confirmation t'a été envoyé. Ouvre-le, puis connecte-toi : ta
            session n'est pas encore ouverte.
          </EmptyState>
        </Card>
      </StitchShell>
    )
  }

  return (
    <StitchShell bottomNav={false}>
      <AuthHeader />
      <Card as="section" label="Créer un compte">
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-on-surface">Créer un compte</h1>
          <TextField
            label="Pseudonyme"
            autoComplete="username"
            value={pseudonym}
            onChange={(v) => {
              setPseudonymValue(v)
              setPseudonymTaken(false)
            }}
            error={pseudonymError}
            hint="C'est le nom qui s'affichera dans ton profil. Tes enregistrements restent anonymes."
            disabled={busy}
            required
          />
          <TextField
            label="Adresse e-mail"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={setEmail}
            error={emailError}
            hint="Elle sert uniquement à te connecter. Les autres joueurs ne la voient jamais."
            disabled={busy}
            required
          />
          <TextField
            label="Mot de passe"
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
            {busy ? 'Création du compte…' : 'Créer mon compte'}
          </PrimaryButton>
        </form>
      </Card>
      <p className="text-center font-body text-body-md text-on-surface-variant">
        Déjà un compte ?{' '}
        <Link to="/connexion" className="text-primary underline underline-offset-2 hover:opacity-80">
          Se connecter
        </Link>
      </p>
    </StitchShell>
  )
}
