import { supabase } from '../lib/supabase'
import { check, toServiceError, unwrap } from './errors'
import type { CommunityResult, ContributionStatus, OfficialDecision } from './contributions'

/**
 * Espace linguiste (rôle validator). Le serveur reste seul juge : la file et
 * les décisions passent par les RPC linguist_queue et decide_contribution, qui
 * vérifient le rôle, le consentement linguistique de l'auteur, l'absence de
 * conflit d'intérêts et l'isolation démo / réel. Aucune identité de compte
 * (auteur, évaluateur, linguiste) n'est lue ni affichée.
 */
export interface QueueEntry {
  contributionId: string
  languageCode: string
  /** Mot écrit attendu ; null pour une réponse à une image. */
  itemText: string | null
  conceptId: string
  gloss: string
  imagePath: string | null
  status: ContributionStatus
  communityResult: CommunityResult
  reviewsCorrect: number
  reviewsIncorrect: number
  reviewsUnsure: number
  storagePath: string
  submittedOn: string
}

/** File pseudonyme ; includeDecided ajoute les contributions déjà décidées. */
export async function listLinguistQueue(languageCode: string, includeDecided: boolean): Promise<QueueEntry[]> {
  const rows = unwrap(
    await supabase.rpc('linguist_queue', { p_language_code: languageCode, p_include_decided: includeDecided }),
  )
  return rows.map((r) => ({
    contributionId: r.contribution_id,
    languageCode: r.language_code,
    // Le générateur déclare ces champs non nuls ; item_text est NULL pour une image.
    itemText: (r.item_text as string | null) ?? null,
    conceptId: r.concept_id,
    gloss: r.concept_gloss,
    imagePath: (r.image_path as string | null) ?? null,
    status: r.status,
    communityResult: r.community_result,
    reviewsCorrect: r.reviews_correct,
    reviewsIncorrect: r.reviews_incorrect,
    reviewsUnsure: r.reviews_unsure,
    storagePath: r.storage_path,
    submittedOn: r.submitted_on,
  }))
}

export interface DecisionRecord {
  contributionId: string
  decision: OfficialDecision
  justification: string | null
  decidedAt: string
}

/**
 * Décisions officielles des contributions données (RLS : rôle validator).
 * decided_by n'est volontairement PAS lu : aucune identité de linguiste.
 */
export async function listDecisions(contributionIds: string[]): Promise<DecisionRecord[]> {
  if (contributionIds.length === 0) return []
  const rows = unwrap(
    await supabase
      .from('official_decisions')
      .select('contribution_id, decision, justification, created_at')
      .in('contribution_id', contributionIds)
      .order('created_at', { ascending: false }),
  )
  return rows.map((r) => ({
    contributionId: r.contribution_id,
    decision: r.decision,
    justification: r.justification,
    decidedAt: r.created_at,
  }))
}

/** Décision officielle ; justification obligatoire sauf pour « accepted » (vérifié par le serveur). */
export async function decide(contributionId: string, decision: OfficialDecision, justification?: string): Promise<void> {
  const args =
    justification === undefined
      ? { p_contribution_id: contributionId, p_decision: decision }
      : { p_contribution_id: contributionId, p_decision: decision, p_justification: justification }
  check(await supabase.rpc('decide_contribution', args))
}

/** Audio d'une contribution : téléchargement authentifié (politique Storage du linguiste). */
export async function downloadContributionAudio(storagePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from('recordings').download(storagePath)
  if (error) throw toServiceError(error)
  return data
}
