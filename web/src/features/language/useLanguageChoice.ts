import { useCallback, useEffect, useState } from 'react'
import { getMyProfile } from '../../services/auth'
import { listTargetLanguages, startOrResumeLanguage, type TargetLanguage } from '../../services/progress'

/**
 * Choix de la langue cible. Les langues viennent de la base ; seules celles
 * dotées de défis (canStart) sont sélectionnables. Le serveur revérifie
 * (start_or_resume_language refuse une langue en préparation).
 */
export type LanguageChoiceState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; languages: TargetLanguage[] }

export function useLanguageChoice() {
  const [state, setState] = useState<LanguageChoiceState>({ status: 'loading' })
  const [selected, setSelected] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<unknown>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([getMyProfile(), listTargetLanguages()])
      .then(([profile, languages]) => {
        if (cancelled) return
        const startable = languages.filter((l) => l.canStart)
        // Présélection : la langue active si elle est jouable, sinon la seule jouable.
        const current = startable.find((l) => l.code === profile.activeLanguageCode)
        setSelected(current?.code ?? (startable.length === 1 ? (startable[0]?.code ?? null) : null))
        setState({ status: 'ready', languages })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  /** Démarre ou reprend la langue choisie ; renvoie true en cas de succès. */
  const confirm = useCallback(async (): Promise<boolean> => {
    if (selected === null) return false
    setSaving(true)
    setSaveError(null)
    try {
      await startOrResumeLanguage(selected)
      return true
    } catch (error) {
      setSaveError(error)
      return false
    } finally {
      setSaving(false)
    }
  }, [selected])

  return { state, reload, selected, setSelected, confirm, saving, saveError }
}
