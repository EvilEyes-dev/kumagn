import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { EmptyState, Loading } from './stitch/States'
import { PrimaryButton } from './stitch/Buttons'
import { StitchShell } from './stitch/Layout'

// Écrans chargés à la demande : chaque écran (et Supabase) n'est téléchargé que s'il est ouvert.
const AuthLayout = lazy(() => import('./features/auth/AuthLayout'))
const LoginPage = lazy(() => import('./features/auth/LoginPage'))
const SignupPage = lazy(() => import('./features/auth/SignupPage'))
const HomePage = lazy(() => import('./features/home/HomePage'))
const LanguagePage = lazy(() => import('./features/language/LanguagePage'))
const ChallengePage = lazy(() => import('./features/challenge/ChallengePage'))
const ReviewPage = lazy(() => import('./features/review/ReviewPage'))
const ProfilePage = lazy(() => import('./features/profile/ProfilePage'))
const CollectionPage = lazy(() => import('./features/collection/CollectionPage'))
const CompanionPage = lazy(() => import('./features/companion/CompanionPage'))
const LinguistPage = lazy(() => import('./features/linguist/LinguistPage'))
const WelcomePage = lazy(() => import('./features/welcome/WelcomePage'))
const GuestOnly = lazy(() => import('./features/auth/guards').then((m) => ({ default: m.GuestOnly })))
const RequireSession = lazy(() => import('./features/auth/guards').then((m) => ({ default: m.RequireSession })))
const RequireValidator = lazy(() => import('./features/auth/guards').then((m) => ({ default: m.RequireValidator })))

// Aperçu des composants Stitch : uniquement en développement (absent du build).
const StitchPreview = import.meta.env.DEV ? lazy(() => import('./stitch/StitchPreview')) : null

/**
 * Routes :
 *   /connexion, /inscription   authentification (visiteurs non connectés)
 *   /accueil                   accueil du jeu KUMAGN (point d'arrivée après connexion)
 *   /defi                      défi de prononciation (autorisations avant la première voix)
 *   /profil                    profil : autorisations, enregistrements, déconnexion
 *   /collection                collection des mots et état de mes contributions
 *   /langue                    choix de la langue cible
 *   /valider                   validation communautaire (adultes)
 *   /compagnon                 évolution de Kémo
 *   /linguiste                 Espace linguiste (rôle validator ; le serveur vérifie aussi le rôle)
 *   /compte                    ancienne adresse, redirigée vers /profil
 *   /                          bienvenue (visiteurs) ; un joueur connecté va à l'accueil
 * Toutes les routes du jeu exigent une session (RequireSession).
 */
export default function App() {
  return (
    <Routes>
      <Route
        element={
          <Lazy>
            <AuthLayout />
          </Lazy>
        }
      >
        <Route path="/" element={<Lazy><GuestOnly><WelcomePage /></GuestOnly></Lazy>} />
        <Route path="/connexion" element={<Lazy><GuestOnly><LoginPage /></GuestOnly></Lazy>} />
        <Route path="/inscription" element={<Lazy><GuestOnly><SignupPage /></GuestOnly></Lazy>} />
        <Route path="/compte" element={<Navigate to="/profil" replace />} />
        <Route path="/accueil" element={<Lazy><RequireSession><HomePage /></RequireSession></Lazy>} />
        <Route path="/defi" element={<Lazy><RequireSession><ChallengePage /></RequireSession></Lazy>} />
        <Route path="/collection" element={<Lazy><RequireSession><CollectionPage /></RequireSession></Lazy>} />
        <Route path="/profil" element={<Lazy><RequireSession><ProfilePage /></RequireSession></Lazy>} />
        <Route path="/langue" element={<Lazy><RequireSession><LanguagePage /></RequireSession></Lazy>} />
        <Route path="/compagnon" element={<Lazy><RequireSession><CompanionPage /></RequireSession></Lazy>} />
        <Route path="/linguiste" element={<Lazy><RequireSession><RequireValidator><LinguistPage /></RequireValidator></RequireSession></Lazy>} />
        <Route path="/valider" element={<Lazy><RequireSession><ReviewPage /></RequireSession></Lazy>} />
      </Route>
      {StitchPreview && (
        <Route
          path="/stitch/apercu"
          element={
            <Suspense fallback={null}>
              <StitchPreview />
            </Suspense>
          }
        />
      )}
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

/** Chargement d'un écran du jeu, dans la coquille Stitch. */
function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <StitchShell bottomNav={false}>
          <Loading />
        </StitchShell>
      }
    >
      {children}
    </Suspense>
  )
}

function NotFound() {
  return (
    <StitchShell bottomNav={false}>
      <EmptyState
        icon="info"
        title="Page introuvable"
        action={
          <PrimaryButton to="/accueil" icon="home">
            Retour à l'accueil
          </PrimaryButton>
        }
      >
        Cet écran n'existe pas encore ou l'adresse est incorrecte.
      </EmptyState>
    </StitchShell>
  )
}
