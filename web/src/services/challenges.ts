import { supabase } from '../lib/supabase'
import { ServiceError, unwrap } from './errors'

/**
 * Défis. Deux formes :
 *   - par image (le jeu) : un concept illustré, sans mot écrit (text = null) ;
 *     le joueur dit le mot dans sa langue ;
 *   - à mot écrit validé (quiz, historique) : text = forme validée.
 * Le serveur ne renvoie que les défis ACTIFS (RLS).
 */
export interface Challenge {
  id: string
  languageCode: string
  position: number
  instructionKey: string
  /** Forme écrite validée ; null pour un défi par image. */
  text: string | null
  conceptId: string
  conceptKey: string
  gloss: string // sens en français
  imagePath: string | null
  /** Catégorie du parcours ; null pour les anciens défis à mot écrit. */
  categoryKey: string | null
}

interface ConceptRow {
  key: string
  gloss_fr: string
  image_path: string | null
  category_key: string | null
}

/** Catégorie d'images, dans l'ordre du parcours. */
export interface Category {
  key: string
  name: string
  position: number
}

export async function listCategories(): Promise<Category[]> {
  const rows = unwrap(await supabase.from('categories').select('key, name_fr, position').order('position'))
  return rows.map((r) => ({ key: r.key, name: r.name_fr, position: r.position }))
}

export async function listChallenges(languageCode: string): Promise<Challenge[]> {
  const rows = unwrap(
    await supabase
      .from('challenges')
      .select(
        'id, language_code, position, instruction_key, concept_id, concepts!challenges_concept_id_fkey(key, gloss_fr, image_path, category_key), linguistic_items(text, concept_id, concepts(key, gloss_fr, image_path, category_key))',
      )
      .eq('language_code', languageCode)
      .order('position'),
  )
  return rows.map((r) => {
    const item = r.linguistic_items
    const concept: ConceptRow | null | undefined = r.concepts ?? item?.concepts
    const conceptId = r.concept_id ?? item?.concept_id
    if (!concept || !conceptId) {
      throw new ServiceError('unknown', 'Défi incomplet : concept introuvable.')
    }
    return {
      id: r.id,
      languageCode: r.language_code,
      position: r.position,
      instructionKey: r.instruction_key,
      text: item?.text ?? null,
      conceptId,
      conceptKey: concept.key,
      gloss: concept.gloss_fr,
      imagePath: concept.image_path,
      categoryKey: concept.category_key,
    }
  })
}

export interface QuizResult {
  correct: boolean
  xpAwarded: number // 0 si déjà réussi aujourd'hui ou si la réponse est fausse
}

/**
 * Quiz (activité non vocale, ouverte aux mineurs) : le serveur vérifie que
 * le concept choisi est bien celui du défi. XP au plus une fois par défi et par jour.
 */
export async function answerQuiz(challengeId: string, conceptId: string): Promise<QuizResult> {
  const rows = unwrap(await supabase.rpc('answer_quiz', { p_challenge_id: challengeId, p_concept_id: conceptId }))
  const row = rows[0]
  if (!row) throw new ServiceError('unknown', 'Réponse du quiz illisible.')
  return { correct: row.correct, xpAwarded: row.xp_awarded }
}
