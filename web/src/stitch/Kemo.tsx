import kemoAdulte from '../assets/kemo/kemo-adulte.webp'
import kemoBebe from '../assets/kemo/kemo-bebe.webp'
import kemoJeune from '../assets/kemo/kemo-jeune.webp'
import kemoJoie from '../assets/kemo/kemo-joie.webp'
import type { KemoPose } from './kemoStage'

/**
 * Kémo, le compagnon calao (illustrations Stitch converties en WebP ;
 * originaux dans frontend-stitch/assets/images/).
 *
 * Le stade (1, 2, 3) vient du serveur (companion_stage) ; le libellé du stade
 * aussi (companion_stages.label_fr) : ce composant n'en invente aucun.
 */

const IMAGES: Record<KemoPose, string> = { 1: kemoBebe, 2: kemoJeune, 3: kemoAdulte, joie: kemoJoie }

const SIZES = {
  sm: { frame: 'w-20 h-20', img: 'w-16 h-16' },
  md: { frame: 'w-32 h-32', img: 'w-28 h-28' },
  lg: { frame: 'w-44 h-44', img: 'w-40 h-40' },
  /** Accueil : 176 px en mobile, 208 px en desktop (maquettes accueil). */
  hero: { frame: 'w-44 h-44 lg:w-52 lg:h-52', img: 'w-40 h-40 lg:w-48 lg:h-48' },
  /** Évolution du compagnon : 192 px en mobile, 224 px en desktop. */
  portrait: { frame: 'w-48 h-48 lg:w-56 lg:h-56', img: 'w-44 h-44 lg:w-52 lg:h-52' },
  /** Bienvenue : 192 px en mobile, 320 px en desktop (maquettes bienvenue). */
  welcome: { frame: 'w-48 h-48 lg:w-80 lg:h-80', img: 'w-44 h-44 lg:w-72 lg:h-72' },
} as const

export function Kemo({
  pose,
  size = 'lg',
  stageLabel,
}: {
  pose: KemoPose
  size?: keyof typeof SIZES
  /** Libellé du stade fourni par le serveur, pour le texte alternatif. */
  stageLabel?: string
}) {
  const s = SIZES[size]
  const alt =
    pose === 'joie' ? 'Kémo bat des ailes avec joie' : stageLabel ? `Kémo, ton compagnon calao, stade ${stageLabel}` : 'Kémo, ton compagnon calao'
  return (
    // Fond du cadre = fond mesuré des illustrations (#f8f3e9), légèrement plus
    // sombre que --color-surface : évite de voir le carré de l'image dans le cercle.
    <div className={`relative ${s.frame} rounded-full bg-[#f8f3e9] flex items-center justify-center overflow-hidden shrink-0`}>
      <img src={IMAGES[pose]} alt={alt} className={`${s.img} object-contain`} />
    </div>
  )
}
