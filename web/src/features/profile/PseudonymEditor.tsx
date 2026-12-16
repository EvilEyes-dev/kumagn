import { useState, type FormEvent } from 'react'
import { toServiceError } from '../../services/errors'
import { PrimaryButton, SecondaryButton } from '../../stitch/Buttons'
import { TextField } from '../../stitch/TextField'
import { validatePseudonym } from '../auth/pseudonym'

/**
 * Pseudonyme du joueur : affiché à la place de l'e-mail, modifiable. Il n'est
 * visible que par lui (les écoutes restent anonymes).
 */
export function PseudonymEditor({ pseudonym, onSave }: { pseudonym: string | null; onSave: (value: string) => Promise<void> }) {
  const [editing, setEditing] = useState(pseudonym === null)
  const [value, setValue] = useState(pseudonym ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const invalid = validatePseudonym(value)
    if (invalid) return setError(invalid)
    setBusy(true)
    setError(null)
    try {
      await onSave(value.trim())
      setEditing(false)
    } catch (err) {
      const e = toServiceError(err)
      setError(e.kind === 'duplicate' ? 'Ce pseudonyme est déjà pris. Choisis-en un autre.' : e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!editing && pseudonym !== null) {
    return (
      <div className="flex items-center gap-gutter-sm min-w-0">
        <p className="font-headline text-headline-md lg:text-headline-lg text-on-surface break-all">{pseudonym}</p>
        <button
          type="button"
          onClick={() => {
            setValue(pseudonym)
            setEditing(true)
          }}
          className="shrink-0 font-body text-label-sm text-primary underline underline-offset-2 hover:opacity-80"
        >
          Modifier
        </button>
      </div>
    )
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-gutter-sm w-full">
      <TextField
        label={pseudonym === null ? 'Choisis ton pseudonyme' : 'Nouveau pseudonyme'}
        autoComplete="username"
        value={value}
        onChange={(v) => {
          setValue(v)
          setError(null)
        }}
        error={error}
        hint="3 à 20 caractères : lettres, chiffres, « _ », « - » ou « . »."
        disabled={busy}
        required
      />
      <div className="flex gap-gutter-sm">
        <PrimaryButton type="submit" busy={busy}>
          Enregistrer
        </PrimaryButton>
        {pseudonym !== null && (
          <SecondaryButton variant="ghost" onClick={() => setEditing(false)} disabled={busy}>
            Annuler
          </SecondaryButton>
        )}
      </div>
    </form>
  )
}
