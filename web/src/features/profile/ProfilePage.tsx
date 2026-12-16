import { useState } from 'react'
import { Link } from 'react-router'
import { SignOutButton } from '../../auth/SignOutButton'
import { useSession } from '../../auth/session'
import type { MyContribution } from '../../services/contributions'
import { SecondaryButton } from '../../stitch/Buttons'
import { CardLink } from '../../stitch/Card'
import { ConceptImage } from '../../stitch/ConceptImage'
import { Icon } from '../../stitch/Icon'
import { StatusChip } from '../../stitch/Indicators'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { COLLECTION_COPY, SHARE_FOR_REVIEW, REVIEW_COPIES, UNUSED_COPIES } from '../consent/consentCopy'
import { ConsentRow } from '../consent/ConsentRow'
import { contributionStatus, isUnshared } from '../contributions/statusLabel'
import { PseudonymEditor } from './PseudonymEditor'
import { useProfileData, type ProfileData } from './useProfileData'

const CARD = 'bg-surface-container text-on-surface-container rounded-xl border border-outline'

/**
 * Profil et paramètres (/profil), maquettes profil_et_param_tres(_desktop).html.
 * Écarts assumés : pas de pseudonyme, de niveau ni de série (absents du
 * serveur) ; pas d'« effets sonores » ni de « rappel » (aucune fonctionnalité) ;
 * six autorisations distinctes au lieu d'une seule bascule ; retrait des
 * enregistrements ; déconnexion.
 */
export default function ProfilePage() {
  const { state, reload, pending, actionError, changeConsent, changePseudonym, share, withdraw } = useProfileData()
  return (
    <StitchShell>
      <div className="w-full lg:max-w-4xl lg:mx-auto flex flex-col gap-gutter-lg">
        <h1 className="sr-only">Profil et paramètres</h1>
        {state.status === 'loading' && <Loading label="Chargement de ton profil…" />}
        {state.status === 'error' && <ErrorNotice error={state.error} onRetry={reload} />}
        {state.status === 'ready' && (() => {
          // Un linguiste ne joue pas : ni langue de jeu, ni défis. Il garde l'accès à ce qui le
          // concerne encore (enregistrements envoyés avant son rôle, autorisations accordées), pour
          // pouvoir les retirer.
          const linguist = state.data.profile.role === 'validator'
          const hasRecordings = state.data.contributions.some((c) => c.status !== 'withdrawn')
          const isGranted = (scope: string) => state.data.consents.some((c) => c.scope === scope && c.granted)
          const consentCopies = [
            COLLECTION_COPY,
            ...REVIEW_COPIES,
            // Non demandées par KUMAGN : visibles seulement si accordées un jour, pour les retirer.
            ...UNUSED_COPIES.filter((copy) => isGranted(copy.scope)),
          ].filter((copy) => !linguist || isGranted(copy.scope))
          return (
          <>
            {linguist ? (
              <LinguistIdentity pseudonym={state.data.profile.pseudonym} onRename={changePseudonym} />
            ) : (
              <Identity data={state.data} onRename={changePseudonym} />
            )}
            <div className="grid gap-gutter-lg lg:grid-cols-2 lg:items-start">
              <div className="flex flex-col gap-gutter-lg">
                {linguist ? (
                  <section aria-labelledby="role" className="flex flex-col gap-gutter-sm">
                    <h2 id="role" className="font-title text-title-md text-on-surface">Ton rôle</h2>
                    <CardLink
                      to="/linguiste"
                      icon="verified"
                      title="Espace linguiste"
                      description="Décisions officielles sur les enregistrements"
                    />
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">
                      En tant que linguiste, tu ne joues pas : tu rends les décisions officielles. Tu ne peux jamais
                      décider sur ta propre voix, ni sur un enregistrement que tu as déjà évalué comme joueur.
                    </p>
                  </section>
                ) : (
                  <LanguageSection data={state.data} />
                )}
                {(!linguist || hasRecordings) && (
                  <RecordingsSection
                    contributions={state.data.contributions}
                    languageNames={state.data.languageNames}
                    linguisticReviewGranted={isGranted('linguistic_review')}
                    pending={pending}
                    onWithdraw={withdraw}
                    onShare={share}
                  />
                )}
              </div>
              <div className="flex flex-col gap-gutter-lg">
                {consentCopies.length > 0 && (
                <section aria-labelledby="autorisations" className="flex flex-col gap-gutter-sm">
                  <h2 id="autorisations" className="font-title text-title-md text-on-surface">Autorisations</h2>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty">
                    Chaque autorisation est indépendante et s'applique dès que tu la modifies. Les trois premières
                    sont nécessaires pour jouer : si tu en retires une, le jeu s'arrête jusqu'à ce que tu les
                    acceptes à nouveau.
                  </p>
                  <p className="flex items-start gap-gutter-xs font-body text-label-sm text-on-surface-variant">
                    <Icon name={state.data.profile.isAdultAttested ? 'check_circle' : 'info'} size={16} className="text-primary shrink-0 mt-px" />
                    {state.data.profile.isAdultAttested
                      ? 'Majorité attestée : défis vocaux et écoute des voix disponibles.'
                      : 'Majorité non attestée : les défis vocaux et l’écoute des voix ne sont pas disponibles.'}
                  </p>
                  {actionError !== null && <ErrorNotice error={actionError} />}
                  {consentCopies.map((copy) => (
                    <ConsentRow
                      key={copy.scope}
                      copy={copy}
                      consents={state.data.consents}
                      checked={state.data.consents.some((c) => c.scope === copy.scope && c.granted)}
                      onChange={changeConsent}
                      busy={pending === `consent:${copy.scope}`}
                      note={NOTES[copy.scope]}
                    />
                  ))}
                </section>
                )}
                <section aria-labelledby="compte" className="flex flex-col gap-gutter-sm">
                  <h2 id="compte" className="font-title text-title-md text-on-surface">Compte</h2>
                  <AccountEmail />
                  <SignOutButton fullWidth />
                </section>
              </div>
            </div>
          </>
          )
        })()}
      </div>
    </StitchShell>
  )
}

