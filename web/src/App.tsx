import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type ConnectionState = 'checking' | 'ok' | 'error'

/**
 * Écran temporaire : vérifie seulement que le frontend joint Supabase.
 * Il sera remplacé par le routing (auth → consentement → enregistrement).
 */
export default function App() {
  const [state, setState] = useState<ConnectionState>('checking')

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ error }) => setState(error ? 'error' : 'ok'))
      .catch(() => setState('error'))
  }, [])

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-2 p-6">
      <h1 className="text-2xl font-semibold">SoussouVoice</h1>
      <p className="text-sm text-neutral-600">
        Connexion Supabase :{' '}
        {state === 'checking' ? 'vérification…' : state === 'ok' ? 'OK' : 'erreur'}
      </p>
    </main>
  )
}
