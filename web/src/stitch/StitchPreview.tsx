import { useState } from 'react'
import { AudioButton } from './AudioButton'
import { PrimaryButton, SecondaryButton } from './Buttons'
import { Card, CardLink } from './Card'
import { Badge, StatusChip, XpBar } from './Indicators'
import { Kemo } from './Kemo'
import { StitchShell, TopBar } from './Layout'
import { EmptyState, ErrorNotice, Loading } from './States'
import { Toggle } from './Toggle'

/**
 * APERÇU DE DÉVELOPPEMENT des composants Stitch (route /stitch/apercu,
 * absente du build de production). Les valeurs affichées sont des EXEMPLES
 * de mise en page, pas des données d'utilisateur ni du contenu linguistique.
 */
export default function StitchPreview() {
  const [on, setOn] = useState(true)
  const [off, setOff] = useState(false)
  return (
    <StitchShell>
      <TopBar back={{ to: '/accueil', label: "Revenir à l'accueil" }} title="Aperçu des composants" />
      <p className="font-body text-label-sm text-on-surface-variant">
        Page de développement. Valeurs d'exemple, aucune donnée réelle.
      </p>

      <TopBar back={{ onClick: () => undefined, label: 'Retour (exemple)' }} progress={{ value: 2, max: 3, label: 'Progression (exemple)' }} />

      <div className="flex items-center justify-between">
        <h2 className="font-headline text-headline-lg">Titre d'écran</h2>
        <Badge icon="star" label="Exemple de badge XP">
          40 XP
        </Badge>
      </div>

      <Card label="Exemple de carte compagnon">
        <div className="flex flex-col items-center text-center gap-gutter-md">
          <Kemo pose={1} stageLabel="Bébé" />
          <XpBar xp={40} nextStageXp={50} label="Exemple de progression" />
        </div>
      </Card>

      <div className="flex justify-between">
        <Kemo pose={1} size="sm" />
        <Kemo pose={2} size="sm" />
        <Kemo pose={3} size="sm" />
        <Kemo pose="joie" size="sm" />
      </div>

      <PrimaryButton icon="play" fullWidth onClick={() => undefined}>
        Action principale
      </PrimaryButton>
      <div className="grid grid-cols-2 gap-gutter-sm">
        <SecondaryButton icon="play_circle">Réécouter</SecondaryButton>
        <SecondaryButton variant="outline" icon="refresh">
          Recommencer
        </SecondaryButton>
      </div>
      <SecondaryButton variant="ghost" fullWidth>
        Action discrète
      </SecondaryButton>
      <PrimaryButton busy fullWidth>
        Envoi en cours
      </PrimaryButton>

      <CardLink to="/stitch/apercu" icon="hearing" title="Carte interactive" description="Description courte" />

      <div className="flex flex-wrap gap-gutter-sm">
        <StatusChip tone="success" icon="check_circle">
          Validé
        </StatusChip>
        <StatusChip tone="warning" icon="schedule">
          En attente
        </StatusChip>
        <StatusChip tone="neutral" icon="lock">
          À découvrir
        </StatusChip>
        <StatusChip tone="error" icon="error">
          Refusé
        </StatusChip>
      </div>

      <Toggle checked={on} onChange={setOn} label="Interrupteur activé" description="Description facultative" />
      <Toggle checked={off} onChange={setOff} label="Interrupteur désactivé" />

      <Card padding="md" elevated={false}>
        <AudioButton source={null} label="Écouter (aucun audio dans l'aperçu)" />
      </Card>

      <Loading />
      <ErrorNotice error={{ code: '54000', message: 'Limite quotidienne de contributions atteinte' }} onRetry={() => undefined} />
      <EmptyState icon="hearing" title="Rien à évaluer pour l'instant">
        Exemple d'état vide.
      </EmptyState>
    </StitchShell>
  )
}
