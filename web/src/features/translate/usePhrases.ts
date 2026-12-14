import { useEffect, useState } from 'react'
import { api, ApiError, type Phrase } from '../../api/client'

export type Loadable<T> = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; data: T }

export function useLoad<T>(load: () => Promise<T>): Loadable<T> {
  const [state, setState] = useState<Loadable<T>>({ kind: 'loading' })
  useEffect(() => {
    let alive = true
    load()
      .then((data) => alive && setState({ kind: 'ready', data }))
      .catch((e: unknown) =>
        alive && setState({ kind: 'error', message: e instanceof ApiError ? e.message : 'Chargement impossible.' }),
      )
    return () => {
      alive = false
    }
    // `load` est une référence stable (fonction de module) dans tous les usages
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return state
}

export const usePhrases = () => useLoad<Phrase[]>(api.phrases)
