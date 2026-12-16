import { useNavigate } from 'react-router'
import type { TargetLanguage } from '../../services/progress'
import { PrimaryButton } from '../../stitch/Buttons'
import { ChoiceCard } from '../../stitch/ChoiceCard'
import { StitchShell, TopBar } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { useLanguageChoice } from './useLanguageChoice'

/**
 * Choix de langue (/langue), maquettes choix_de_langue(_desktop).html.
 *   mobile  : sections empilées, bouton pleine largeur en bas ;
 *   desktop : 2 colonnes (interface 5/12, langue cible 7/12), bouton à droite.
 * Interface : français uniquement (règle validée : pas de choix « English »).
 * Langues cibles : celles de la base (soussou, pular, malinké ; kissi et guerzé
 * en préparation, affichés mais pas sélectionnables).
 */
export default function LanguagePage() {
  const navigate = useNavigate()
  const { state, reload, selected, setSelected, confirm, saving, saveError } = useLanguageChoice()
  const languages = state.status === 'ready' ? state.languages : []
  const selectedLanguage = languages.find((l) => l.code === selected)

  const onContinue = async () => {
    if (await confirm()) navigate('/accueil')
  }

  return (
    <StitchShell bottomNav={false} width="4xl">
      <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Choix de langue" />

      {state.status === 'loading' && <Loading label="Chargement des langues…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}

      {state.status === 'ready' && (
        <div className="grid gap-gutter-lg lg:grid-cols-12 lg:items-start lg:gap-gutter-xl">
          <fieldset className="min-w-0 flex flex-col gap-gutter-sm lg:gap-gutter-md lg:col-span-5">
            <SectionTitle step={1} title="Langue de l'interface" hint="Pour lire les menus et les instructions." />
            <ChoiceCard name="interface" value="fr" checked title="Français" compact />
          </fieldset>

          <fieldset className="min-w-0 flex flex-col gap-gutter-sm lg:gap-gutter-md lg:col-span-7">
            <SectionTitle
              step={2}
              title="Langue à apprendre"
              hint="Choisis la langue que tu souhaites découvrir et préserver."
            />
            {languages.map((language) => (
              <ChoiceCard
                key={language.code}
                name="target"
                value={language.code}
                checked={selected === language.code}
                disabled={!language.canStart}
                onSelect={setSelected}
                title={language.name}
                badge={<LanguageBadge language={language} />}
                description={describe(language)}
              />
            ))}
          </fieldset>
        </div>
      )}

      {state.status === 'ready' && (
        <footer className="mt-auto pt-gutter-lg flex flex-col gap-gutter-sm lg:items-end">
          {saveError !== null && <ErrorNotice error={saveError} />}
          <PrimaryButton
            onClick={() => void onContinue()}
            disabled={!selectedLanguage}
            busy={saving}
            className="w-full lg:w-auto"
          >
            {selectedLanguage ? `Continuer en ${selectedLanguage.name}` : 'Choisis une langue'}
          </PrimaryButton>
        </footer>
      )}
    </StitchShell>
  )
}

function SectionTitle({ step, title, hint }: { step: number; title: string; hint: string }) {
  return (
    <legend className="contents">
      <span className="flex flex-col gap-gutter-xs">
        <span className="font-title text-title-md text-on-surface">
          {step}. {title}
        </span>
        <span className="font-body text-body-md text-on-surface-variant">{hint}</span>
      </span>
    </legend>
  )
}

function LanguageBadge({ language }: { language: TargetLanguage }) {
  if (language.canStart) {
    return <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface font-body text-label-sm">Disponible</span>
  }
  return (
    <span className="px-2.5 py-0.5 rounded-full bg-accent-soft text-on-accent-soft font-body text-label-sm">
      {language.inPreparation ? 'En préparation' : 'Pas encore de défi'}
    </span>
  )
}

function describe(language: TargetLanguage): string {
  if (language.canStart) return 'Défis de prononciation, collection de mots et Kémo'
  return language.inPreparation ? 'Bientôt disponible' : 'Aucun défi pour le moment'
}
