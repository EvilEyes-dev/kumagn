/**
 * Icônes SVG intégrées (aucune police d'icônes, aucun CDN).
 *
 * Tracés dessinés pour SoussouVoice dans l'esprit des Material Symbols
 * « Outlined » utilisés par les maquettes Stitch : grille 24 px, trait de 2 px
 * aux extrémités arrondies. Ce sont des APPROXIMATIONS, pas les tracés
 * officiels Material.
 *
 * `filled` remplit la forme principale (équivalent de FILL 1 dans Stitch) ;
 * les détails intérieurs passent alors dans la couleur de fond (--icon-inner).
 */

const CIRCLE = 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z'

interface IconShape {
  /** Tracés dessinés au trait. */
  d: readonly string[]
  /** Indices des tracés remplis quand `filled` est vrai. */
  solid?: readonly number[]
  /** Indices des tracés intérieurs, contrastés quand `filled` est vrai. */
  inner?: readonly number[]
  /** Tracés toujours pleins (ex. triangle de lecture). */
  alwaysFilled?: boolean
}

const ICONS = {
  home: { d: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9v11.5h13V9', 'M10 20.5v-5.5h4v5.5'], solid: [1], inner: [2] },
  mic: { d: ['M12 3.5a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0v-5a3 3 0 0 0-3-3z', 'M5.5 11a6.5 6.5 0 0 0 13 0', 'M12 17.5v3'], solid: [0] },
  book: { d: ['M3.5 5.5c2.5-1 5.5-1 8.5 1c3-2 6-2 8.5-1v13c-2.5-1-5.5-1-8.5 1c-3-2-6-2-8.5-1z', 'M12 6.5v13'], solid: [0], inner: [1] },
  person: { d: ['M12 4a4 4 0 1 1 0 8a4 4 0 0 1 0-8z', 'M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5'], solid: [0, 1] },
  arrow_back: { d: ['M19 12H5', 'M11 6l-6 6l6 6'] },
  arrow_forward: { d: ['M5 12h14', 'M13 6l6 6l-6 6'] },
  close: { d: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'] },
  check: { d: ['M5 12.5l4.5 4.5L19 7.5'] },
  check_circle: { d: [CIRCLE, 'M8 12.5l3 3l5-6'], solid: [0], inner: [1] },
  star: { d: ['M12 3.8l2.5 5.1l5.6.8l-4.1 4l1 5.6L12 16.6l-5 2.7l1-5.6l-4.1-4l5.6-.8z'], solid: [0] },
  play: { d: ['M8.5 5.8v12.4l10-6.2z'], alwaysFilled: true },
  play_circle: { d: [CIRCLE, 'M10.2 8.6v6.8l5.4-3.4z'], solid: [0], inner: [1] },
  pause: { d: ['M9 5.5v13', 'M15 5.5v13'] },
  stop: { d: ['M7 7h10v10H7z'], alwaysFilled: true },
  refresh: { d: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4.5H15'] },
  chevron_right: { d: ['M9.5 6l6 6l-6 6'] },
  expand_more: { d: ['M6 9.5l6 6l6-6'] },
  hearing: { d: ['M7.5 9.5a4.5 4.5 0 1 1 9 0c0 2.6-2 3.6-2.6 5.6c-.5 1.8-1.6 3.4-3.6 3.4a2.6 2.6 0 0 1-2.6-2.6', 'M10 9.5a2 2 0 1 1 4 0'] },
  schedule: { d: [CIRCLE, 'M12 7.5V12l3 2'], solid: [0], inner: [1] },
  lock: { d: ['M6 11h12v9.5H6z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'], solid: [0] },
  groups: { d: ['M9 5a3 3 0 1 1 0 6a3 3 0 0 1 0-6z', 'M3.5 20c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5', 'M16.5 6.5a2.5 2.5 0 1 1 0 5', 'M17 14.6c2.3.4 3.9 2.4 3.9 5'], solid: [0, 1] },
  error: { d: [CIRCLE, 'M12 7.5v5.5', 'M12 16.5h.01'], solid: [0], inner: [1, 2] },
  info: { d: [CIRCLE, 'M12 11v5.5', 'M12 7.5h.01'], solid: [0], inner: [1, 2] },
  spinner: { d: ['M12 3.5a8.5 8.5 0 1 0 8.5 8.5'] },
  logout: { d: ['M14.5 4H19v16h-4.5', 'M10 16l4-4l-4-4', 'M14 12H4'] },
  shield: { d: ['M12 3.5l7 2.8v5c0 4.4-2.9 8-7 9.7c-4.1-1.7-7-5.3-7-9.7v-5z', 'M9 12l2 2l4-4.5'], solid: [0], inner: [1] },
  lightbulb: { d: ['M12 3.5a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3.5z', 'M9.5 19h5', 'M10.5 21.5h3'], solid: [0] },
  undo: { d: ['M9 14.5L4 9.5l5-5', 'M4 9.5h10a6 6 0 0 1 0 12h-3'] },
  verified: { d: ['M12 3l2.5 1.9l3.1-.2l.9 3l2.6 1.7l-1.1 2.9l1.1 2.9l-2.6 1.7l-.9 3l-3.1-.2L12 21l-2.5-1.9l-3.1.2l-.9-3L2.9 14.6L4 11.7L2.9 8.8l2.6-1.7l.9-3l3.1.2z', 'M8.8 12.2l2.2 2.2l4.2-4.6'], solid: [0], inner: [1] },
  mail: { d: ['M3.5 6h17v12h-17z', 'M3.5 7l8.5 6l8.5-6'] },
  flame: { d: ['M12 21c-3.6 0-6-2.5-6-5.8c0-3.3 2.3-5 3.4-7.4c.3 1.6 1 2.6 2 3c-.4-2.8.6-5.6 3.1-7.8c.3 3.1 1.6 4.9 2.8 6.7c.9 1.4 1.7 2.8 1.7 4.9c0 3.7-2.6 6.4-7 6.4z', 'M12 21c-1.7 0-2.8-1.2-2.8-2.8c0-1.7 1.3-2.6 2.1-3.8c.4 1 .9 1.6 1.6 1.8c.1-.9.4-1.6.9-2.2c.7 1 1.2 2.1 1.2 3.6c0 2-1.2 3.4-3 3.4z'], solid: [0], inner: [1] },
  translate: { d: ['M3.5 5.5h9', 'M8 3.5v2', 'M10.5 5.5c-.8 3.6-3.2 6.5-6.5 8.5', 'M6 9c1.3 2 3 3.5 5 4.5', 'M12.5 20.5l4-9.5l4 9.5', 'M14 17h5'] },
  visibility: { d: ['M2.5 12s3.5-6.5 9.5-6.5s9.5 6.5 9.5 6.5s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z', 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z'] },
  visibility_off: { d: ['M2.5 12s3.5-6.5 9.5-6.5s9.5 6.5 9.5 6.5s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z', 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z', 'M4 4l16 16'] },
} as const satisfies Record<string, IconShape>

export type IconName = keyof typeof ICONS

export interface IconProps {
  name: IconName
  /** Taille en pixels (Stitch : 14 à 24). */
  size?: number
  filled?: boolean
  className?: string
  /** Libellé accessible ; sans libellé, l'icône est décorative (aria-hidden). */
  title?: string
}

export function Icon({ name, size = 22, filled = false, className = '', title }: IconProps) {
  const shape: IconShape = ICONS[name]
  const solid = new Set(filled ? (shape.solid ?? []) : [])
  const inner = new Set(filled ? (shape.inner ?? []) : [])
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`inline-block shrink-0 ${name === 'spinner' ? 'animate-spin' : ''} ${className}`}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {shape.d.map((d, i) => {
        const isInner = inner.has(i)
        const isSolid = shape.alwaysFilled === true || solid.has(i)
        return (
          <path
            key={i}
            d={d}
            fill={isSolid ? 'currentColor' : 'none'}
            stroke={isInner ? 'var(--icon-inner, #fff)' : 'currentColor'}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      })}
    </svg>
  )
}
