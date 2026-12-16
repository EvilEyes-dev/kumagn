import { useId, useState } from 'react'
import { Icon } from './Icon'

/**
 * Champ de saisie au style Stitch (surface blanche, bordure outline, rayon xl,
 * anneau de focus vert). Les maquettes Stitch n'avaient pas de formulaire :
 * ce composant ne reprend que leurs jetons, sans nouvelle direction visuelle.
 */
interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'email' | 'text' | 'password'
  autoComplete?: string
  inputMode?: 'email' | 'text'
  /** Message d'erreur du champ (affiché et relié par aria-describedby). */
  error?: string | null
  /** Aide sous le champ (ex. règle de mot de passe). */
  hint?: string
  disabled?: boolean
  required?: boolean
}

export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  inputMode,
  error,
  hint,
  disabled = false,
  required = false,
}: TextFieldProps) {
  const id = useId()
  const hintId = useId()
  const errorId = useId()
  const [revealed, setRevealed] = useState(false)
  const isPassword = type === 'password'
  // L'erreur remplace l'aide : on ne référence que l'élément réellement affiché.
  const describedBy = error ? errorId : hint ? hintId : undefined

  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={id} className="font-body text-label-lg text-on-surface">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && revealed ? 'text' : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          inputMode={inputMode}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          spellCheck={false}
          autoCapitalize="none"
          className={`w-full min-h-12 ${isPassword ? 'pl-4 pr-12' : 'px-4'} rounded-xl bg-surface-container border text-on-surface font-body text-body-lg placeholder:text-secondary-gray transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 disabled:opacity-60 ${
            error ? 'border-error focus:ring-error/30' : 'border-outline focus:border-primary focus:ring-primary/30'
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={revealed}
            aria-controls={id}
            disabled={disabled}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low"
          >
            <Icon name={revealed ? 'visibility_off' : 'visibility'} size={20} />
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="font-body text-label-sm text-on-surface-variant">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-center gap-1 font-body text-label-sm text-error">
          <Icon name="error" size={14} filled className="shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
