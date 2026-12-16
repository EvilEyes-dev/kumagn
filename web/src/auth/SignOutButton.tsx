import { useState } from 'react'
import { signOut } from '../services/auth'
import { SecondaryButton } from '../stitch/Buttons'
import { ErrorNotice } from '../stitch/States'
import { toAuthError } from './authMessages'

/**
 * Déconnexion réutilisable. Après succès, Supabase Auth émet l'événement de
 * session : les gardes de routes redirigent alors vers /connexion.
 */
export function SignOutButton({ fullWidth = false }: { fullWidth?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const onClick = async () => {
    setBusy(true)
    setError(null)
    try {
      await signOut()
    } catch (err) {
      setError(toAuthError(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <SecondaryButton variant="outline" icon="logout" busy={busy} fullWidth={fullWidth} onClick={onClick}>
        Se déconnecter
      </SecondaryButton>
      {error !== null && <ErrorNotice error={error} />}
    </div>
  )
}