/** Effets d'un retrait, dits au moment où l'on peut agir. */
const NOTES: Partial<Record<string, string>> = {
  collection:
    'Retirer cette autorisation empêche tout nouvel enregistrement. Pour supprimer un enregistrement déjà envoyé, retire-le dans « Mes enregistrements ».',
  community_review:
    'Si tu la retires, tes enregistrements qui attendent encore l’avis des joueurs passent directement à la validation linguistique, même si tu la réactives plus tard.',
}

function Avatar({ name }: { name: string | null }) {
  return (
    <span className="w-16 h-16 rounded-full bg-primary-soft text-on-primary-soft flex items-center justify-center shrink-0 font-headline text-headline-lg" aria-hidden="true">
      {(name?.[0] ?? '?').toUpperCase()}
    </span>
  )
}

function Identity({ data, onRename }: { data: ProfileData; onRename: (value: string) => Promise<void> }) {
  const recordedWords = new Set(data.contributions.filter((c) => c.status !== 'withdrawn').map((c) => c.challengeId)).size
  return (
    <section
      aria-label="Ton profil"
      className="flex flex-col gap-gutter-md lg:flex-row lg:items-center lg:justify-between lg:bg-surface-container lg:rounded-xl lg:border lg:border-outline lg:p-gutter-lg lg:shadow-sm"
    >
      <div className={`${CARD} shadow-sm p-gutter-lg flex items-center gap-gutter-md min-w-0 lg:bg-transparent lg:border-0 lg:p-0 lg:shadow-none`}>
        <Avatar name={data.profile.pseudonym} />
        <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
          <PseudonymEditor pseudonym={data.profile.pseudonym} onSave={onRename} />
          <p className="font-body text-body-md text-on-surface-variant tabular-nums">
            {data.progress ? `${data.progress.xp} XP · Kémo ${data.stage?.label ?? ''}` : 'Aucune langue choisie'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-gutter-md shrink-0">
        <Stat value={recordedWords} label={recordedWords > 1 ? 'Mots enregistrés' : 'Mot enregistré'} accent />
        <Stat value={data.reviewsCount} label={data.reviewsCount > 1 ? 'Avis donnés' : 'Avis donné'} />
      </div>
    </section>
  )
}

/** En-tête du profil d'un linguiste : pas d'XP ni de Kémo, il ne joue pas. */
function LinguistIdentity({ pseudonym, onRename }: { pseudonym: string | null; onRename: (value: string) => Promise<void> }) {
  return (
    <section
      aria-label="Ton profil"
      className={`${CARD} shadow-sm p-gutter-lg flex items-center gap-gutter-md min-w-0`}
    >
      <span className="w-16 h-16 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0" aria-hidden="true">
        <Icon name="verified" size={32} filled />
      </span>
      <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
        <PseudonymEditor pseudonym={pseudonym} onSave={onRename} />
        <p className="font-body text-body-md text-on-surface-variant">Linguiste</p>
      </div>
    </section>
  )
}

/** L'e-mail ne sert qu'à se connecter : affiché discrètement, à côté de la déconnexion. */
function AccountEmail() {
  const session = useSession()
  const email = session.status === 'signed_in' ? (session.session.user.email ?? '') : ''
  return (
    <p className="font-body text-label-sm text-on-surface-variant break-all">
      E-mail de connexion : {email}
    </p>
  )
}

function Stat({ value, label, accent = false }: { value: number; label: string; accent?: boolean }) {
  return (
    <div className={`${CARD} lg:bg-surface p-gutter-lg lg:px-5 lg:py-3 flex flex-col`}>
      <span className={`font-headline text-headline-lg lg:text-headline-md tabular-nums ${accent ? 'text-primary' : 'text-on-surface'}`}>{value}</span>
      <span className="font-body text-body-md lg:text-label-sm text-on-surface-variant">{label}</span>
    </div>
  )
}

function LanguageSection({ data }: { data: ProfileData }) {
  return (
    <section aria-labelledby="langues" className="flex flex-col gap-gutter-sm">
      <h2 id="langues" className="font-title text-title-md text-on-surface">Langue</h2>
      <Link
        to="/langue"
        className={`${CARD} p-gutter-md hover:border-primary transition-colors duration-state-change ease-state-change flex items-center justify-between gap-gutter-md`}
      >
        <span className="flex flex-col gap-gutter-xs">
          <span className="font-body text-body-lg text-on-surface">{data.progress?.languageName ?? 'Aucune langue choisie'}</span>
          <span className="font-body text-label-sm text-on-surface-variant">Interface : Français</span>
        </span>
        <span className="inline-flex items-center gap-1 text-primary">
          <span className="font-body text-label-sm">{data.progress ? 'Modifier' : 'Choisir'}</span>
          <Icon name="chevron_right" size={18} />
        </span>
      </Link>
    </section>
  )
}

function RecordingsSection({
  contributions,
  languageNames,
  linguisticReviewGranted,
  pending,
  onWithdraw,
  onShare,
}: {
  contributions: MyContribution[]
  languageNames: Record<string, string>
  linguisticReviewGranted: boolean
  pending: string | null
  onWithdraw: (id: string) => void
  onShare: () => void
}) {
  const [confirming, setConfirming] = useState<string | null>(null)
  const active = contributions.filter((c) => c.status !== 'withdrawn')
  const withdrawnCount = contributions.length - active.length
  const unshared = active.filter((c) => isUnshared(c, linguisticReviewGranted)).length
  return (
    <section aria-labelledby="enregistrements" className="flex flex-col gap-gutter-sm">
      <h2 id="enregistrements" className="font-title text-title-md text-on-surface">Mes enregistrements</h2>
      {unshared > 0 && (
        <div className={`${CARD} p-gutter-md flex flex-col items-start gap-gutter-sm`}>
          <p className="font-body text-body-md text-on-surface text-pretty">
            {unshared > 1
              ? `${unshared} réponses ne sont pas partagées : personne ne peut les écouter, elles ne seront donc jamais validées.`
              : 'Une réponse n’est pas partagée : personne ne peut l’écouter, elle ne sera donc jamais validée.'}
          </p>
          <p className="font-body text-label-sm text-on-surface-variant text-pretty">{SHARE_FOR_REVIEW.summary}</p>
          <SecondaryButton variant="soft" icon="groups" onClick={onShare} busy={pending === 'share'}>
            Partager ma voix pour vérification
          </SecondaryButton>
        </div>
      )}
      {active.length === 0 ? (
        <div className={`${CARD} p-gutter-md flex flex-col items-start gap-gutter-sm`}>
          <p className="font-body text-body-md text-on-surface-variant">Tu n'as encore envoyé aucun enregistrement.</p>
          <SecondaryButton variant="soft" icon="mic" to="/defi">
            Relever un défi
          </SecondaryButton>
        </div>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {active.map((c) => {
            const status = contributionStatus(c, linguisticReviewGranted)
            const busy = pending === `withdraw:${c.id}`
            return (
              <li key={c.id} className={`${CARD} p-gutter-md flex flex-col gap-gutter-sm`}>
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <ConceptImage imagePath={c.imagePath} gloss={c.gloss ?? c.itemText ?? ''} size="thumb" />
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-title text-title-md text-on-surface">{c.gloss ?? c.itemText}</span>
                      <span className="font-body text-label-sm text-on-surface-variant">
                        En {(languageNames[c.languageCode] ?? c.languageCode).toLowerCase()} · envoyé le{' '}
                        {new Date(c.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
                      </span>
                    </div>
                  </div>
                  {confirming !== c.id && (
                    <SecondaryButton variant="ghost" onClick={() => setConfirming(c.id)} className="min-h-0 py-1 px-2">
                      Retirer
                    </SecondaryButton>
                  )}
                </div>
                <div>
                  <StatusChip tone={status.tone}>{status.label}</StatusChip>
                </div>
                {confirming === c.id && (
                  <div role="alert" className="flex flex-col gap-gutter-sm p-gutter-md rounded-lg bg-error-container text-on-error-container">
                    <p className="font-body text-body-md text-pretty">
                      Retirer définitivement cet enregistrement ? Personne ne pourra plus l'écouter, il sera supprimé de nos
                      serveurs et exclu de tout usage. Ton XP est conservée. Une copie déjà écoutée par un évaluateur ne peut
                      pas être révoquée.
                    </p>
                    <div className="flex flex-wrap gap-gutter-sm">
                      <SecondaryButton variant="outline" icon="close" busy={busy} onClick={() => onWithdraw(c.id)}>
                        Retirer définitivement
                      </SecondaryButton>
                      <SecondaryButton variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>
                        Annuler
                      </SecondaryButton>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {withdrawnCount > 0 && (
        <p className="font-body text-label-sm text-on-surface-variant">
          {withdrawnCount > 1 ? `${withdrawnCount} enregistrements retirés` : '1 enregistrement retiré'}
        </p>
      )}
    </section>
  )
}
