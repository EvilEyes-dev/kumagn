"""API locale de démonstration (aucune dépendance Internet).

  cd ml && .venv/bin/uvicorn svlab.api:app --host 127.0.0.1 --port 8000
  SV_MODEL=dtw .venv/bin/uvicorn ...   -> force la baseline DTW (sinon : classifieur s'il a été exporté)

Routes :
  GET  /api/health
  GET  /api/phrases            lexique (statut de validation inclus)
  GET  /api/audio/{file}       clip susu du corpus (liste blanche = métadonnées)
  GET  /api/demo-clips         clips de locuteurs du split TEST (jamais vus en référence)
  POST /api/recognize          audio du navigateur (webm/ogg/mp4/wav) -> commande reconnue
  POST /api/recognize-clip     reconnaissance d'un clip du corpus (mode démonstration)
  GET  /api/results            résultats mesurés sur le split test
"""
from __future__ import annotations

import csv
import json
import os
import subprocess
import tempfile
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from .corpus import Utterance, load_susu_vocab, load_utterances
from .evaluate import DEV_FILE, TEST_FILE
from .features import load_wav, mfcc
from .lexicon import LEXICON_FILE
from .recognizer import DTWRecognizer, Prediction, RecognizerConfig, class_scores
from .splits import load_split

CLASSIFIER_FILE = Path(__file__).resolve().parent.parent / "data" / "models" / "classifier.joblib"
DTW_NAME = "MFCC + DTW"
CLF_NAME = "DTW + régression logistique (entraînée)"
UNKNOWN = "unknown"


MAX_UPLOAD_BYTES = 2 * 1024 * 1024   # ~10 s d'audio compressé : largement suffisant
MAX_SECONDS = 6.0

app = FastAPI(title="SoussouVoice Lab API", docs_url="/api/docs", openapi_url="/api/openapi.json")


class _State:
    def __init__(self) -> None:
        if not DEV_FILE.exists():
            raise RuntimeError("results/dtw_dev.json absent : lancer `python -m svlab.evaluate tune`.")
        self.cfg = RecognizerConfig.from_dict(json.loads(DEV_FILE.read_text(encoding="utf-8"))["selected"])
        utts = load_utterances()
        split = load_split()
        self.vocab = load_susu_vocab()
        self.susu: dict[str, Utterance] = {u.file: u for u in utts if u.language == "susu"}
        self.split = split
        train = [u for u in self.susu.values() if split[u.speaker_id] == "train"]
        self.recognizer = DTWRecognizer(
            self.cfg, [mfcc(load_wav(u.path), self.cfg.features) for u in train], [u.class_id for u in train]
        )
        with LEXICON_FILE.open(newline="", encoding="utf-8") as f:
            self.lexicon = {r["class_id"]: r for r in csv.DictReader(f)}
        # Classifieur adopté (results/clf_dev.json) : fichier local produit par
        # `python -m svlab.classifier export`. Absent -> repli sur DTW seul.
        self.classifier: dict | None = None
        if os.environ.get("SV_MODEL", "classifier") != "dtw" and CLASSIFIER_FILE.exists():
            import joblib  # import local : dépendance utile seulement si le modèle existe
            self.classifier = joblib.load(CLASSIFIER_FILE)

    @property
    def model_name(self) -> str:
        return CLF_NAME if self.classifier else DTW_NAME

    def predict(self, feats) -> dict:
        dists = self.recognizer.distances(feats)
        if self.classifier is None:
            p: Prediction = self.recognizer.predict_from_distances(dists)
            return {"ranking": p.ranking, "accepted": p.accepted, "score_kind": "distance",
                    "threshold": self.cfg.reject_threshold}
        # Même vecteur qu'à l'entraînement : 20 scores DTW (k=3) ordonnés par classe
        vec = [score for _, score in sorted(class_scores(dists, self.recognizer.labels, self.recognizer.classes, 3))]
        model = self.classifier["model"]
        proba = model.predict_proba([vec])[0]
        ranking = sorted(((str(c), float(pr)) for c, pr in zip(model.classes_, proba) if c != UNKNOWN),
                         key=lambda x: -x[1])
        thr = float(self.classifier["threshold"])
        return {"ranking": ranking, "accepted": ranking[0][1] >= thr, "score_kind": "probability", "threshold": thr}


