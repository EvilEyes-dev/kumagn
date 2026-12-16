/** Poses de Kémo : stades 1 à 3 (serveur) et « joie » (après une contribution). */
export type KemoPose = 1 | 2 | 3 | 'joie'

/** Stade du compagnon à partir de la valeur serveur (bornée à 1..3). */
export function toKemoStage(stage: number): 1 | 2 | 3 {
  return stage >= 3 ? 3 : stage <= 1 ? 1 : 2
}
