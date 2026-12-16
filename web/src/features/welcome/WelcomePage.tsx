import { BrandLogo } from '../../stitch/BrandLogo'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Icon } from '../../stitch/Icon'
import { Kemo } from '../../stitch/Kemo'

/**
 * Bienvenue (/), visiteurs non connectés. Maquettes bienvenue(_desktop).html.
 *   mobile  : logo, Kémo, promesse, puis « Commencer » et « J'ai déjà un compte » ;
 *   desktop : logo en tête, promesse à gauche et Kémo à droite, pied de page.
 * Les langues du pied de page sont écrites en dur : un visiteur non connecté
 * ne peut pas lire la table des langues (RLS). À tenir à jour avec la base.
 */
export default function WelcomePage() {
  return (
    <div className="stitch">
      <div className="w-full max-w-md lg:max-w-6xl mx-auto min-h-dvh flex flex-col justify-between gap-gutter-lg px-page-margin lg:px-gutter-xl py-gutter-xl">
        <header className="flex justify-center lg:justify-start pt-gutter-md lg:pt-0">
          <BrandLogo variant="full" className="h-20 lg:h-14" />
        </header>

        <main className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg lg:grid lg:grid-cols-12 lg:items-center lg:text-left lg:gap-gutter-xl">
          <div className="lg:col-span-5 lg:order-2 flex justify-center">
            <div className="rounded-full bg-surface-container border border-outline shadow-sm p-gutter-sm">
              <Kemo pose={1} size="welcome" />
            </div>
          </div>
          <div className="lg:col-span-7 lg:order-1 flex flex-col items-center lg:items-start gap-gutter-md lg:gap-gutter-lg">
            <span className="hidden lg:inline-flex px-3 py-1 rounded-full bg-primary-soft text-on-primary-soft font-body text-label-sm">
              KUMAGN · Langues de Guinée
            </span>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-surface text-balance max-w-xl">
              Chaque voix fait grandir une langue.
            </h1>
            <div className="flex flex-col gap-gutter-sm max-w-lg font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">
              <p>
                <strong className="font-semibold text-on-surface">Chaque langue porte une histoire, une culture et une identité.</strong>{' '}
                Aujourd’hui, tu as l’opportunité de contribuer à leur avenir.
              </p>
              <p>
                Aux côtés de Kémo, ton compagnon calao, pars à la découverte d’un univers où chaque image raconte quelque
                chose et où chaque mot prononcé dans ta langue devient une contribution précieuse.
              </p>
              <p>Observe, exprime-toi, relève des défis et fais évoluer ton compagnon au fil de ton aventure.</p>
            </div>
            <p className="flex items-start gap-gutter-sm max-w-lg p-gutter-sm rounded-xl bg-surface-container border border-outline text-left font-body text-body-md text-on-surface text-pretty">
              <Icon name="shield" size={20} className="text-primary shrink-0 mt-0.5" />
              <span>
                Ta voix reste privée, sans ton nom. Elle est seulement écoutée par d'autres joueurs et par des linguistes
                pour vérifier ta réponse, et tu peux la retirer quand tu veux.
              </span>
            </p>
            <div className="hidden lg:flex items-center gap-gutter-md pt-gutter-sm">
              <PrimaryButton to="/inscription" icon="arrow_forward" iconPosition="end" className="px-8">
                Commencer
              </PrimaryButton>
              <SecondaryButton variant="outline" to="/connexion" className="min-h-14 px-6">
                J'ai déjà un compte
              </SecondaryButton>
            </div>
          </div>
        </main>

        <footer className="flex flex-col gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs lg:hidden">
            <PrimaryButton to="/inscription" icon="arrow_forward" iconPosition="end" fullWidth>
              Commencer
            </PrimaryButton>
            <SecondaryButton variant="ghost" to="/connexion" fullWidth>
              J'ai déjà un compte
            </SecondaryButton>
          </div>
          <div className="hidden lg:flex items-center justify-between border-t border-outline pt-gutter-md text-on-surface-variant font-body text-label-sm">
            <span>Préservation collaborative des langues de Guinée</span>
            <span>Soussou · Pular · Malinké · Kissi et Guerzé (en préparation)</span>
          </div>
        </footer>
      </div>
    </div>
  )
}
