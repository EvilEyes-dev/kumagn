"""Évaluation de la baseline MFCC + DTW.

  python -m svlab.evaluate tune    -> réglages sur DEV uniquement (écrit results/dtw_dev.json)
  python -m svlab.evaluate final   -> UNE évaluation sur TEST avec la config figée (écrit results/dtw_test.json)

Références (templates) : uniquement les énoncés susu des locuteurs TRAIN.
Hors vocabulaire (pour le rejet) : énoncés NON susu (autres langues, prénoms)
des locuteurs du split évalué — approximation : ce n'est pas du susu inconnu.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from collections import Counter, defaultdict

import numpy as np

from .corpus import ML_DIR, Utterance, load_susu_vocab, load_utterances
from .features import FeatureConfig, load_wav, mfcc
from .recognizer import DTWRecognizer, Prediction, RecognizerConfig, batch_distances
from .splits import SPLIT_VERSION, load_split, verify_no_leakage

RESULTS_DIR = ML_DIR / "results"
DEV_FILE = RESULTS_DIR / "dtw_dev.json"
TEST_FILE = RESULTS_DIR / "dtw_test.json"
# Seuil = rejet de 10 % des commandes connues sur dev. Mesuré sur dev : à 5 %, 57 % du
# hors-vocabulaire était accepté ; à 10 %, 37 %. Les critères "ratio s1/s2" et
# "s1 - moyenne" n'ont pas fait mieux (dev uniquement).
FALSE_REJECT_TARGET = 0.10
# Le découpage du silence est obligatoire : sans lui, le score dev est meilleur (+1,9 pt)
# uniquement parce que les clips du corpus sont déjà découpés ; en direct, le micro
# enregistre du silence. On sélectionne donc parmi les configurations utilisables en direct.
REQUIRE_TRIM = True
DEVICE_PRIORITY = ("d001", "d002", "d003", "d004", "d005", "d006", "d007", "d008", "d009")


def feats_for(utts: list[Utterance], cfg: FeatureConfig) -> list[np.ndarray]:
    return [mfcc(load_wav(u.path), cfg) for u in utts]


def one_per_pronunciation(utts: list[Utterance]) -> list[int]:
    """Indices d'un seul fichier par groupe (locuteur, classe), appareil le plus prioritaire."""
    best: dict[tuple[str, str], int] = {}
    for i, u in enumerate(utts):
        j = best.get(u.group)
        if j is None or DEVICE_PRIORITY.index(u.device_id) < DEVICE_PRIORITY.index(utts[j].device_id):
            best[u.group] = i
    return sorted(best.values())


def git_sha() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"], cwd=ML_DIR, text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def prepare(split_name: str):
    utts = load_utterances()
    split = load_split()
    verify_no_leakage(utts, split)
    train = [u for u in utts if u.language == "susu" and split[u.speaker_id] == "train"]
    evals = [u for u in utts if u.language == "susu" and split[u.speaker_id] == split_name]
    oov = [u for u in utts if u.language != "susu" and split[u.speaker_id] == split_name]
    # Garde-fou explicite : aucun locuteur ni groupe commun entre références et évaluation
    assert not {u.speaker_id for u in train} & {u.speaker_id for u in evals + oov}
    assert not {u.group for u in train} & {u.group for u in evals}
    return train, evals, oov


def summarize(utts: list[Utterance], preds: list[Prediction]) -> dict:
    n = len(utts)
    top1 = sum(p.best == u.class_id for u, p in zip(utts, preds))
    top3 = sum(u.class_id in [c for c, _ in p.ranking[:3]] for u, p in zip(utts, preds))
    accepted = [(u, p) for u, p in zip(utts, preds) if p.accepted]
    return {
        "n": n,
        "top1": top1 / n,
        "top3": top3 / n,
        "false_rejection_rate": 1 - len(accepted) / n,
        "accuracy_when_accepted": (sum(p.best == u.class_id for u, p in accepted) / len(accepted)) if accepted else None,
        "accepted_and_correct_rate": sum(p.best == u.class_id for u, p in accepted) / n,
    }


def breakdown(utts: list[Utterance], preds: list[Prediction], key) -> dict:
    groups: dict[str, list[bool]] = defaultdict(list)
    for u, p in zip(utts, preds):
        groups[key(u)].append(p.best == u.class_id)
    return {k: {"n": len(v), "top1": sum(v) / len(v)} for k, v in sorted(groups.items())}