_state: _State | None = None


def state() -> _State:
    global _state
    if _state is None:
        _state = _State()
    return _state


@app.on_event("startup")
def _warmup() -> None:
    state()


def phrase_payload(class_id: str) -> dict:
    s = state()
    lex = s.lexicon[class_id]
    return {
        "id": class_id,
        "source": lex["source"],
        # Les corrections validées par un locuteur priment sur le texte source du corpus
        "french": lex["francais_corrige"] or lex["francais"],
        "susu": lex["susu_corrige"] or lex["susu_source"],
        # Deux validations distinctes : le sens (texte) et l'écoute des enregistrements
        "linguistic_status": lex["statut_linguistique"],
        "audio_status": lex["statut_audio"],
        "audio": f"/api/audio/{lex['audio_principal']}" if lex["audio_principal"] else None,
        "audio_alt": f"/api/audio/{lex['audio_alternatif']}" if lex["audio_alternatif"] else None,
        # Reconnaissable au micro uniquement si la classe a des enregistrements de référence
        "recognizable": class_id in s.recognizer.classes,
    }


def prediction_payload(p: dict) -> dict:
    ranking = p["ranking"]
    return {
        "accepted": p["accepted"],
        "best": phrase_payload(ranking[0][0]) if p["accepted"] else None,
        "top3": [{**phrase_payload(c), "score": round(score, 4)} for c, score in ranking[:3]],
        "score_kind": p["score_kind"],
        "threshold": p["threshold"],
        "model": state().model_name,
    }


@app.get("/api/health")
def health() -> dict:
    s = state()
    return {"status": "ok", "model": s.model_name, "templates": len(s.recognizer.labels), "classes": len(s.recognizer.classes)}


@app.get("/api/phrases")
def phrases() -> list[dict]:
    return [phrase_payload(c) for c in sorted(state().lexicon)]


@app.get("/api/audio/{file}")
def audio(file: str) -> FileResponse:
    u = state().susu.get(file)   # liste blanche : aucun chemin libre
    if u is None:
        raise HTTPException(404, "Clip inconnu")
    return FileResponse(u.path, media_type="audio/wav")


@app.get("/api/demo-clips")
def demo_clips() -> list[dict]:
    """Un clip par classe, locuteurs TEST uniquement.

    Choix déterministe et non sélectionné sur le résultat : on alterne entre les
    locuteurs test natifs (appareil d001) ; si aucun natif n'a la classe, on prend
    le premier locuteur test (ordre alphabétique) qui l'a enregistrée.
    """
    s = state()
    test = [u for u in s.susu.values() if s.split[u.speaker_id] == "test"]
    natives = sorted({u.speaker_id for u in test if u.speaker_mothertongue == "susu"})
    clips = []
    for i, cid in enumerate(s.recognizer.classes):  # seules les classes enregistrées
        candidates = sorted((u for u in test if u.class_id == cid),
                            key=lambda u: (u.device_id != "d001", u.speaker_id))
        preferred = [natives[(i + k) % len(natives)] for k in range(len(natives))] if natives else []
        u = next((c for spk in preferred for c in candidates if c.speaker_id == spk), candidates[0])
        clips.append({"file": u.file, "audio": f"/api/audio/{u.file}", "speaker": u.speaker_id,
                      "mothertongue": u.speaker_mothertongue, "device": u.device_id,
                      "expected": phrase_payload(u.class_id)})
    return sorted(clips, key=lambda c: c["expected"]["id"])


class ClipRequest(BaseModel):
    file: str


@app.post("/api/recognize-clip")
def recognize_clip(req: ClipRequest) -> dict:
    s = state()
    u = s.susu.get(req.file)
    if u is None or s.split[u.speaker_id] == "train":
        raise HTTPException(400, "Seuls les clips de locuteurs non utilisés comme références sont acceptés")
    p = s.predict(mfcc(load_wav(u.path), s.cfg.features))
    return {**prediction_payload(p), "expected": phrase_payload(u.class_id)}


