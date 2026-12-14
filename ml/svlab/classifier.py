"""Expérience ciblée : classifieur ENTRAÎNÉ avec classe « inconnu », pour améliorer le rejet.

  python -m svlab.classifier tune    -> entraînement sur TRAIN, choix sur DEV  (results/clf_dev.json)
  python -m svlab.classifier final   -> UNE évaluation sur TEST + comparaison DTW (results/clf_test.json)

Données d'entraînement (TRAIN uniquement) :
  - 20 commandes : énoncés susu des locuteurs train ;
  - classe « inconnu » : énoncés NON susu (autres langues, prénoms) des locuteurs train.
Limite : « inconnu » = d'autres langues du corpus, PAS d'autres phrases soussou.

Candidats (petite grille, budget 2 h) :
  A. MFCC ramenées à N trames (interpolation) + moyenne/écart-type -> régression logistique ou SVM RBF ;
  B. scores DTW par classe (k=3) -> régression logistique. Pour les exemples d'entraînement, les
     références du MÊME locuteur sont exclues (sinon l'exemple se reconnaîtrait lui-même).
Rejet : confiance = probabilité maximale parmi les 20 commandes ; seuil = rejet de 10 % des
commandes connues du DEV (même règle que la baseline DTW).

CRITÈRE D'ADOPTION, fixé AVANT toute exécution, évalué sur DEV :
  acceptation erronée du hors-vocabulaire réduite d'au moins 10 points vs DTW
  ET top-1 au plus 3 points sous DTW (au même taux de rejet des connus, 10 % sur dev).
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from collections import Counter, defaultdict

import joblib
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from .corpus import ML_DIR, Utterance, load_susu_vocab, load_utterances
from .evaluate import DEV_FILE, RESULTS_DIR, TEST_FILE, feats_for, git_sha, one_per_pronunciation
from .features import FeatureConfig
from .recognizer import DTWRecognizer, RecognizerConfig, batch_distances, class_scores
from .splits import SPLIT_VERSION, load_split, verify_no_leakage

UNKNOWN = "unknown"
FRR_TARGET = 0.10
MIN_FAR_GAIN = 0.10      # points absolus
MAX_TOP1_LOSS = 0.03
CLF_DEV_FILE = RESULTS_DIR / "clf_dev.json"
CLF_TEST_FILE = RESULTS_DIR / "clf_test.json"
FEATS = FeatureConfig()  # même extraction que la baseline DTW retenue


def fixed_length(feats: np.ndarray, n: int) -> np.ndarray:
    pos = np.linspace(0, len(feats) - 1, n)
    resampled = np.stack([np.interp(pos, np.arange(len(feats)), feats[:, d]) for d in range(feats.shape[1])], axis=1)
    return np.concatenate([resampled.ravel(), feats.mean(axis=0), feats.std(axis=0)])


def data(split_name: str) -> tuple[list[Utterance], list[Utterance]]:
    utts = load_utterances()
    split = load_split()
    verify_no_leakage(utts, split)
    known = [u for u in utts if u.language == "susu" and split[u.speaker_id] == split_name]
    oov = [u for u in utts if u.language != "susu" and split[u.speaker_id] == split_name]
    return known, oov


def dtw_score_vectors(rec: DTWRecognizer, template_speakers: np.ndarray, utts: list[Utterance],
                      feats: list[np.ndarray]) -> np.ndarray:
    """Vecteur des 20 scores DTW par classe ; références du même locuteur exclues."""
    out = []
    for u, d in zip(utts, batch_distances(rec, feats)):
        d = d.copy()
        d[template_speakers == u.speaker_id] = np.inf
        out.append([s for _, s in sorted(class_scores(d, rec.labels, rec.classes, 3))])
    return np.array(out)


def known_confidence(model, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(classe connue la plus probable, sa probabilité)."""
    proba = model.predict_proba(X)
    classes = list(model.classes_)
    known_idx = [i for i, c in enumerate(classes) if c != UNKNOWN]
    best = np.array(known_idx)[proba[:, known_idx].argmax(axis=1)]
    return np.array(classes)[best], proba[np.arange(len(X)), best]


