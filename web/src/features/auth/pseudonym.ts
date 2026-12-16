/**
 * Pseudonyme : mêmes règles que le serveur (migration 20261216190000) :
 * 3 à 20 caractères, lettres (accents compris), chiffres, « _ », « - », « . ».
 */
export const PSEUDONYM_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9_.-]{3,20}$/

export function validatePseudonym(value: string): string | null {
  const v = value.trim()
  if (v === '') return 'Choisis un pseudonyme.'
  if (v.length < 3) return 'Au moins 3 caractères.'
  if (v.length > 20) return '20 caractères au maximum.'
  if (!PSEUDONYM_PATTERN.test(v)) return 'Lettres, chiffres, « _ », « - » et « . » uniquement, sans espace.'
  return null
}