@app.post("/api/recognize")
async def recognize(audio_file: UploadFile) -> dict:
    data = await audio_file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Enregistrement trop long")
    if not data:
        raise HTTPException(400, "Enregistrement vide")
    with tempfile.TemporaryDirectory() as tmp:
        src, dst = Path(tmp) / "in", Path(tmp) / "out.wav"
        src.write_bytes(data)
        try:
            subprocess.run(
                ["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(src),
                 "-t", str(MAX_SECONDS), "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", str(dst)],
                check=True, timeout=15,
            )
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            raise HTTPException(400, "Format audio illisible") from None
        signal = load_wav(dst)
    if len(signal) < 0.2 * 16000:
        raise HTTPException(400, "Enregistrement trop court")
    s = state()
    return prediction_payload(s.predict(mfcc(signal, s.cfg.features)))


def _dtw_system(dtw: dict) -> dict:
    """Recalcule, depuis les prédictions enregistrées, les vues nécessaires à l'interface."""
    classes = [c["id"] for c in dtw["classes"]]
    confusion = [[0] * (len(classes) + 1) for _ in classes]
    groups: dict[str, list[dict]] = {}
    for p in dtw["predictions"]:
        col = classes.index(p["top3"][0][0]) if p["accepted"] else len(classes)
        confusion[classes.index(p["true"])][col] += 1
        groups.setdefault(p["mothertongue"], []).append(p)
    by_mt = {
        mt: {
            "n_files": len(ps),
            "n_speakers": len({p["speaker"] for p in ps}),
            "top1": sum(p["top3"][0][0] == p["true"] for p in ps) / len(ps),
            "false_rejection_rate": 1 - sum(p["accepted"] for p in ps) / len(ps),
        }
        for mt, ps in sorted(groups.items())
    }

    def metrics(block: dict) -> dict:
        return {"top1": block["top1"], "false_rejection_rate": block["false_rejection_rate"],
                "accuracy_when_accepted": block["accuracy_when_accepted"],
                "oov_false_acceptance": dtw["out_of_vocabulary"]["false_acceptance_rate"]}

    return {
        "name": DTW_NAME, "trained": False,
        "per_file": metrics(dtw["per_file"]), "per_pronunciation": metrics(dtw["per_pronunciation"]),
        "top3": dtw["per_file"]["top3"], "by_mothertongue": by_mt, "confusion_with_reject": confusion,
    }


@app.get("/api/results")
def results() -> dict:
    if not TEST_FILE.exists():
        raise HTTPException(404, "Évaluation finale non encore réalisée")
    dtw = json.loads(TEST_FILE.read_text(encoding="utf-8"))
    systems = [_dtw_system(dtw)]
    clf_file = TEST_FILE.parent / "clf_test.json"
    if clf_file.exists():
        clf = json.loads(clf_file.read_text(encoding="utf-8"))
        c = clf["classifier"]
        systems.append({
            "name": CLF_NAME, "trained": True, "per_file": c["per_file"],
            "per_pronunciation": c["per_pronunciation"], "top3": None,
            "by_mothertongue": c["by_mothertongue"], "confusion_with_reject": c["confusion_with_reject"],
        })
    return {
        "test": {"n_speakers": dtw["n_test_speakers"], "n_files": dtw["per_file"]["n"],
                 "n_pronunciations": dtw["per_pronunciation"]["n"], "n_oov": dtw["out_of_vocabulary"]["n"]},
        # Affichage : textes du lexique validé. Les fichiers de résultats, eux, ne sont pas modifiés
        # (ils gardent la traduction du corpus au moment de l'évaluation, ex. 301 = « zero »).
        "classes": [{**c, "french": phrase_payload(c["id"])["french"], "susu": phrase_payload(c["id"])["susu"]}
                    for c in dtw["classes"]],
        "systems": systems,
        "selected": state().model_name,
        "oov_note": "Il s'agit d'énoncés d'autres langues du corpus (maninka, pular, français) et prénoms. "
                    "Ce n'est pas une mesure du rejet de phrases soussou inconnues.",
    }
