import logoCompact from '../assets/brand/kumagn-compact.webp'
import logoFull from '../assets/brand/kumagn-logo.webp'

/**
 * Logo KUMAGN (source : frontend-stitch/assets/icons/kumagn-logo.png, détouré :
 * fond crème rendu transparent depuis les bords, liseré de Kémo préservé).
 * Kémo figure dans la bulle du logo.
 *   full    : bulle + nom + « La voix de nos cultures » (écrans de connexion) ;
 *   compact : bulle + nom, sans slogan (barre latérale, en-tête mobile), où
 *             le slogan serait illisible.
 * La hauteur est fixée par `className` (ex. h-10) ; la largeur suit.
 */
const VARIANTS = {
  full: { src: logoFull, width: 907, height: 240, alt: 'KUMAGN — La voix de nos cultures' },
  compact: { src: logoCompact, width: 543, height: 144, alt: 'KUMAGN' },
} as const

export function BrandLogo({
  variant = 'compact',
  className = 'h-10',
}: {
  variant?: keyof typeof VARIANTS
  className?: string
}) {
  const v = VARIANTS[variant]
  return <img src={v.src} width={v.width} height={v.height} alt={v.alt} className={`w-auto ${className}`} />
}
