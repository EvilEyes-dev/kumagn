import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

/**
 * État de session partagé par les écrans du jeu.
 *  - unconfigured : variables Supabase absentes ou clé refusée ;
 *  - loading      : restauration de la session en cours (aucune redirection) ;
 *  - signed_out / signed_in : état confirmé par Supabase Auth.
 */
export type SessionState =
  | { status: 'unconfigured'; message: string }
  | { status: 'loading' }
  | { status: 'signed_out' }
  | { status: 'signed_in'; session: Session }

export const SessionContext = createContext<SessionState | null>(null)

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (value === null) throw new Error('useSession doit être utilisé sous <SessionProvider>.')
  return value
}
