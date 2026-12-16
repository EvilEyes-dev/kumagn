import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'

/**
 * Lien « mot de passe oublié » : Supabase (flux implicite) renvoie le joueur
 * avec « type=recovery » dans le fragment de l'adresse. AVANT le routeur et le
 * client Supabase (chargé à la demande, qui lit puis efface ce fragment),
 * l'adresse est réécrite vers /nouveau-mot-de-passe, fragment conservé : le
 * joueur arrive sur la bonne page même si Supabase l'a renvoyé vers l'accueil.
 */
// Lien expiré ou déjà utilisé : Supabase renvoie « error_code=otp_expired » (ou une autre erreur d'accès) ;
// la page du nouveau mot de passe l'explique et propose d'en demander un autre.
const authLinkError = /(^|[#&])error_code=otp_expired(&|$)/.test(window.location.hash) || /(^|[#&])error=access_denied(&|$)/.test(window.location.hash)
if (
  (/(^|[#&])type=recovery(&|$)/.test(window.location.hash) || authLinkError) &&
  window.location.pathname !== '/nouveau-mot-de-passe'
) {
  window.history.replaceState(window.history.state, '', `/nouveau-mot-de-passe${window.location.hash}`)
}

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Élément #root introuvable dans index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