def evaluate_split(pred, conf, thr, known_labels, oov_conf):
    top1 = float(np.mean(pred == known_labels))
    accepted = conf >= thr
    return {
        "top1": top1,
        "false_rejection_rate": float(1 - accepted.mean()),
        "accuracy_when_accepted": float(np.mean(pred[accepted] == known_labels[accepted])) if accepted.any() else None,
        "oov_false_acceptance": float(np.mean(oov_conf >= thr)),
    }


def build_features(kind: str, n: int | None, utts: list[Utterance], feats: list[np.ndarray], ctx: dict) -> np.ndarray:
    if kind == "mfcc":
        assert n is not None
        return np.stack([fixed_length(f, n) for f in feats])
    return dtw_score_vectors(ctx["rec"], ctx["tpl_spk"], utts, feats)


# Régression logistique : `alpha = 1/C`. scikit-learn 1.10 déprécie `C` (retrait prévu en 1.14) ;
# vérifié sur 1.10.0 : coefficients identiques pour C=1 (écart <= 1e-16 pour C=0,1 et 10).
# Les noms des candidats gardent la notation C des résultats enregistrés.
# SVC(probability=True) est déprécié (retrait en 1.11) : conservé tel quel, car son remplacement
# (CalibratedClassifierCV) n'est pas équivalent ; scikit-learn est donc figé à 1.10.0 (requirements.txt).
CANDIDATES = [
    ("A_logreg_N16_C0.1", "mfcc", 16, lambda: LogisticRegression(alpha=1 / 0.1, max_iter=3000, class_weight="balanced")),
    ("A_logreg_N16_C1", "mfcc", 16, lambda: LogisticRegression(alpha=1 / 1.0, max_iter=3000, class_weight="balanced")),
    ("A_svm_N16_C10", "mfcc", 16, lambda: SVC(C=10, gamma="scale", probability=True, class_weight="balanced", random_state=0)),
    ("A_svm_N24_C10", "mfcc", 24, lambda: SVC(C=10, gamma="scale", probability=True, class_weight="balanced", random_state=0)),
    ("B_dtwscores_logreg_C1", "dtw", None, lambda: LogisticRegression(alpha=1 / 1.0, max_iter=3000, class_weight="balanced")),
    ("B_dtwscores_logreg_C10", "dtw", None, lambda: LogisticRegression(alpha=1 / 10.0, max_iter=3000, class_weight="balanced")),
]


def context() -> dict:
    train_known, train_oov = data("train")
    rec = DTWRecognizer(RecognizerConfig(features=FEATS, k=3), feats_for(train_known, FEATS),
                        [u.class_id for u in train_known])
    return {"rec": rec, "tpl_spk": np.array([u.speaker_id for u in train_known]),
            "train": train_known + train_oov,
            "y_train": np.array([u.class_id for u in train_known] + [UNKNOWN] * len(train_oov))}


