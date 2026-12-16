import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useSession } from '../../auth/session'
import { getMyProfile } from '../../services/auth'
import { PrimaryButton } from '../../stitch/Buttons'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'

/** Page vers laquelle revenir après connexion (transmise dans location.state). */
function returnPath(state: unknown): string {
  if (typeof state === 'object' && state !== null && 'from' in state && typeof state.from === 'string' && state.from.startsWith('/')) {
    return state.from
  }
  return '/accueil'
}

function SessionLoading() {
  return (
    <StitchShell bottomNav={false}>
      <Loading label="Vérification de ta session…" />
    </StitchShell>
  )
}

/**
 * Écrans réservés aux visiteurs non connectés (connexion, inscription).
 * Pendant la restauration de session : attente, sans redirection prématurée.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const session = useSession()
  const location = useLocation()
  if (session.status === 'loading') return <SessionLoading />
  if (session.status === 'signed_in') return <Navigate to={returnPath(location.state)} replace />
  return children
}

/** Écrans réservés aux utilisateurs connectés. */
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession()
  const location = useLocation()
  if (session.status === 'loading') return <SessionLoading />
  if (session.status !== 'signed_in') return <Navigate to="/connexion" replace state={{ from: location.pathname }} />
  return children
}

/**
 * Écrans réservés au rôle validator (Espace linguiste), à placer sous
 * RequireSession. Protection d'AFFICHAGE seulement : le serveur refuse de toute
 * façon la file et les décisions à tout autre rôle (42501).
 */
export function RequireValidator({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: 'loading' | 'allowed' | 'denied' } | { status: 'error'; error: unknown }>({
    status: 'loading',
  })
  useEffect(() => {
    let cancelled = false
    getMyProfile().then(
      (p) => {
        if (!cancelled) setState({ status: p.role === 'validator' ? 'allowed' : 'denied' })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [])

  if (state.status === 'allowed') return children
  return (
    <StitchShell>
      {state.status === 'loading' && <Loading label="Vérification de ton rôle…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} />}
      {state.status === 'denied' && (
        <EmptyState
          icon="lock"
          title="Espace réservé aux linguistes"
          action={
            <PrimaryButton to="/accueil" icon="home">
              Retour à l'accueil
            </PrimaryButton>
          }
        >
          Cet espace sert à rendre les décisions officielles sur les enregistrements. Il est accessible uniquement aux
          linguistes habilités.
        </EmptyState>
      )}
    </StitchShell>
  )
}

/** Configuration Supabase absente ou clé refusée : erreur explicite, pas de plantage. */
export function ConfigMissing({ message }: { message: string }) {
  return (
    <StitchShell bottomNav={false}>
      <EmptyState icon="error" title="Configuration Supabase manquante">
        <div className="flex flex-col gap-gutter-sm text-left">
          <p>{message}</p>
          <p>
            Lance Supabase en local, renseigne <code className="font-mono">VITE_SUPABASE_URL</code> et{' '}
            <code className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> (clé publishable affichée par{' '}
            <code className="font-mono">npx supabase status</code>), puis redémarre le serveur de développement.
          </p>
        </div>
      </EmptyState>
    </StitchShell>
  )
}
