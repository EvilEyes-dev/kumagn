import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { check, ServiceError, toServiceError } from './errors'

/**
 * Authentification Supabase (email + mot de passe). En local, la confirmation
 * par e-mail est désactivée (supabase/config.jsonc : enable_confirmations=false).
 * Aucun secret côté navigateur : seule la clé publishable est utilisée.
 */

export async function signUp(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signUp({ email, password })
  if (error) throw toServiceError(error)
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw toServiceError(error)
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw toServiceError(error)
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw toServiceError(error)
  return data.session
}

/** Abonnement aux changements de session ; renvoie la fonction de désabonnement. */
export function onSessionChange(callback: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}

export interface MyProfile {
  role: 'contributor' | 'validator' | 'researcher'
  activeLanguageCode: string | null // NULL tant qu'aucune langue cible n'est choisie
  isAdultAttested: boolean
  isDemo: boolean
}

/** Profil de l'utilisateur connecté (RLS : uniquement le sien). */
export async function getMyProfile(): Promise<MyProfile> {
  const { data: row, error } = await supabase
    .from('profiles')
    .select('role, active_language_code, adult_attested_at, is_demo')
    .single()
  if (error) throw toServiceError(error)
  if (!row) throw new ServiceError('unknown', 'Profil introuvable.')
  return {
    role: row.role,
    activeLanguageCode: row.active_language_code,
    isAdultAttested: row.adult_attested_at !== null,
    isDemo: row.is_demo,
  }
}

/** Attestation de majorité : déclarative, nécessaire pour enregistrer ou évaluer une voix. */
export async function attestAdult(): Promise<void> {
  check(await supabase.rpc('attest_adult'))
}
