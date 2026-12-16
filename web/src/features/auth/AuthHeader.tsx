import { BrandLogo } from '../../stitch/BrandLogo'
import { Kemo } from '../../stitch/Kemo'

/**
 * En-tête des écrans d'authentification : Kémo et le logo complet KUMAGN, qui
 * porte son slogan (« La voix de nos cultures »).
 */
export function AuthHeader() {
  return (
    <header className="flex flex-col items-center text-center gap-gutter-md pt-gutter-md">
      <Kemo pose={1} size="md" />
      <BrandLogo variant="full" className="h-16 sm:h-20" />
    </header>
  )
}
