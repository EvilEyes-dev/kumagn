import type { AudioStatus, Phrase, ValidationStatus } from '../api/client'

export type PhraseGroup = 'activation' | 'contacts' | 'answers' | 'digits' | 'family'

export const GROUP_LABELS: Record<PhraseGroup, string> = {
  activation: "Mot d'activation",
  contacts: 'Gérer un contact',
  answers: 'Répondre',
  digits: 'Chiffres',
  family: 'Famille',
}

/**
 * Chiffre affiché sur le pavé. Table explicite : l'identifiant ne code pas le chiffre.
 * 301 (sese) signifie « rien », pas zéro ; zéro est 311 (fouyan), ajouté par l'équipe.
 */
const DIGITS: Record<string, number> = {
  '311': 0, '302': 1, '303': 2, '304': 3, '305': 4, '306': 5, '307': 6, '308': 7, '309': 8, '310': 9,
}

export function digitOf(id: string): number | null {
  return DIGITS[id] ?? null
}

export function groupOf(id: string): PhraseGroup {
  if (id === '101') return 'activation'
  if (digitOf(id) !== null) return 'digits'
  if (id === '206' || id === '207' || id === '301') return 'answers'
  if (id.startsWith('2')) return 'contacts'
  return 'family'
}

/** Mise en forme d'affichage uniquement (le texte source du corpus n'est pas modifié). */
export function displayFrench(p: Pick<Phrase, 'id' | 'french'>): string {
  const text = p.french.charAt(0).toUpperCase() + p.french.slice(1)
  return p.id === '101' ? `${text} (mot d'activation)` : text
}

export const LINGUISTIC_LABELS: Record<ValidationStatus, string> = {
  non_verifie: 'Sens à vérifier',
  valide: 'Sens vérifié par un locuteur',
  a_corriger: 'Texte à corriger',
}

export const AUDIO_LABELS: Record<AudioStatus, string> = {
  non_verifie: "Enregistrement non encore écouté par l'équipe",
  valide: "Enregistrement écouté et validé",
  a_corriger: 'Enregistrement à remplacer',
  sans_audio: "Pas d'enregistrement",
}

function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ɛɔɲ ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Recherche d'une expression française du vocabulaire (texte libre ou chiffre). */
export function searchPhrases(phrases: Phrase[], query: string): Phrase[] {
  const q = normalize(query)
  if (!q) return []
  return phrases.filter((p) => {
    const digit = digitOf(p.id)
    return (
      normalize(p.french).includes(q) ||
      normalize(p.susu).includes(q) ||
      (digit !== null && String(digit) === q)
    )
  })
}
