import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { supabaseConfig } from '../lib/supabase'
import { getSession, onSessionChange } from '../services/auth'
import { SessionContext, type SessionState } from './session'

function initialState(): SessionState {
  return supabaseConfig.ok ? { status: 'loading' } : { status: 'unconfigured', message: supabaseConfig.message }
}

/**
 * Source unique de la session pour les écrans du jeu. La session est
 * restaurée et rafraîchie par Supabase Auth ; ce composant se contente de
 * suivre son état via le service auth.ts (aucun accès direct à Supabase).
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(initialState)

  useEffect(() => {
    if (!supabaseConfig.ok) return
    let active = true
    const apply = (session: Session | null) => {
      if (active) setState(session ? { status: 'signed_in', session } : { status: 'signed_out' })
    }
    const unsubscribe = onSessionChange(apply)
    getSession().then(apply, () => {
      // Session illisible (stockage corrompu, serveur injoignable) : on
      // considère l'utilisateur déconnecté, sans journaliser de jeton.
      if (active) setState({ status: 'signed_out' })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  return <SessionContext value={state}>{children}</SessionContext>
}
