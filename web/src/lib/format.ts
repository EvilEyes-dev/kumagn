/** Formate une proportion en pourcentage français (virgule décimale). */
export function pct(x: number | null | undefined, digits = 1): string {
  return x === null || x === undefined ? '—' : `${(x * 100).toFixed(digits).replace('.', ',')} %`
}
