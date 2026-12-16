import { useState, type ReactNode } from 'react'
import type { ReviewVerdict } from '../../services/reviews'
import { AudioButton } from '../../stitch/AudioButton'
import { ConceptImage } from '../../stitch/ConceptImage'
import { IconButton, PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { Icon } from '../../stitch/Icon'
import { Badge } from '../../stitch/Indicators'
import { Kemo } from '../../stitch/Kemo'
import { StitchShell } from '../../stitch/Layout'
import { EmptyState, ErrorNotice, Loading } from '../../stitch/States'
import { ChooseLanguageCard } from '../home/HomeCards'
import { GUARDIAN_NAME, GUARDIAN_XP } from './guardian'
import { useReviewSession, type ReviewItem } from './useReviewSession'

/**
 * Validation communautaire (/valider), maquettes validation_communautaire(_desktop).html.
 * Réponses : Correct, Incorrect, Je ne sais pas (non décisif). L'avis reste
 * provisoire : seule une décision d'un linguiste est officielle.
 * Aucune information sur l'auteur n'est affichée ni reçue.
 */
export default function ReviewPage() {
  const { state, next, answer, confirmAdult } = useReviewSession()

  return (
    <StitchShell bottomNav={false} width="2xl">
      <header className="flex items-center justify-between gap-gutter-md">
        <IconButton icon="arrow_back" label="Revenir à l'accueil" to="/accueil" />
        <span className="inline-flex items-center gap-1 font-body text-label-sm lg:text-body-md text-on-surface-variant">
          <Icon name="hearing" size={16} className="text-primary" /> {GUARDIAN_NAME}
        </span>
        {state.status === 'done' && state.xpGained > 0 ? (
          <Badge icon="star" label={`${state.xpGained} points d'expérience gagnés`}>
            +{state.xpGained} XP
          </Badge>
        ) : (
          <span className="w-11" aria-hidden="true" />
        )}
      </header>
      {state.status !== 'done' && <h1 className="sr-only">{GUARDIAN_NAME}</h1>}

      {state.status === 'loading' && <Loading label="Recherche d'un enregistrement…" />}
      {state.status === 'error' && <ErrorNotice error={state.error} onRetry={next} />}
      {state.status === 'no_language' && <ChooseLanguageCard />}

      {state.status === 'not_adult' && (
        <Message
          title="L'écoute des voix est réservée aux adultes"
          text="Les enregistrements sont des voix de personnes réelles. Pour les écouter et donner ton avis, confirme que tu as 18 ans ou plus. Cette déclaration sur l'honneur est enregistrée une fois pour toutes."
        >
          <PrimaryButton onClick={() => void confirmAdult()} fullWidth>
            J'ai 18 ans ou plus
          </PrimaryButton>
          <SecondaryButton variant="ghost" to="/accueil" fullWidth>
            Retour à l'accueil
          </SecondaryButton>
        </Message>
      )}

      {state.status === 'empty' && (
        <Message title="Aucune voix à écouter pour le moment" text="Tous les enregistrements ont reçu assez d'avis. De nouveaux joueurs enregistrent chaque jour : reviens bientôt, gardien !">
          <PrimaryButton to="/accueil" icon="home" fullWidth>
            Retour à l'accueil
          </PrimaryButton>
        </Message>
      )}

      {state.status === 'unavailable' && (
        <Message title="Cet enregistrement n'est plus disponible" text="Ton avis n'a pas été enregistré. Il n'y a rien à refaire.">
          <PrimaryButton onClick={next} icon="arrow_forward" iconPosition="end" fullWidth>
            Écouter la voix suivante
          </PrimaryButton>
          <SecondaryButton variant="ghost" to="/accueil" fullWidth>
            Retour à l'accueil
          </SecondaryButton>
        </Message>
      )}

      {state.status === 'done' && (
        <Message
          kemo
          title="Merci, gardien !"
          text={
            state.verdict === 'unsure'
              ? 'Merci pour ton honnêteté. D’autres gardiens écouteront aussi cet enregistrement.'
              : 'Ton avis s’ajoute à ceux des autres gardiens. La décision finale revient à un linguiste.'
          }
        >
          <PrimaryButton onClick={next} icon="arrow_forward" iconPosition="end" fullWidth>
            Écouter la voix suivante
          </PrimaryButton>
          <SecondaryButton variant="ghost" to="/accueil" fullWidth>
            Retour à l'accueil
          </SecondaryButton>
        </Message>
      )}

      {(state.status === 'ready' || state.status === 'submitting') && (
        <ReviewItemView
          key={state.item.assignment.assignmentId}
          item={state.item}
          busy={state.status === 'submitting'}
          onAnswer={(verdict) => void answer(verdict)}
        />
      )}
    </StitchShell>
  )
}

function ReviewItemView({
  item,
  busy,
  onAnswer,
}: {
  item: ReviewItem
  busy: boolean
  onAnswer: (verdict: ReviewVerdict) => void
}) {
  // Un avis n'a de sens qu'après avoir écouté l'enregistrement en entier.
  const [listened, setListened] = useState(false)
  const locked = busy || !listened
  return (
    <>
      <div className="flex-1 flex flex-col justify-center">
        <article className="w-full bg-surface-container text-on-surface-container rounded-xl border border-outline p-gutter-lg lg:p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-md lg:gap-gutter-lg">
          <span className="font-body text-label-sm lg:text-body-md text-on-surface-variant">
            Écoute et dis si ce vocal nomme bien l'image en {item.languageName.toLowerCase()}
          </span>
          <ConceptImage imagePath={item.assignment.imagePath} gloss={item.assignment.gloss} size="md" />
          <h2 className="font-headline text-headline-lg text-on-surface">{item.assignment.gloss}</h2>
          <div className="w-full lg:max-w-md bg-surface rounded-lg border border-outline p-gutter-md">
            <AudioButton source={item.audio} label={`Écouter le vocal anonyme pour « ${item.assignment.gloss} »`} onListenedFully={() => setListened(true)} />
          </div>
        </article>
      </div>
      <footer className="w-full lg:max-w-lg lg:mx-auto flex flex-col gap-gutter-sm pb-gutter-sm">
        {!listened && (
          <p className="font-body text-label-sm text-on-surface-variant text-center" aria-live="polite">
            Écoute l'enregistrement en entier pour répondre.
          </p>
        )}
        <div className="flex flex-col lg:grid lg:grid-cols-2 gap-gutter-sm">
          <PrimaryButton icon="check" onClick={() => onAnswer('correct')} disabled={locked} busy={busy} fullWidth>
            Correct
          </PrimaryButton>
          <SecondaryButton variant="outline" icon="close" onClick={() => onAnswer('incorrect')} disabled={locked} fullWidth className="min-h-14">
            Incorrect
          </SecondaryButton>
        </div>
        <SecondaryButton variant="ghost" onClick={() => onAnswer('unsure')} disabled={locked} fullWidth>
          Je ne sais pas
        </SecondaryButton>
        <p className="flex items-center justify-center gap-1 font-body text-label-sm text-on-surface-variant">
          <Icon name="star" size={14} filled className="text-warning" />
          +{GUARDIAN_XP.decisive} XP pour « Correct » ou « Incorrect », +{GUARDIAN_XP.unsure} XP pour « Je ne sais pas »
        </p>
      </footer>
    </>
  )
}

function Message({ title, text, kemo = false, children }: { title: string; text: string; kemo?: boolean; children: ReactNode }) {
  return (
    <>
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-gutter-lg">
        {kemo ? (
          <>
            <Kemo pose="joie" size="hero" />
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-lg lg:font-display lg:text-display-lg text-on-surface">{title}</h1>
              <p className="font-body text-body-md lg:text-body-lg text-on-surface-variant text-pretty">{text}</p>
            </div>
          </>
        ) : (
          <EmptyState icon="info" title={title}>
            {text}
          </EmptyState>
        )}
      </div>
      <div className="w-full flex flex-col gap-gutter-sm lg:max-w-md lg:mx-auto">{children}</div>
    </>
  )
}
