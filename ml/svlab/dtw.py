"""DTW vectorisé : une requête contre toutes les références en une passe.

Le coût cumulé est calculé simultanément pour les M références (dimension 0),
la récurrence classique étant parcourue sur la grille (i, j).
Distance retournée : coût du meilleur chemin / (n + m) pour comparer des
énoncés de longueurs différentes.
"""
from __future__ import annotations

import numpy as np


def pack_templates(templates: list[np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """Empile des matrices (L_i, d) en un tableau (M, L_max, d) + longueurs."""
    lengths = np.array([len(t) for t in templates])
    dim = templates[0].shape[1]
    packed = np.zeros((len(templates), lengths.max(), dim), dtype=np.float32)
    for i, t in enumerate(templates):
        packed[i, : len(t)] = t
    return packed, lengths


def dtw_distances(query: np.ndarray, packed: np.ndarray, lengths: np.ndarray, band: float | None = None) -> np.ndarray:
    """Distances DTW normalisées entre `query` (n, d) et chaque référence."""
    n = len(query)
    m_count, l_max, _ = packed.shape
    # Coûts locaux euclidiens (M, n, L_max) via ||a||² + ||b||² - 2ab (évite un tenseur 4D)
    q_sq = np.sum(query ** 2, axis=1)                       # (n,)
    t_sq = np.sum(packed ** 2, axis=2)                      # (M, L_max)
    cross = np.einsum("nd,mld->mnl", query, packed, optimize=True)
    cost = np.sqrt(np.maximum(q_sq[None, :, None] + t_sq[:, None, :] - 2 * cross, 0.0)).astype(np.float32)

    inf = np.float32(np.inf)
    acc = np.full((m_count, n + 1, l_max + 1), inf, dtype=np.float32)
    acc[:, 0, 0] = 0.0
    for i in range(1, n + 1):
        if band is None:
            j_lo, j_hi = 1, l_max
        else:
            # bande de Sakoe-Chiba relative (en proportion de la longueur maximale)
            center = i * l_max / n
            w = max(1, int(band * l_max))
            j_lo, j_hi = max(1, int(center) - w), min(l_max, int(center) + w)
        prev = acc[:, i - 1]
        row = acc[:, i]
        c = cost[:, i - 1]
        for j in range(j_lo, j_hi + 1):
            row[:, j] = c[:, j - 1] + np.minimum(np.minimum(prev[:, j], prev[:, j - 1]), row[:, j - 1])
    final = acc[np.arange(m_count), n, lengths]
    return final / (n + lengths)
