import { Icon } from './Icon'

/**
 * Bouton micro du défi (maquettes d_fi_de_prononciation) : 80 px, vert.
 * Pendant l'enregistrement : icône « stop » et anneau ambré, seul signal
 * d'enregistrement en cours. Le libellé accessible décrit l'action.
 */
export function MicButton({
  recording,
  disabled = false,
  onClick,
}: {
  recording: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={recording ? "Arrêter l'enregistrement" : "Commencer l'enregistrement"}
      aria-pressed={recording}
      className={`inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary text-on-primary shadow-sm hover:opacity-95 active:scale-[0.96] transition-transform duration-state-change ease-state-change disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-soft ${
        recording ? 'ring-4 ring-accent ring-offset-4 ring-offset-surface motion-safe:animate-pulse' : ''
      }`}
    >
      <Icon name={recording ? 'stop' : 'mic'} size={32} />
    </button>
  )
}
