import { Outlet } from 'react-router'
import { SessionProvider } from '../../auth/SessionProvider'
import { useSession } from '../../auth/session'
import { ConfigMissing } from './guards'

/**
 * Mise en page des écrans du jeu : fournit la session à tous les écrans
 * enfants et affiche une erreur explicite si Supabase n'est pas configuré.
 * Chargée à la demande : la page introuvable n'embarque pas Supabase.
 */
export default function AuthLayout() {
  return (
    <SessionProvider>
      <ConfiguredOutlet />
    </SessionProvider>
  )
}

function ConfiguredOutlet() {
  const session = useSession()
  if (session.status === 'unconfigured') return <ConfigMissing message={session.message} />
  return <Outlet />
}
