import { ServiceError, toServiceError } from '../services/errors'

/**
 * Messages des erreurs Supabase Auth, en français. Le service auth.ts
 * conserve le code d'erreur Auth (ex. « invalid_credentials ») dans
 * ServiceError.code ; il est traduit ici pour l'affichage. Aucun mot de
 * passe ni jeton n'est jamais inclus dans un message.
 */
const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Adresse e-mail ou mot de passe incorrect.',
  email_not_confirmed: "Ton adresse e-mail n'est pas encore confirmée. Ouvre le lien reçu par e-mail.",
  user_already_exists: 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  email_exists: 'Un compte existe déjà avec cette adresse. Connecte-toi.',
  weak_password: 'Mot de passe trop faible. Choisis-en un plus long.',
  email_address_invalid: 'Adresse e-mail invalide.',
  validation_failed: 'Adresse e-mail ou mot de passe invalide.',
  over_request_rate_limit: 'Trop de tentatives. Patiente quelques minutes avant de réessayer.',
  over_email_send_rate_limit: "Trop d'e-mails envoyés. Patiente quelques minutes avant de réessayer.",
  signup_disabled: 'Les inscriptions sont fermées pour le moment.',
}

export function toAuthError(error: unknown): ServiceError {
  const e = toServiceError(error)
  if (e.kind === 'not_configured') return e
  const message = e.code !== undefined ? AUTH_MESSAGES[e.code] : undefined
  if (message) return new ServiceError(e.kind, message, e.code)
  // Code inconnu ou serveur injoignable : message générique, sans détail technique.
  return new ServiceError(e.kind, 'Connexion au serveur impossible pour le moment. Réessaie dans un instant.', e.code)
}

/** Règle locale de Supabase Auth (supabase/config.jsonc : minimum_password_length). */
export const MIN_PASSWORD_LENGTH = 6

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | null {
  if (value.trim() === '') return 'Indique ton adresse e-mail.'
  if (!EMAIL_PATTERN.test(value.trim())) return 'Adresse e-mail invalide.'
  return null
}

export function validatePassword(value: string): string | null {
  if (value === '') return 'Indique ton mot de passe.'
  if (value.length < MIN_PASSWORD_LENGTH) return `Au moins ${MIN_PASSWORD_LENGTH} caractères.`
  return null
}
