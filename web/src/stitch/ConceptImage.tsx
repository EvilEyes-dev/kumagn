/**
 * Illustration d'un concept (défis par image). L'image montre le concept,
 * jamais un mot : elle ne dit rien de la langue.
 *
 * concepts.image_path vaut « concepts/<nom>.webp » ; le fichier correspondant
 * est dans src/assets/concepts/. Ajouter une image = déposer le fichier et
 * renseigner image_path en base.
 */
const FILES = import.meta.glob<string>('../assets/concepts/*.webp', { eager: true, import: 'default' })
const BY_PATH: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([file, url]) => [`concepts/${file.split('/').pop() ?? ''}`, url]),
)

const SIZES = {
  mini: 'w-14 h-14 lg:w-16 lg:h-16',
  thumb: 'w-20 h-20 lg:w-24 lg:h-24',
  sm: 'w-full h-24 lg:h-32',
  md: 'w-36 h-36 lg:w-44 lg:h-44',
  lg: 'w-44 h-44 lg:w-52 lg:h-52',
} as const

export function ConceptImage({
  imagePath,
  gloss,
  size = 'lg',
}: {
  imagePath: string | null
  /** Sens en français : texte alternatif de l'image. */
  gloss: string
  size?: keyof typeof SIZES
}) {
  const url = imagePath ? BY_PATH[imagePath] : undefined
  return (
    <div className={`${SIZES[size]} rounded-xl bg-surface-container border border-outline flex items-center justify-center overflow-hidden shrink-0`}>
      {url ? (
        // Défi (md, lg) : photo entière, c'est elle qu'il faut nommer. Vignettes (mini, thumb, sm) :
        // le cadre est rempli, quitte à rogner légèrement les bords.
        <img
          src={url}
          alt={`Image : ${gloss}`}
          className={`w-full h-full ${size === 'mini' || size === 'thumb' || size === 'sm' ? 'object-cover' : 'object-contain'}`}
          loading="lazy"
        />
      ) : (
        <span className="font-body text-label-sm text-on-surface-variant px-gutter-sm text-center">{gloss}</span>
      )}
    </div>
  )
}
