import { supabase } from '../lib/supabase'
import type { Enums } from '../lib/database.types'
import { toServiceError, unwrap, unwrapNullable } from './errors'

/**
 * Évaluation communautaire (adultes uniquement). Le serveur choisit
 * l'enregistrement ; l'évaluateur ne reçoit qu'un chemin opaque, jamais
 * l'identité de l'auteur.
 *
 * Audio : téléchargement AUTHENTIFIÉ uniquement (droits vérifiés à chaque
 * requête par les politiques Storage). Aucune URL signée : une URL signée
 * resterait valable après un avis rendu ou un retrait. Limite : un fichier
 * déjà téléchargé reste dans le navigateur de l'évaluateur.
 */
const BUCKET = 'recordings'

export type ReviewVerdict = Enums<'review_verdict'>
export type ReviewReason = Enums<'review_reason'>

export interface ReviewAssignment {
  assignmentId: string
  contributionId: string
  /** Mot écrit attendu ; null pour une réponse à une image. */
  itemText: string | null
  /** Concept : sens en français et image à montrer à l'évaluateur. */
  conceptId: string
  gloss: string
  imagePath: string | null
  storagePath: string
  expiresAt: string
}

/** Renvoie l'affectation active ou en crée une ; null s'il n'y a rien à évaluer. */
export async function requestReview(languageCode: string): Promise<ReviewAssignment | null> {
  const rows = unwrap(await supabase.rpc('request_review', { p_language_code: languageCode }))
  const r = rows[0]
  if (!r) return null
  return {
    assignmentId: r.assignment_id,
    contributionId: r.contribution_id,
    // Le générateur déclare ces champs non nuls ; item_text est NULL pour une image.
    itemText: (r.item_text as string | null) ?? null,
    conceptId: r.concept_id,
    gloss: r.concept_gloss,
    imagePath: (r.image_path as string | null) ?? null,
    storagePath: r.storage_path,
    expiresAt: r.expires_at,
  }
}

/** Téléchargement authentifié : refusé dès que l'affectation n'est plus active. */
export async function downloadAssignmentAudio(storagePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(BUCKET).download(storagePath)
  if (error) throw toServiceError(error)
  return data
}

/** Nombre d'avis rendus par l'utilisateur (RLS : uniquement les siens). */
export async function countMyReviews(): Promise<number> {
  const { count, error } = await supabase.from('reviews').select('id', { count: 'exact', head: true })
  if (error) throw toServiceError(error)
  return count ?? 0
}

export type ReviewOutcome = 'recorded' | 'no_longer_available'

/**
 * Rend un avis. « no_longer_available » : l'auteur a retiré son consentement
 * entre-temps ; l'affectation est fermée sans verdict ni XP (RPC → NULL).
 */
export async function submitReview(
  assignmentId: string,
  verdict: ReviewVerdict,
  reason?: ReviewReason,
): Promise<ReviewOutcome> {
  const args = reason === undefined
    ? { p_assignment_id: assignmentId, p_verdict: verdict }
    : { p_assignment_id: assignmentId, p_verdict: verdict, p_reason: reason }
  // Le générateur déclare un retour non nul ; la RPC peut renvoyer NULL (A3),
  // ou une ligne aux champs nuls selon la sérialisation PostgREST.
  const row = unwrapNullable(await supabase.rpc('submit_review', args)) as { id: string | null } | null
  return row?.id ? 'recorded' : 'no_longer_available'
}
