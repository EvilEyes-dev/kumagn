import { supabase } from '../lib/supabase'
import { check, unwrap } from './errors'

/**
 * Langues cibles et progression. Langue d'INTERFACE ≠ langue CIBLE : la
 * première est un réglage local du navigateur, seule la seconde vit ici.
 */

export interface TargetLanguage {
  code: string
  name: string
  /** Disponible ET dotée d'au moins un défi actif : seule condition pour commencer. */
  canStart: boolean
  inPreparation: boolean
}

export async function listTargetLanguages(): Promise<TargetLanguage[]> {
  const [languages, challenges] = await Promise.all([
    supabase.from('languages').select('code, name_fr, status, sort_order').order('sort_order'),
    supabase.from('challenges').select('language_code'), // RLS : défis actifs uniquement
  ])
  const withContent = new Set(unwrap(challenges).map((c) => c.language_code))
  return unwrap(languages).map((l) => ({
    code: l.code,
    name: l.name_fr,
    canStart: l.status === 'available' && withContent.has(l.code),
    inPreparation: l.status === 'in_preparation',
  }))
}

/**
 * Commence une langue ou reprend sa progression (jamais réinitialisée), puis
 * en fait la langue active. Refusé par le serveur si la langue est en préparation.
 */
export async function startOrResumeLanguage(code: string): Promise<void> {
  check(await supabase.rpc('start_or_resume_language', { p_language_code: code }))
}

export interface CompanionStage {
  stage: number
  minXp: number
  label: string
}

export interface LanguageProgress {
  languageCode: string
  languageName: string
  xp: number
  /** Stade du compagnon de CETTE langue, calculé par le serveur. */
  companionStage: number
  /** XP à atteindre pour le stade suivant ; null au dernier stade. */
  nextStageXp: number | null
}

export async function listMyProgress(): Promise<LanguageProgress[]> {
  const rows = unwrap(
    await supabase
      .from('my_language_progress')
      .select('language_code, language_name, xp, companion_stage, next_stage_xp')
      .order('language_code'),
  )
  const out: LanguageProgress[] = []
  for (const r of rows) {
    // Colonnes de vue : nullables pour le générateur, jamais nulles en pratique.
    if (r.language_code === null || r.language_name === null || r.xp === null || r.companion_stage === null) continue
    out.push({
      languageCode: r.language_code,
      languageName: r.language_name,
      xp: r.xp,
      companionStage: r.companion_stage,
      nextStageXp: r.next_stage_xp,
    })
  }
  return out
}

export async function listCompanionStages(): Promise<CompanionStage[]> {
  const rows = unwrap(await supabase.from('companion_stages').select('stage, min_xp, label_fr').order('stage'))
  return rows.map((r) => ({ stage: r.stage, minXp: r.min_xp, label: r.label_fr }))
}

/**
 * Dates de mes gains d'XP (RLS : uniquement les miens), du plus récent au plus
 * ancien. Sert à la série de jours et à l'objectif du jour, calculés côté client.
 */
/** Un gain d'XP : sa date, son origine et son montant (série et objectifs du jour). */
export interface ActivityEvent {
  createdAt: string
  source: 'contribution' | 'review' | 'quiz'
  amount: number
}

/** Mes derniers gains d'XP, du plus récent au plus ancien (RLS : uniquement les miens). */
export async function listMyActivity(limit = 500): Promise<ActivityEvent[]> {
  const rows = unwrap(
    await supabase.from('xp_events').select('created_at, source, amount').order('created_at', { ascending: false }).limit(limit),
  )
  return rows.map((r) => ({ createdAt: r.created_at, source: r.source, amount: r.amount }))
}
