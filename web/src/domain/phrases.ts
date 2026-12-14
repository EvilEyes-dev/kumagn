import type { Phrase, ValidationStatus } from '../api/client'

export type PhraseGroup = 'activation' | 'contacts' | 'answers' | 'digits' | 'family'

export const GROUP_LABELS: Record<PhraseGroup, string> = {
  activation: "Mot d'activation",
  contacts: 'Gérer un contact',
  answers: 'Répondre',
  digits: 'Chiffres',
  family: 'Famille',
}

export function groupOf(id: string): PhraseGroup {
  if (id === '101') return 'activation'
  if (id === '206' || id === '207') return 'answers'
  if (id.startsWith('2')) return 'contacts'
  if (id.startsWith('3')) return 'digits'
  return 'family'
}

/** Chiffre affiché sur le pavé (classes 301–310 = 0 à 9). */
export function digitOf(id: string): number | null {
  return id.startsWith('3') ? Number(id) - 301 : null
}

/** Mise en forme d'affichage uniquement (le texte source du corpus n'est pas modifié). */
export function displayFrench(p: Pick<Phrase, 'id' | 'french'>): string {
  const text = p.french.charAt(0).toUpperCase() + p.french.slice(1)
  return p.id === '101' ? `${text} (mot d'activation)` : text
}

export const STATUS_LABELS: Record<ValidationStatus, string> = {
  non_verifie: 'Orthographe à vérifier',
  valide: 'Vérifié par un locuteur',
  a_corriger: 'À corriger',
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Recherche d'une expression française du vocabulaire (texte libre ou chiffre). */
export function searchPhrases(phrases: Phrase[], query: string): Phrase[] {
  const q = normalize(query)
  if (!q) return []
  return phrases.filter((p) => {
    const digit = digitOf(p.id)
    return normalize(p.french).includes(q) || (digit !== null && String(digit) === q)
  })
}
