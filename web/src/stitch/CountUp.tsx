import { useEffect, useState } from 'react'

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Nombre qui défile de `from` à `to` (ex. XP gagnée). Valeur finale immédiate
 * si l'utilisateur a demandé moins d'animations. Purement visuel : la valeur
 * affichée à la fin est toujours celle fournie par le serveur.
 */
export function CountUp({ from = 0, to, durationMs = 700 }: { from?: number; to: number; durationMs?: number }) {
  const reduced = prefersReducedMotion()
  const [value, setValue] = useState(from)
  useEffect(() => {
    if (reduced) return // valeur finale affichée directement au rendu
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - (1 - t) ** 3
      setValue(Math.round(from + (to - from) * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [from, to, durationMs, reduced])
  return <span className="tabular-nums">{reduced ? to : value}</span>
}
