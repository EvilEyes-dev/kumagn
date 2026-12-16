/**
 * Pré-contrôle technique dans le navigateur. INDICATIF : il aide le joueur à
 * refaire une prise ratée (silence, saturation), mais il ne prouve rien —
 * un client modifié peut envoyer d'autres valeurs — et il ne dit JAMAIS si
 * la prononciation est correcte.
 *
 * Seuils identiques à private.precheck_ok côté serveur.
 */
export interface Precheck {
  peak: number // amplitude maximale, 0..1
  clipped_ratio: number // part d'échantillons saturés
  voiced_ratio: number // part de trames de 20 ms au-dessus du seuil de voix
}

export interface PrecheckResult {
  durationMs: number
  metrics: Precheck
  ok: boolean
  problems: string[] // messages à afficher au joueur
}

export const PRECHECK_LIMITS = {
  minPeak: 0.02,
  maxClippedRatio: 0.01,
  minVoicedRatio: 0.1,
  minDurationMs: 300,
  maxDurationMs: 10000,
} as const

const CLIP_LEVEL = 0.999
const FRAME_MS = 20
const VOICE_RMS = 0.02 // ≈ -34 dBFS

export function measure(samples: Float32Array, sampleRate: number): Precheck {
  let peak = 0
  let clipped = 0
  for (const s of samples) {
    const a = Math.abs(s)
    if (a > peak) peak = a
    if (a >= CLIP_LEVEL) clipped += 1
  }
  const frame = Math.max(1, Math.round((sampleRate * FRAME_MS) / 1000))
  let frames = 0
  let voiced = 0
  for (let i = 0; i + frame <= samples.length; i += frame) {
    let sum = 0
    for (let j = i; j < i + frame; j += 1) {
      const v = samples[j] ?? 0
      sum += v * v
    }
    frames += 1
    if (Math.sqrt(sum / frame) >= VOICE_RMS) voiced += 1
  }
  return {
    peak: Math.min(1, peak),
    clipped_ratio: samples.length ? clipped / samples.length : 0,
    voiced_ratio: frames ? voiced / frames : 0,
  }
}

export function evaluate(metrics: Precheck, durationMs: number): PrecheckResult {
  const problems: string[] = []
  if (durationMs < PRECHECK_LIMITS.minDurationMs) problems.push("L'enregistrement est trop court.")
  if (durationMs > PRECHECK_LIMITS.maxDurationMs) problems.push("L'enregistrement est trop long.")
  if (metrics.peak < PRECHECK_LIMITS.minPeak) problems.push('On ne t’entend presque pas : rapproche-toi du micro.')
  if (metrics.clipped_ratio > PRECHECK_LIMITS.maxClippedRatio) problems.push('Le son sature : éloigne-toi un peu du micro.')
  if (metrics.voiced_ratio < PRECHECK_LIMITS.minVoicedRatio) problems.push('Aucune voix nette détectée.')
  return { durationMs, metrics, ok: problems.length === 0, problems }
}

/** Décode l'enregistrement (premier canal) et mesure ses caractéristiques. */
export async function precheckBlob(blob: Blob): Promise<PrecheckResult> {
  const context = new AudioContext()
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    const durationMs = Math.round(buffer.duration * 1000)
    return evaluate(measure(buffer.getChannelData(0), buffer.sampleRate), durationMs)
  } finally {
    await context.close()
  }
}
