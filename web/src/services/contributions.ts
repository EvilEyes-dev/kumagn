import { supabase } from '../lib/supabase'
import type { Enums } from '../lib/database.types'
import type { PrecheckResult } from './audioPrecheck'
import { check, ServiceError, toServiceError, unwrap } from './errors'

/**
 * Contribution vocale, en trois étapes contrôlées par le serveur :
 *   1. begin_contribution  : clé de dépôt opaque (adulte + consentement collecte) ;
 *   2. dépôt Storage       : « c/{clé}.{ext} », une seule fois, jamais écrasé ;
 *   3. submit_contribution : contrôles serveur, puis XP.
 * Rien n'est envoyé avant que le joueur ait réécouté et validé sa prise.
 */
const BUCKET = 'recordings'

// Types acceptés par le bucket (liste exacte, sans paramètre de codec).
const EXTENSION_BY_MIME: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'mp4',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
}

export type ContributionStatus = Enums<'contribution_status'>
export type CommunityResult = Enums<'community_result'>

export interface MyContribution {
  id: string
  languageCode: string
  challengeId: string
  /** Mot écrit attendu ; null pour une réponse à une image. */
  itemText: string | null
  conceptId: string
  /** Sens en français et image du concept (null si non chargés). */
  gloss: string | null
  imagePath: string | null
  status: ContributionStatus
  communityResult: CommunityResult
  createdAt: string
  withdrawnAt: string | null
  audioDeletedAt: string | null
  storagePath: string
}

export async function submitRecording(challengeId: string, blob: Blob, precheck: PrecheckResult): Promise<MyContribution> {
  if (!precheck.ok) {
    throw new ServiceError('invalid', precheck.problems[0] ?? 'Pré-contrôle technique non satisfait.')
  }
  const mime = (blob.type.split(';')[0] ?? '').trim().toLowerCase()
  const extension = EXTENSION_BY_MIME[mime]
  if (!extension) throw new ServiceError('invalid', `Format audio non accepté (${mime || 'inconnu'}).`)

  const slots = unwrap(await supabase.rpc('begin_contribution', { p_challenge_id: challengeId }))
  const slot = slots[0]
  if (!slot) throw new ServiceError('unknown', 'Emplacement de dépôt non délivré.')

  const upload = await supabase.storage
    .from(BUCKET)
    .upload(`${slot.upload_prefix}.${extension}`, blob, { contentType: mime, upsert: false })
  if (upload.error) throw toServiceError(upload.error)

  const row = unwrap(
    await supabase.rpc('submit_contribution', {
      p_audio_key: slot.audio_key,
      p_duration_ms: precheck.durationMs,
      p_precheck: { ...precheck.metrics },
    }),
  )
  return toMyContribution(row)
}

export async function listMyContributions(): Promise<MyContribution[]> {
  const rows = unwrap(
    await supabase
      .from('contributions')
      .select(
        'id, language_code, challenge_id, item_text, concept_id, concepts!contributions_concept_id_fkey(gloss_fr, image_path), status, community_result, created_at, withdrawn_at, audio_deleted_at, storage_path',
      )
      .order('created_at', { ascending: false }),
  )
  return rows.map(toMyContribution)
}

/**
 * Retrait définitif : l'audio devient immédiatement inaccessible aux NOUVELLES
 * lectures et sa suppression est mise en file côté serveur. L'XP est conservée.
 * Une copie déjà téléchargée par quelqu'un ne peut pas être révoquée.
 */
export async function withdrawContribution(contributionId: string): Promise<void> {
  check(await supabase.rpc('withdraw_contribution', { p_contribution_id: contributionId }))
}

export type OfficialDecision = Enums<'official_decision'>

export interface MyDecision {
  contributionId: string
  decision: OfficialDecision
  justification: string | null // absente pour une acceptation
  decidedOn: string
}

/** Décisions officielles sur MES contributions, sans identifiant de linguiste. */
export async function listMyDecisions(): Promise<MyDecision[]> {
  const rows = unwrap(await supabase.rpc('my_contribution_decisions'))
  return rows.map((r) => ({
    contributionId: r.contribution_id,
    decision: r.decision,
    // Le générateur déclare ce champ non nul ; il est NULL pour « accepted ».
    justification: (r.justification as string | null) ?? null,
    decidedOn: r.decided_on,
  }))
}

interface ContributionRow {
  id: string
  language_code: string
  challenge_id: string
  item_text: string | null
  concept_id: string
  concepts?: { gloss_fr: string; image_path: string | null } | null
  status: ContributionStatus
  community_result: CommunityResult
  created_at: string
  withdrawn_at: string | null
  audio_deleted_at: string | null
  storage_path: string
}

function toMyContribution(r: ContributionRow): MyContribution {
  return {
    id: r.id,
    languageCode: r.language_code,
    challengeId: r.challenge_id,
    itemText: r.item_text,
    conceptId: r.concept_id,
    gloss: r.concepts?.gloss_fr ?? null,
    imagePath: r.concepts?.image_path ?? null,
    status: r.status,
    communityResult: r.community_result,
    createdAt: r.created_at,
    withdrawnAt: r.withdrawn_at,
    audioDeletedAt: r.audio_deleted_at,
    storagePath: r.storage_path,
  }
}
