/**
 * Client typé de l'API locale (ml/svlab/api.py), servie via le proxy Vite sur /api.
 */

export type ValidationStatus = 'non_verifie' | 'valide' | 'a_corriger'
export type AudioStatus = ValidationStatus | 'sans_audio'

export interface Phrase {
  id: string
  /** slr106 : classe du corpus ; soussouvoice : ajoutée par l'équipe */
  source: 'slr106' | 'soussouvoice'
  french: string
  susu: string
  /** validation du texte et du sens */
  linguistic_status: ValidationStatus
  /** validation, séparée, de l'écoute des enregistrements */
  audio_status: AudioStatus
  /** null tant qu'aucun enregistrement n'existe pour cette expression */
  audio: string | null
  audio_alt: string | null
  /** true seulement si le modèle audio a des références pour cette expression */
  recognizable: boolean
}

export interface RankedPhrase extends Phrase {
  score: number
}

export interface Prediction {
  accepted: boolean
  best: Phrase | null
  top3: RankedPhrase[]
  /** "distance" : plus petit = plus proche (DTW). "probability" : plus grand = plus sûr. */
  score_kind: 'distance' | 'probability'
  threshold: number | null
  model: string
}

export interface DemoClip {
  file: string
  audio: string
  speaker: string
  mothertongue: string
  device: string
  expected: Phrase
}

export interface ClipPrediction extends Prediction {
  expected: Phrase
}

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, init)
  } catch {
    throw new ApiError(
      "Le service local de reconnaissance ne répond pas. Lancez l'API : cd ml && .venv/bin/uvicorn svlab.api:app --port 8000",
      0,
    )
  }
  if (!res.ok) {
    let detail = `Erreur ${res.status}`
    try {
      const body: unknown = await res.json()
      if (body && typeof body === 'object' && 'detail' in body && typeof body.detail === 'string') {
        detail = body.detail
      }
    } catch {
      // réponse non JSON : on garde le message générique
    }
    throw new ApiError(detail, res.status)
  }
  return (await res.json()) as T
}

export const api = {
  phrases: () => request<Phrase[]>('/api/phrases'),
  demoClips: () => request<DemoClip[]>('/api/demo-clips'),
  recognizeClip: (file: string) =>
    request<ClipPrediction>('/api/recognize-clip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file }),
    }),
  recognize: (audio: Blob) => {
    const form = new FormData()
    form.append('audio_file', audio, 'enregistrement')
    return request<Prediction>('/api/recognize', { method: 'POST', body: form })
  },
  results: () => request<ResultsPayload>('/api/results'),
}

// --- Résultats -------------------------------------------------------------

export interface SplitMetrics {
  top1: number
  false_rejection_rate: number
  accuracy_when_accepted: number | null
  oov_false_acceptance: number
}

export interface MothertongueMetrics {
  n_files: number
  n_speakers: number
  top1: number
  false_rejection_rate: number
}

export interface SystemResults {
  name: string
  trained: boolean
  per_file: SplitMetrics
  per_pronunciation: SplitMetrics | null
  top3: number | null
  by_mothertongue: Record<string, MothertongueMetrics>
  /** lignes = vraie classe ; colonnes = 20 classes puis « rejeté » */
  confusion_with_reject: number[][]
}

export interface ResultsPayload {
  test: { n_speakers: number; n_files: number; n_pronunciations: number; n_oov: number }
  classes: { id: string; french: string; susu: string }[]
  systems: SystemResults[]
  selected: string
  oov_note: string
}
