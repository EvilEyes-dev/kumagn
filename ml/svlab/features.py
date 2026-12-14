"""Caractéristiques MFCC implémentées en numpy (pas de librosa : dépendances trop lourdes)."""
from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.fft import dct, rfft

SAMPLE_RATE = 16_000


@dataclass(frozen=True)
class FeatureConfig:
    n_mfcc: int = 13
    n_mels: int = 26
    frame_ms: float = 25.0
    hop_ms: float = 10.0
    deltas: bool = True
    cmvn: bool = True          # normalisation moyenne/variance par énoncé
    trim_silence: bool = True  # retire le silence de début et de fin (essentiel en direct)
    trim_db: float = 30.0      # seuil sous le maximum d'énergie


def load_wav(path: str | Path) -> np.ndarray:
    audio, sr = sf.read(str(path), dtype="float32", always_2d=False)
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if sr != SAMPLE_RATE:
        raise ValueError(f"Fréquence {sr} Hz inattendue (attendu {SAMPLE_RATE}) : convertir avec ffmpeg.")
    return audio


@lru_cache(maxsize=8)
def _mel_filterbank(n_mels: int, n_fft: int, sr: int) -> np.ndarray:
    def hz_to_mel(f: np.ndarray | float) -> np.ndarray:
        return 2595.0 * np.log10(1.0 + np.asarray(f) / 700.0)

    def mel_to_hz(m: np.ndarray) -> np.ndarray:
        return 700.0 * (10 ** (m / 2595.0) - 1.0)

    mel_pts = np.linspace(hz_to_mel(0.0), hz_to_mel(sr / 2), n_mels + 2)
    bins = np.floor((n_fft + 1) * mel_to_hz(mel_pts) / sr).astype(int)
    fb = np.zeros((n_mels, n_fft // 2 + 1), dtype=np.float32)
    for m in range(1, n_mels + 1):
        left, center, right = bins[m - 1], bins[m], bins[m + 1]
        for k in range(left, center):
            fb[m - 1, k] = (k - left) / max(center - left, 1)
        for k in range(center, right):
            fb[m - 1, k] = (right - k) / max(right - center, 1)
    return fb


def _frames(signal: np.ndarray, frame: int, hop: int) -> np.ndarray:
    if len(signal) < frame:
        signal = np.pad(signal, (0, frame - len(signal)))
    n = 1 + (len(signal) - frame) // hop
    idx = np.arange(frame)[None, :] + hop * np.arange(n)[:, None]
    return signal[idx]


def _deltas(x: np.ndarray, width: int = 2) -> np.ndarray:
    padded = np.pad(x, ((width, width), (0, 0)), mode="edge")
    num = sum(k * (padded[width + k: len(x) + width + k] - padded[width - k: len(x) + width - k])
              for k in range(1, width + 1))
    return num / (2 * sum(k * k for k in range(1, width + 1)))


def mfcc(audio: np.ndarray, cfg: FeatureConfig = FeatureConfig()) -> np.ndarray:
    """Retourne une matrice (n_frames, n_features) en float32."""
    frame = int(SAMPLE_RATE * cfg.frame_ms / 1000)
    hop = int(SAMPLE_RATE * cfg.hop_ms / 1000)
    emphasized = np.append(audio[0], audio[1:] - 0.97 * audio[:-1])
    frames = _frames(emphasized, frame, hop) * np.hamming(frame).astype(np.float32)

    if cfg.trim_silence:
        energy_db = 10 * np.log10(np.sum(frames ** 2, axis=1) + 1e-10)
        voiced = np.flatnonzero(energy_db > energy_db.max() - cfg.trim_db)
        if len(voiced) >= 5:
            frames = frames[voiced[0]: voiced[-1] + 1]

    n_fft = 512
    power = np.abs(rfft(frames, n=n_fft, axis=1)) ** 2 / n_fft
    mel = np.log(power @ _mel_filterbank(cfg.n_mels, n_fft, SAMPLE_RATE).T + 1e-10)
    feats = dct(mel, type=2, axis=1, norm="ortho")[:, : cfg.n_mfcc]
    if cfg.deltas:
        d1 = _deltas(feats)
        feats = np.hstack([feats, d1, _deltas(d1)])
    if cfg.cmvn:
        feats = (feats - feats.mean(axis=0)) / (feats.std(axis=0) + 1e-8)
    return feats.astype(np.float32)
