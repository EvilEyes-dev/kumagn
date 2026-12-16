import { supabase } from '../lib/supabase'
import type { Enums } from '../lib/database.types'
import { check, unwrap } from './errors'

/**
 * Consentements : six finalités indépendantes, versionnées, en journal
 * append-only. Les textes actuels sont des BROUILLONS non validés
 * juridiquement (ils l'indiquent eux-mêmes).
 */
export type ConsentScope = Enums<'consent_scope'>

export interface ConsentText {
  id: string
  scope: ConsentScope
  version: string
  body: string
}

export interface ConsentState {
  scope: ConsentScope
  text: ConsentText
  /** Vrai seulement si le dernier choix porte sur la version ACTUELLE du texte. */
  granted: boolean
}

export async function listCurrentConsentTexts(): Promise<ConsentText[]> {
  const rows = unwrap(
    await supabase.from('consent_texts').select('id, scope, version, body_fr').eq('is_current', true).order('scope'),
  )
  return rows.map((r) => ({ id: r.id, scope: r.scope, version: r.version, body: r.body_fr }))
}

/**
 * État courant de chaque finalité, calculé comme côté serveur
 * (private.has_consent) : le dernier événement de la finalité compte, et il
 * n'est valide que s'il porte sur la version courante du texte.
 */
export async function getMyConsentStates(): Promise<ConsentState[]> {
  const [texts, events] = await Promise.all([
    supabase.from('consent_texts').select('id, scope, version, body_fr, is_current'),
    supabase.from('consent_events').select('id, consent_text_id, granted, created_at'),
  ])
  const allTexts = unwrap(texts)
  const myEvents = unwrap(events)
  const textById = new Map(allTexts.map((t) => [t.id, t]))

  const latestByScope = new Map<ConsentScope, { granted: boolean; isCurrent: boolean; at: string; id: number }>()
  for (const e of myEvents) {
    const t = textById.get(e.consent_text_id)
    if (!t) continue
    const prev = latestByScope.get(t.scope)
    if (!prev || e.created_at > prev.at || (e.created_at === prev.at && e.id > prev.id)) {
      latestByScope.set(t.scope, { granted: e.granted, isCurrent: t.is_current, at: e.created_at, id: e.id })
    }
  }

  return allTexts
    .filter((t) => t.is_current)
    .map((t) => {
      const latest = latestByScope.get(t.scope)
      return {
        scope: t.scope,
        text: { id: t.id, scope: t.scope, version: t.version, body: t.body_fr },
        granted: latest !== undefined && latest.granted && latest.isCurrent,
      }
    })
}

/** Accorder ou retirer une finalité (sur la version actuelle de son texte). */
export async function setConsent(consentTextId: string, granted: boolean): Promise<void> {
  check(await supabase.rpc('record_consent', { p_consent_text_id: consentTextId, p_granted: granted }))
}