def tune() -> None:
    train, dev, dev_oov = prepare("dev")
    print(f"références train : {len(train)} | dev susu : {len(dev)} | dev hors-vocabulaire : {len(dev_oov)}")
    variants = {
        "mfcc13+d+dd_cmvn_trim": FeatureConfig(),
        "mfcc13+d+dd_cmvn_notrim": FeatureConfig(trim_silence=False),
        "mfcc13_cmvn_trim": FeatureConfig(deltas=False),
        "mfcc20+d+dd_cmvn_trim_40mel": FeatureConfig(n_mfcc=20, n_mels=40),
    }
    grid = []
    best = None
    for name, fcfg in variants.items():
        t0 = time.time()
        rec = DTWRecognizer(RecognizerConfig(features=fcfg), feats_for(train, fcfg), [u.class_id for u in train])
        dists = batch_distances(rec, feats_for(dev, fcfg))
        for k in (1, 3, 5):
            preds = [rec.predict_from_distances(d, k=k, threshold=None) for d in dists]
            s = summarize(dev, preds)
            grid.append({"features": name, "k": k, "top1": s["top1"], "top3": s["top3"]})
            print(f"  {name:32s} k={k}  top1={s['top1']:.3f}  top3={s['top3']:.3f}  ({time.time() - t0:.0f}s)")
            if (fcfg.trim_silence or not REQUIRE_TRIM) and (best is None or s["top1"] > best[0]):
                best = (s["top1"], name, fcfg, k, rec, dists)
    assert best is not None
    _, name, fcfg, k, rec, dists = best
    print(f"meilleure configuration dev : {name}, k={k}")

    # Seuil de rejet : quantile des meilleurs scores des commandes connues du dev
    known_best = np.array([rec.predict_from_distances(d, k=k, threshold=None).ranking[0][1] for d in dists])
    threshold = float(np.quantile(known_best, 1 - FALSE_REJECT_TARGET))
    oov_dists = batch_distances(rec, feats_for(dev_oov, fcfg))
    oov_best = np.array([rec.predict_from_distances(d, k=k, threshold=None).ranking[0][1] for d in oov_dists])
    oov_accept = float(np.mean(oov_best <= threshold))
    print(f"seuil de rejet = {threshold:.4f} -> hors-vocabulaire accepté à tort sur dev : {oov_accept:.3f}")

    cfg = RecognizerConfig(features=fcfg, k=k, reject_threshold=threshold)
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    DEV_FILE.write_text(json.dumps({
        "split_version": SPLIT_VERSION, "git_sha": git_sha(),
        "selected": {"features_name": name, **cfg.to_dict()},
        "threshold_rule": f"quantile {1 - FALSE_REJECT_TARGET:.2f} des meilleurs scores des commandes connues (dev)",
        "dev_oov_false_acceptance": oov_accept,
        "grid": grid,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"écrit : {DEV_FILE}")


def final(force: bool) -> None:
    if TEST_FILE.exists() and not force:
        sys.exit(f"{TEST_FILE} existe déjà : le split test ne s'évalue qu'une fois (--force pour refaire, à documenter).")
    dev_cfg = json.loads(DEV_FILE.read_text(encoding="utf-8"))
    cfg = RecognizerConfig.from_dict(dev_cfg["selected"])
    train, test, test_oov = prepare("test")
    vocab = load_susu_vocab()
    t0 = time.time()
    rec = DTWRecognizer(cfg, feats_for(train, cfg.features), [u.class_id for u in train])
    preds = [rec.predict_from_distances(d) for d in batch_distances(rec, feats_for(test, cfg.features))]
    oov_preds = [rec.predict_from_distances(d) for d in batch_distances(rec, feats_for(test_oov, cfg.features))]

    classes = rec.classes
    confusion = [[0] * len(classes) for _ in classes]
    for u, p in zip(test, preds):
        confusion[classes.index(u.class_id)][classes.index(p.best)] += 1
    uniq = one_per_pronunciation(test)

    result = {
        "method": "MFCC + DTW, k plus proches voisins, aucun entraînement",
        "split_version": SPLIT_VERSION, "git_sha": git_sha(), "evaluated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "config": dev_cfg["selected"],
        "n_templates": len(train), "n_test_speakers": len({u.speaker_id for u in test}),
        "per_file": summarize(test, preds),
        "per_pronunciation": summarize([test[i] for i in uniq], [preds[i] for i in uniq]),
        "out_of_vocabulary": {
            "n": len(oov_preds),
            "false_acceptance_rate": sum(p.accepted for p in oov_preds) / len(oov_preds),
            "note": "énoncés non susu des locuteurs test (autres langues, prénoms) : approximation du hors-vocabulaire",
        },
        "by_mothertongue": breakdown(test, preds, lambda u: u.speaker_mothertongue),
        "by_device": breakdown(test, preds, lambda u: u.device_id),
        "by_class": breakdown(test, preds, lambda u: u.class_id),
        "classes": [{"id": c, "french": vocab[c].french, "susu": vocab[c].susu} for c in classes],
        "confusion": confusion,
        "predictions": [
            {"file": u.file, "speaker": u.speaker_id, "device": u.device_id, "mothertongue": u.speaker_mothertongue,
             "true": u.class_id, "top3": [[c, round(s, 4)] for c, s in p.ranking[:3]], "accepted": p.accepted}
            for u, p in zip(test, preds)
        ],
        "runtime_s": round(time.time() - t0, 1),
    }
    TEST_FILE.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({k: result[k] for k in ("per_file", "per_pronunciation", "out_of_vocabulary", "by_mothertongue")},
                     indent=2, ensure_ascii=False))
    print(f"écrit : {TEST_FILE}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["tune", "final"])
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    tune() if args.mode == "tune" else final(args.force)


if __name__ == "__main__":
    main()
