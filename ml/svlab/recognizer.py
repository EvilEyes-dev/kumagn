"""Reconnaissance de commandes par plus proches voisins DTW (aucun entraînement).

Score d'une classe = moyenne des k plus petites distances DTW entre la requête
et les références de cette classe. Les classes sont classées par score croissant.
Rejet : si le meilleur score dépasse un seuil (réglé sur le split dev),
la commande est déclarée inconnue.
"""
from __future__ import annotations

import multiprocessing as mp
from dataclasses import asdict, dataclass, field
from typing import Iterable

import numpy as np

from .dtw import dtw_distances, pack_templates
from .features import FeatureConfig


@dataclass(frozen=True)
class RecognizerConfig:
    features: FeatureConfig = field(default_factory=FeatureConfig)
    k: int = 3
    band: float | None = None
    reject_threshold: float | None = None

    def to_dict(self) -> dict:
        return asdict(self)

    @staticmethod
    def from_dict(d: dict) -> "RecognizerConfig":
        return RecognizerConfig(
            features=FeatureConfig(**d["features"]), k=d["k"], band=d["band"],
            reject_threshold=d["reject_threshold"],
        )


@dataclass(frozen=True)
class Prediction:
    ranking: list[tuple[str, float]]   # (class_id, score), meilleur en premier
    accepted: bool

    @property
    def best(self) -> str:
        return self.ranking[0][0]


def class_scores(dists: np.ndarray, labels: np.ndarray, classes: list[str], k: int) -> list[tuple[str, float]]:
    scores = []
    for c in classes:
        d = np.sort(dists[labels == c])[:k]
        scores.append((c, float(d.mean())))
    return sorted(scores, key=lambda x: x[1])


class DTWRecognizer:
    def __init__(self, cfg: RecognizerConfig, templates: list[np.ndarray], template_labels: list[str]):
        self.cfg = cfg
        self.packed, self.lengths = pack_templates(templates)
        self.labels = np.array(template_labels)
        self.classes = sorted(set(template_labels))

    def distances(self, feats: np.ndarray) -> np.ndarray:
        return dtw_distances(feats, self.packed, self.lengths, self.cfg.band)

    def predict_from_distances(self, dists: np.ndarray, k: int | None = None,
                               threshold: float | None = None) -> Prediction:
        ranking = class_scores(dists, self.labels, self.classes, k or self.cfg.k)
        thr = self.cfg.reject_threshold if threshold is None else threshold
        return Prediction(ranking=ranking, accepted=thr is None or ranking[0][1] <= thr)

    def predict(self, feats: np.ndarray) -> Prediction:
        return self.predict_from_distances(self.distances(feats))


# --- Calcul parallèle (fork : les références sont partagées sans copie) -------
_WORKER: DTWRecognizer | None = None


def _work(feats: np.ndarray) -> np.ndarray:
    assert _WORKER is not None
    return _WORKER.distances(feats)


def batch_distances(rec: DTWRecognizer, queries: Iterable[np.ndarray], processes: int | None = None) -> list[np.ndarray]:
    global _WORKER
    _WORKER = rec
    with mp.get_context("fork").Pool(processes) as pool:
        return pool.map(_work, list(queries), chunksize=4)
