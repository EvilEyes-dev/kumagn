import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { EmptyState, Loading } from './stitch/States'
import { PrimaryButton } from './stitch/Buttons'
import { StitchShell } from './stitch/Layout'

// Écrans chargés à la demande : chaque écran (et Supabase) n'est téléchargé que s'il est ouvert.
const AuthLayout = lazy(() => import('./features/auth/AuthLayout'))
const LoginPage = lazy(() => import('./features/auth/LoginPage'))
const SignupPage = lazy(() => import('./features/auth/SignupPage'))
const ForgotPasswordPage = lazy(() => import('./features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./features/auth/ResetPasswordPage'))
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
const PlayerOnly = lazy(() => import('./features/auth/guards').then((m) => ({ default: m.PlayerOnly })))
const RequireValidator = lazy(() => import('./features/auth/guards').then((m) => ({ default: m.RequireValidator })))

// Aperçu des composants Stitch : uniquement en développement (absent du build).
const StitchPreview = import.meta.env.DEV ? lazy(() => import('./stitch/StitchPreview')) : null

/**
 * Routes :
 *   /connexion, /inscription   authentification (visiteurs non connectés)
 *   /mot-de-passe-oublie       demande d'un lien de réinitialisation (visiteurs)
 *   /nouveau-mot-de-passe      choix du nouveau mot de passe (ouvert par le lien reçu)
 *   /accueil                   accueil du jeu KUMAGN (point d'arrivée après connexion)
 *   /defi                      défi de prononciation (autorisations avant la première voix)
 *   /profil                    profil : autorisations, enregistrements, déconnexion
 *   /collection                parcours des catégories d'images
 *   /collection/:categorie     images d'une catégorie ouverte
 *   /langue                    choix de la langue cible
 *   /valider                   validation communautaire (adultes)
 *   /compagnon                 évolution de Kémo
 *   /linguiste                 Espace linguiste (rôle validator ; le serveur vérifie aussi le rôle)
 *   /compte                    ancienne adresse, redirigée vers /profil
 *   /                          bienvenue (visiteurs) ; un joueur connecté va à l'accueil
 * Toutes les routes du jeu exigent une session (RequireSession). Les écrans de joueur
 * (PlayerOnly) renvoient un linguiste vers /linguiste : son interface se limite à
 * l'Espace linguiste et au Profil.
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
        <Route path="/mot-de-passe-oublie" element={<Lazy><GuestOnly><ForgotPasswordPage /></GuestOnly></Lazy>} />
        {/* Ni GuestOnly ni RequireSession : le lien reçu par e-mail ouvre une session temporaire. */}
        <Route path="/nouveau-mot-de-passe" element={<Lazy><ResetPasswordPage /></Lazy>} />
        <Route path="/compte" element={<Navigate to="/profil" replace />} />
        <Route path="/accueil" element={<Lazy><RequireSession><PlayerOnly><HomePage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/defi" element={<Lazy><RequireSession><PlayerOnly><ChallengePage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/collection" element={<Lazy><RequireSession><PlayerOnly><CollectionPage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/collection/:categorie" element={<Lazy><RequireSession><PlayerOnly><CollectionPage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/profil" element={<Lazy><RequireSession><ProfilePage /></RequireSession></Lazy>} />
        <Route path="/langue" element={<Lazy><RequireSession><PlayerOnly><LanguagePage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/compagnon" element={<Lazy><RequireSession><PlayerOnly><CompanionPage /></PlayerOnly></RequireSession></Lazy>} />
        <Route path="/linguiste" element={<Lazy><RequireSession><RequireValidator><LinguistPage /></RequireValidator></RequireSession></Lazy>} />
        <Route path="/valider" element={<Lazy><RequireSession><PlayerOnly><ReviewPage /></PlayerOnly></RequireSession></Lazy>} />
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
