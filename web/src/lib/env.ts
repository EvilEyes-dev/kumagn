/**
 * Lecture typée de la configuration Supabase exposée au navigateur.
 *
 * Seules les variables préfixées VITE_ sont incluses dans le bundle :
 * elles sont donc PUBLIQUES. On n'y met jamais de clé privilégiée
 * (service_role, secret key). La clé "anon"/"publishable" est conçue pour
 * être publique : la sécurité repose sur les politiques RLS côté base.
 *
 * Cette lecture NE LÈVE PAS d'exception : une configuration absente ou
 * dangereuse est signalée par un résultat explicite, affiché par l'écran
 * « configuration manquante » du jeu, au lieu d'un écran blanc.
 */
export type SupabaseConfig =
  | { ok: true; url: string; key: string }
  | { ok: false; reason: 'missing' | 'privileged_key'; message: string }

/** Rôle porté par une clé au format JWT (clés « legacy » anon / service_role). */
function jwtRole(key: string): string | null {
  const payload = key.split('.')[1]
  if (!key.startsWith('eyJ') || !payload) return null
  try {
    const json: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    if (typeof json === 'object' && json !== null && 'role' in json && typeof json.role === 'string') return json.role
  } catch {
    return null
  }
  return null
}

export function readSupabaseConfig(): SupabaseConfig {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''
  const missing = [
    url === '' ? 'VITE_SUPABASE_URL' : null,
    key === '' ? 'VITE_SUPABASE_PUBLISHABLE_KEY' : null,
  ].filter((n): n is string => n !== null)

  if (missing.length > 0) {
    return {
      ok: false,
      reason: 'missing',
      message: `Variable(s) manquante(s) : ${missing.join(', ')}. Renseigne-les dans web/.env.local (voir le README).`,
    }
  }
  // Garde-fou : refuse toute clé privilégiée collée par erreur
  // (clé secrète sb_secret_… ou JWT dont le rôle est service_role).
  if (key.startsWith('sb_secret_') || jwtRole(key) === 'service_role') {
    return {
      ok: false,
      reason: 'privileged_key',
      message: 'Clé privilégiée détectée dans le frontend. Utilise uniquement la clé publishable (ou anon).',
    }
  }
  return { ok: true, url, key }
}
