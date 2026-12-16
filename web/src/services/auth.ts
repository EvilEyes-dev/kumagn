import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { check, ServiceError, toServiceError } from './errors'

/**
 * Authentification Supabase (email + mot de passe). En local, la confirmation
 * par e-mail est désactivée (supabase/config.jsonc : enable_confirmations=false).
 * Aucun secret côté navigateur : seule la clé publishable est utilisée.
 */

/** Le pseudonyme est transmis comme métadonnée ; le serveur le reprend dans le profil s'il est valide et libre. */
export async function signUp(email: string, password: string, pseudonym: string): Promise<void> {
  const { error } = await supabase.auth.signUp({ email, password, options: { data: { pseudonym } } })
  if (error) throw toServiceError(error)
}

/** Disponibilité d'un pseudonyme (avant l'inscription). */
export async function isPseudonymAvailable(pseudonym: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('pseudonym_available', { p_pseudonym: pseudonym })
  if (error) throw toServiceError(error)
  return data
}

/** Choisir ou changer son pseudonyme ; renvoie la valeur enregistrée. */
export async function setPseudonym(pseudonym: string): Promise<string> {
  const { data, error } = await supabase.rpc('set_pseudonym', { p_pseudonym: pseudonym })
  if (error) throw toServiceError(error)
  return data
}

/**
 * Demande d'un lien de réinitialisation du mot de passe. Supabase répond de la
 * même façon que l'adresse existe ou non : rien ne révèle si un compte existe.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/nouveau-mot-de-passe`,
  })
  if (error) throw toServiceError(error)
}

/** Nouveau mot de passe, avec la session ouverte par le lien de réinitialisation. */
export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password })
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
  /** Nom affiché au joueur (jamais aux autres joueurs) ; null tant qu'il n'est pas choisi. */
  pseudonym: string | null
}

/** Profil de l'utilisateur connecté (RLS : uniquement le sien). */
export async function getMyProfile(): Promise<MyProfile> {
  const { data: row, error } = await supabase
    .from('profiles')
    .select('role, active_language_code, adult_attested_at, is_demo, pseudonym')
    .single()
  if (error) throw toServiceError(error)
  if (!row) throw new ServiceError('unknown', 'Profil introuvable.')
  return {
    role: row.role,
    activeLanguageCode: row.active_language_code,
    isAdultAttested: row.adult_attested_at !== null,
    isDemo: row.is_demo,
    pseudonym: row.pseudonym,
  }
}

/** Attestation de majorité : déclarative, nécessaire pour enregistrer ou évaluer une voix. */
export async function attestAdult(): Promise<void> {
  check(await supabase.rpc('attest_adult'))
}
