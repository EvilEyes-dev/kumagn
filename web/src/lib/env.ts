/**
 * Lecture typée des variables d'environnement exposées au navigateur.
 *
 * Seules les variables préfixées VITE_ sont incluses dans le bundle :
 * elles sont donc PUBLIQUES. On n'y met jamais de clé privilégiée
 * (service_role, secret key). La clé "anon"/"publishable" est conçue pour
 * être publique : la sécurité repose sur les politiques RLS côté base.
 */

function requireEnv(name: string, value: string | undefined): string {
  if (!value || value.trim() === '') {
    throw new Error(
      `Variable d'environnement manquante : ${name}. Copie web/.env.example vers web/.env.local et renseigne-la.`,
    )
  }
  return value
}

const supabaseKey = requireEnv('VITE_SUPABASE_PUBLISHABLE_KEY', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

// Garde-fou : refuse de démarrer si une clé privilégiée a été collée par erreur.
if (supabaseKey.startsWith('sb_secret_') || supabaseKey.includes('service_role')) {
  throw new Error('Clé privilégiée détectée dans le frontend. Utilise uniquement la clé publishable/anon.')
}

export const env = {
  supabaseUrl: requireEnv('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
  supabaseKey,
} as const