def tune() -> None:
    t0 = time.time()
    ctx = context()
    dev_known, dev_oov = data("dev")
    train_feats = feats_for(ctx["train"], FEATS)
    dk_feats, do_feats = feats_for(dev_known, FEATS), feats_for(dev_oov, FEATS)
    y_dev = np.array([u.class_id for u in dev_known])
    dtw_dev = json.loads(DEV_FILE.read_text(encoding="utf-8"))
    dtw_ref = {"top1": next(g["top1"] for g in dtw_dev["grid"]
                            if g["features"] == dtw_dev["selected"]["features_name"] and g["k"] == dtw_dev["selected"]["k"]),
               "oov_false_acceptance": dtw_dev["dev_oov_false_acceptance"]}
    print(f"TRAIN : {len(ctx['train'])} énoncés ({Counter(ctx['y_train'] == UNKNOWN)[True]} « inconnu ») | "
          f"DEV : {len(dev_known)} connus, {len(dev_oov)} hors-vocabulaire | DTW dev : {dtw_ref}")

    cache: dict[tuple, tuple] = {}
    grid = []
    for name, kind, n, make in CANDIDATES:
        key = (kind, n)
        if key not in cache:
            cache[key] = tuple(build_features(kind, n, u, f, ctx) for u, f in
                               ((ctx["train"], train_feats), (dev_known, dk_feats), (dev_oov, do_feats)))
        Xtr, Xdk, Xdo = cache[key]
        model = make_pipeline(StandardScaler(), make()).fit(Xtr, ctx["y_train"])
        pred, conf = known_confidence(model, Xdk)
        _, oconf = known_confidence(model, Xdo)
        thr = float(np.quantile(conf, FRR_TARGET))
        m = {"name": name, "threshold": thr, **evaluate_split(pred, conf, thr, y_dev, oconf)}
        m["adoptable"] = (dtw_ref["oov_false_acceptance"] - m["oov_false_acceptance"] >= MIN_FAR_GAIN
                          and dtw_ref["top1"] - m["top1"] <= MAX_TOP1_LOSS)
        grid.append(m)
        print(f"  {name:26s} top1={m['top1']:.3f} rejet_connus={m['false_rejection_rate']:.3f} "
              f"oov_accepté={m['oov_false_acceptance']:.3f} adoptable={m['adoptable']}  ({time.time() - t0:.0f}s)")

    eligible = [g for g in grid if g["adoptable"]]
    selected = min(eligible, key=lambda g: (g["oov_false_acceptance"], -g["top1"])) if eligible else None
    CLF_DEV_FILE.write_text(json.dumps({
        "split_version": SPLIT_VERSION, "git_sha": git_sha(), "dtw_dev_reference": dtw_ref,
        "criterion": f"gain hors-vocabulaire >= {MIN_FAR_GAIN:.2f} et perte top1 <= {MAX_TOP1_LOSS:.2f} (dev)",
        "grid": grid, "selected": selected["name"] if selected else None,
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("SÉLECTION :", selected["name"] if selected else "aucune -> conserver DTW")


def per_mothertongue(utts, correct, accepted) -> dict:
    g: dict[str, list[tuple[bool, bool]]] = defaultdict(list)
    for u, c, a in zip(utts, correct, accepted):
        g[u.speaker_mothertongue].append((c, a))
    return {k: {"n_files": len(v), "n_speakers": len({u.speaker_id for u in utts if u.speaker_mothertongue == k}),
                "top1": sum(c for c, _ in v) / len(v), "false_rejection_rate": 1 - sum(a for _, a in v) / len(v)}
            for k, v in sorted(g.items())}


def final(force: bool) -> None:
    if CLF_TEST_FILE.exists() and not force:
        sys.exit(f"{CLF_TEST_FILE} existe déjà : TEST ne s'évalue qu'une fois.")
    dev = json.loads(CLF_DEV_FILE.read_text(encoding="utf-8"))
    if not dev["selected"]:
        sys.exit("Aucun classifieur adoptable sur DEV : on conserve DTW, pas d'évaluation TEST.")
    name, kind, n, make = next(c for c in CANDIDATES if c[0] == dev["selected"])
    thr = next(g["threshold"] for g in dev["grid"] if g["name"] == name)
    ctx = context()
    test_known, test_oov = data("test")
    train_feats = feats_for(ctx["train"], FEATS)
    model = make_pipeline(StandardScaler(), make()).fit(
        build_features(kind, n, ctx["train"], train_feats, ctx), ctx["y_train"])
    pred, conf = known_confidence(model, build_features(kind, n, test_known, feats_for(test_known, FEATS), ctx))
    _, oconf = known_confidence(model, build_features(kind, n, test_oov, feats_for(test_oov, FEATS), ctx))
    y = np.array([u.class_id for u in test_known])
    accepted = conf >= thr
    classes = sorted(set(y))
    # matrice : lignes = vraie classe, colonnes = 20 classes + "rejeté"
    confusion = [[0] * (len(classes) + 1) for _ in classes]
    for t, p, a in zip(y, pred, accepted):
        confusion[classes.index(t)][classes.index(p) if a else len(classes)] += 1
    uniq = one_per_pronunciation(test_known)

    dtw = json.loads(TEST_FILE.read_text(encoding="utf-8"))
    dtw_by_file = {p["file"]: p for p in dtw["predictions"]}
    dtw_correct = np.array([dtw_by_file[u.file]["top3"][0][0] == u.class_id for u in test_known])
    dtw_accepted = np.array([dtw_by_file[u.file]["accepted"] for u in test_known])
    dtw_conf = [[0] * (len(classes) + 1) for _ in classes]
    for u in test_known:
        p = dtw_by_file[u.file]
        dtw_conf[classes.index(u.class_id)][classes.index(p["top3"][0][0]) if p["accepted"] else len(classes)] += 1

    oov_by_lang = defaultdict(list)
    for u, c in zip(test_oov, oconf):
        oov_by_lang[u.language].append(bool(c >= thr))
    vocab = load_susu_vocab()
    result = {
        "method": f"classifieur ENTRAÎNÉ ({name}) avec classe « inconnu », configuration figée sur DEV",
        "split_version": SPLIT_VERSION, "git_sha": git_sha(), "evaluated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "threshold": thr, "n_train": len(ctx["train"]),
        "classifier": {
            "per_file": evaluate_split(pred, conf, thr, y, oconf),
            "per_pronunciation": evaluate_split(pred[uniq], conf[uniq], thr, y[uniq], oconf),
            "oov_by_language": {k: {"n": len(v), "false_acceptance": sum(v) / len(v)} for k, v in sorted(oov_by_lang.items())},
            "by_mothertongue": per_mothertongue(test_known, pred == y, accepted),
            "confusion_with_reject": confusion,
        },
        "dtw_same_test": {
            "per_file": {"top1": dtw["per_file"]["top1"], "false_rejection_rate": dtw["per_file"]["false_rejection_rate"],
                         "accuracy_when_accepted": dtw["per_file"]["accuracy_when_accepted"],
                         "oov_false_acceptance": dtw["out_of_vocabulary"]["false_acceptance_rate"]},
            "by_mothertongue": per_mothertongue(test_known, dtw_correct, dtw_accepted),
            "confusion_with_reject": dtw_conf,
        },
        "classes": [{"id": c, "french": vocab[c].french, "susu": vocab[c].susu} for c in classes],
        "oov_note": "hors-vocabulaire = autres langues du corpus et prénoms, PAS des phrases soussou inconnues",
    }
    CLF_TEST_FILE.write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({k: result[k] for k in ("threshold",)} | {
        "classifier": {k: result["classifier"][k] for k in ("per_file", "per_pronunciation", "oov_by_language", "by_mothertongue")},
        "dtw_same_test": {k: result["dtw_same_test"][k] for k in ("per_file", "by_mothertongue")},
    }, indent=1, ensure_ascii=False))
    print(f"écrit : {CLF_TEST_FILE}")


MODEL_FILE = ML_DIR / "data" / "models" / "classifier.joblib"   # hors Git (ml/data/)


def export() -> None:
    """Ré-entraîne la configuration GELÉE sur TRAIN uniquement et l'enregistre pour l'API.

    N'accède pas à TEST. Fichier local de confiance : ne jamais charger un .joblib d'origine inconnue.
    """
    dev = json.loads(CLF_DEV_FILE.read_text(encoding="utf-8"))
    if not dev["selected"]:
        sys.exit("Aucun classifieur adopté : l'API utilise DTW.")
    name, kind, n, make = next(c for c in CANDIDATES if c[0] == dev["selected"])
    if kind != "dtw":
        sys.exit("Seul le candidat B (scores DTW) est pris en charge par l'API.")
    thr = next(g["threshold"] for g in dev["grid"] if g["name"] == name)
    ctx = context()
    model = make_pipeline(StandardScaler(), make()).fit(
        build_features(kind, n, ctx["train"], feats_for(ctx["train"], FEATS), ctx), ctx["y_train"])
    MODEL_FILE.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"name": name, "threshold": thr, "model": model, "split_version": SPLIT_VERSION}, MODEL_FILE)
    print(f"modèle {name} (seuil {thr:.4f}) -> {MODEL_FILE}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["tune", "final", "export"])
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    {"tune": tune, "export": export}.get(args.mode, lambda: final(args.force))()


if __name__ == "__main__":
    main()
