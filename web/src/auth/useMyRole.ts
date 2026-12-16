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

/**
 * Rôle du compte connecté, pour l'AFFICHAGE uniquement (lien « Espace
 * linguiste »). Ce n'est jamais une autorisation : le serveur vérifie le rôle
 * à chaque appel. null tant qu'il est inconnu, ou hors session.
 */
export function useMyRole(): Role | null {
  const session = useContext(SessionContext)
  const userId = session?.status === 'signed_in' ? session.session.user.id : null
  const [known, setKnown] = useState<{ userId: string; role: Role } | null>(null)

  useEffect(() => {
    if (userId === null) return
    let cancelled = false
    roleOf(userId).then(
      (role) => {
        if (!cancelled) setKnown({ userId, role })
      },
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [userId])

  return known !== null && known.userId === userId ? known.role : null
}
