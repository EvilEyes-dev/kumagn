import { useContext, useEffect, useState } from 'react'
import { getMyProfile, type MyProfile } from '../services/auth'
import { SessionContext } from './session'

type Role = MyProfile['role']

// Une lecture du profil par compte et par chargement de page.
const cache = new Map<string, Promise<Role>>()

function roleOf(userId: string): Promise<Role> {
  let pending = cache.get(userId)
  if (!pending) {
    pending = getMyProfile().then((p) => p.role)
    pending.catch(() => cache.delete(userId)) // nouvel essai au prochain appel
    cache.set(userId, pending)
  }
  return pending
}

export type RoleState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; role: Role }

/**
 * Rôle du compte connecté, pour l'AFFICHAGE uniquement (menu, écran d'arrivée).
 * Ce n'est jamais une autorisation : le serveur vérifie le rôle à chaque appel.
 * Hors session : 'loading' (les écrans concernés exigent de toute façon une session).
 */
export function useMyRoleState(): RoleState {
  const session = useContext(SessionContext)
  const userId = session?.status === 'signed_in' ? session.session.user.id : null
  const [known, setKnown] = useState<{ userId: string; state: RoleState } | null>(null)

  useEffect(() => {
    if (userId === null) return
    let cancelled = false
    roleOf(userId).then(
      (role) => {
        if (!cancelled) setKnown({ userId, state: { status: 'ready', role } })
      },
      () => {
        if (!cancelled) setKnown({ userId, state: { status: 'error' } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [userId])

  return known !== null && known.userId === userId ? known.state : { status: 'loading' }
}

/** Rôle connu du compte connecté, ou null (inconnu, erreur, hors session). Affichage seulement. */
export function useMyRole(): Role | null {
  const state = useMyRoleState()
  return state.status === 'ready' ? state.role : null
}
