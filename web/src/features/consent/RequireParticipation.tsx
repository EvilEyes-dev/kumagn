import { useEffect, useState, type ReactNode } from 'react'
import { SignOutButton } from '../../auth/SignOutButton'
import { useSession } from '../../auth/session'
import { PrimaryButton } from '../../stitch/Buttons'
import { Card } from '../../stitch/Card'
import { Icon } from '../../stitch/Icon'
import { Kemo } from '../../stitch/Kemo'
import { StitchShell } from '../../stitch/Layout'
import { ErrorNotice, Loading } from '../../stitch/States'
import { acceptParticipation, loadParticipation, PARTICIPATION_SCOPES, type ParticipationStatus } from './participation'

type State =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'needed'; participation: ParticipationStatus }
  | { status: 'complete' }

/**
 * Écrans de joueur : affichés seulement une fois la participation acceptée
 * (majorité + collecte + vérification). Sinon, l'écran « Avant de commencer »
 * s'affiche à leur place, juste après l'inscription comme à toute connexion.
 * Affichage seulement : le serveur exige déjà la majorité et la collecte pour
 * enregistrer, et la majorité pour écouter les voix.
 */
export function RequireParticipation({ children }: { children: ReactNode }) {
  const session = useSession()
  const userId = session.status === 'signed_in' ? session.session.user.id : null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (userId === null) return
    let cancelled = false
    loadParticipation(userId).then(
      (result) => {
        if (cancelled) return
        if (result === 'complete' || result.complete) setState({ status: 'complete' })
        else setState({ status: 'needed', participation: result })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [userId, attempt])

  if (state.status === 'complete') return children
  if (state.status === 'needed' && userId !== null) {
    return (
      <ParticipationScreen
        participation={state.participation}
        onAccept={() => acceptParticipation(state.participation, userId).then(() => setState({ status: 'complete' }))}
      />
    )
  }
  return (
    <StitchShell bottomNav={false} width="2xl">
      {state.status === 'error' ? (
        <ErrorNotice error={state.error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : (
        <Loading label="Chargement…" />
      )}
    </StitchShell>
  )
}

type IconName = Parameters<typeof Icon>[0]['name']

/** Comment se passe un défi : rien n'est envoyé sans l'accord du joueur. */
const HOW: { icon: IconName; text: string }[] = [
  { icon: 'visibility', text: 'Une image s’affiche : tu dis ce que tu vois, dans ta langue.' },
  { icon: 'refresh', text: 'Tu te réécoutes et tu recommences autant que tu veux. Rien n’est envoyé sans ton accord.' },
]

/** Ce que devient la voix : les engagements de KUMAGN. */
const TRUST: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: 'Elle est conservée de façon privée, sous un identifiant qui ne contient pas ton nom.' },
  {
    icon: 'groups',
    text: 'Elle est écoutée uniquement pour vérifier ta réponse : par d’autres joueurs adultes, qui ne connaissent pas ton nom, puis par des linguistes.',
  },
  { icon: 'shield', text: 'Elle n’est jamais publiée, ni utilisée pour entraîner une intelligence artificielle.' },
  { icon: 'undo', text: 'Tu gardes la main : tu peux retirer chacun de tes enregistrements à tout moment.' },
]

function PointList({ points }: { points: { icon: IconName; text: string }[] }) {
  return (
    <ul className="flex flex-col gap-gutter-sm">
      {points.map((p) => (
        <li key={p.text} className="flex items-start gap-gutter-sm">
          <span className="w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center shrink-0">
            <Icon name={p.icon} size={18} className="text-primary" />
          </span>
          <span className="pt-1 font-body text-body-md text-on-surface text-pretty">{p.text}</span>
        </li>
      ))}
    </ul>
  )
}

function ParticipationScreen({ participation, onAccept }: { participation: ParticipationStatus; onAccept: () => Promise<void> }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const texts = participation.consents.filter((c) => (PARTICIPATION_SCOPES as readonly string[]).includes(c.scope))

  const accept = async () => {
    setSaving(true)
    setError(null)
    try {
      await onAccept()
    } catch (e) {
      setError(e)
      setSaving(false)
    }
  }

  return (
    <StitchShell bottomNav={false} width="2xl">
      <header className="flex flex-col items-center text-center gap-gutter-sm">
        <Kemo pose={1} size="md" />
        <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">Avant de commencer</h1>
        <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">
          Bienvenue dans KUMAGN ! Ici, ta voix aide à faire vivre nos langues. Voici comment elle est utilisée.
        </p>
      </header>

      <Card as="section" label="Comment ça marche">
        <h2 className="font-title text-title-md text-on-surface mb-gutter-sm">Comment ça marche</h2>
        <PointList points={HOW} />
      </Card>

      <Card as="section" label="Ta voix est entre de bonnes mains">
        <h2 className="font-title text-title-md text-on-surface">Ta voix est entre de bonnes mains</h2>
        <p className="mt-gutter-xs mb-gutter-sm font-body text-body-md text-on-surface-variant text-pretty">
          C'est une donnée personnelle, et nous la traitons comme telle :
        </p>
        <PointList points={TRUST} />
        <details className="mt-gutter-md font-body text-label-sm text-on-surface-variant">
          <summary className="cursor-pointer text-primary underline underline-offset-2 w-fit">Lire les textes complets</summary>
          {texts.map((c) => (
            <p key={c.scope} className="pt-gutter-xs text-pretty">
              {c.text.body} <span className="whitespace-nowrap">(version {c.text.version})</span>
            </p>
          ))}
        </details>
      </Card>

      <p className="font-body text-body-md text-on-surface text-pretty">
        En appuyant sur « J'accepte et je commence », je certifie avoir <strong>18 ans ou plus</strong> et j'accepte que
        ma voix soit enregistrée et vérifiée comme décrit ci-dessus.
      </p>

      <footer className="mt-auto pt-gutter-sm flex flex-col gap-gutter-sm">
        {error !== null && <ErrorNotice error={error} />}
        <PrimaryButton onClick={() => void accept()} busy={saving} icon="check" fullWidth>
          J'accepte et je commence
        </PrimaryButton>
        <p className="font-body text-label-sm text-on-surface-variant text-center text-pretty">
          KUMAGN est réservé aux adultes. Si tu n'acceptes pas, aucune voix n'est enregistrée.
        </p>
        <SignOutButton fullWidth />
      </footer>
    </StitchShell>
  )
}
