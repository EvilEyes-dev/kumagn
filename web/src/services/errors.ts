/**
 * Erreurs des services : une seule forme, quel que soit l'appel (RPC, table,
 * Storage, Auth). Les RPC SoussouVoice lèvent des codes SQLSTATE précis ;
 * leurs messages (en français) sont rédigés pour être affichés.
 */
export type ServiceErrorKind =
  | 'forbidden' // 42501 : droit, consentement, majorité, rôle
  | 'invalid' // 22023 : donnée refusée (durée, pré-contrôle, défi…)
  | 'limit' // 54000 : limite quotidienne
  | 'duplicate' // 23505 : déjà fait / fichier déjà déposé
  | 'not_configured' // variables Supabase absentes
  | 'unknown'

export class ServiceError extends Error {
  readonly kind: ServiceErrorKind
  readonly code: string | undefined

  constructor(kind: ServiceErrorKind, message: string, code?: string) {
    super(message)
    this.name = 'ServiceError'
    this.kind = kind
    this.code = code
  }
}

const KIND_BY_CODE: Record<string, ServiceErrorKind> = {
  '42501': 'forbidden',
  '22023': 'invalid',
  '54000': 'limit',
  '23505': 'duplicate',
}

const FALLBACK_MESSAGE: Record<ServiceErrorKind, string> = {
  forbidden: "Cette action n'est pas autorisée.",
  invalid: 'Cette demande a été refusée.',
  limit: 'La limite quotidienne est atteinte. Reviens demain.',
  duplicate: 'Cette action a déjà été faite.',
  not_configured: "La connexion à Supabase n'est pas configurée.",
  unknown: "Une erreur inattendue s'est produite. Réessaie.",
}

interface ErrorLike {
  code?: string | undefined
  message?: string | undefined
}

function isErrorLike(value: unknown): value is ErrorLike {
  return typeof value === 'object' && value !== null && ('message' in value || 'code' in value)
}

/** Convertit une erreur Supabase (PostgREST, Storage, Auth) en ServiceError. */
export function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) return error
  if (!isErrorLike(error)) return new ServiceError('unknown', FALLBACK_MESSAGE.unknown)
  const code = typeof error.code === 'string' ? error.code : undefined
  const kind = (code !== undefined ? KIND_BY_CODE[code] : undefined) ?? 'unknown'
  // Les messages des RPC SoussouVoice sont en français et destinés à l'utilisateur ;
  // les autres (réseau, PostgREST) sont remplacés par un message générique.
  const message = kind !== 'unknown' && error.message ? error.message : FALLBACK_MESSAGE[kind]
  return new ServiceError(kind, message, code)
}

/** Donnée attendue : erreur ou réponse vide -> ServiceError. */
export function unwrap<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) throw toServiceError(result.error)
  if (result.data === null) throw new ServiceError('unknown', 'Réponse vide inattendue du serveur.')
  return result.data
}

/** NULL est une réponse légitime (ex. avis refusé après retrait de consentement). */
export function unwrapNullable<T>(result: { data: T | null; error: unknown }): T | null {
  if (result.error) throw toServiceError(result.error)
  return result.data
}

/** Appel sans résultat utile : seule l'erreur compte. */
export function check(result: { error: unknown }): void {
  if (result.error) throw toServiceError(result.error)
}
