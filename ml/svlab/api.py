"""API locale de démonstration (aucune dépendance Internet).

  cd ml && .venv/bin/uvicorn svlab.api:app --host 127.0.0.1 --port 8000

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
from .recognizer import DTWRecognizer, Prediction, RecognizerConfig
from .splits import load_split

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
        "french": lex["francais"],
        "susu": lex["susu_corrige"] or lex["susu_source"],
        "status": lex["statut"],
        "audio": f"/api/audio/{lex['audio_principal']}",
        "audio_alt": f"/api/audio/{lex['audio_alternatif']}",
    }


def prediction_payload(p: Prediction) -> dict:
    return {
        "accepted": p.accepted,
        "best": phrase_payload(p.best) if p.accepted else None,
        "top3": [{**phrase_payload(c), "score": round(score, 4)} for c, score in p.ranking[:3]],
        "threshold": state().cfg.reject_threshold,
    }


@app.get("/api/health")
def health() -> dict:
    s = state()
    return {"status": "ok", "templates": len(s.recognizer.labels), "classes": len(s.recognizer.classes)}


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
    """Un clip par classe et par locuteur TEST natif si possible (d001), sinon autre locuteur test."""
    s = state()
    test = sorted((u for u in s.susu.values() if s.split[u.speaker_id] == "test"),
                  key=lambda u: (u.speaker_mothertongue != "susu", u.device_id, u.speaker_id))
    seen: set[str] = set()
    clips = []
    for u in test:
        if u.class_id in seen:
            continue
        seen.add(u.class_id)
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
    p = s.recognizer.predict(mfcc(load_wav(u.path), s.cfg.features))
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
    return prediction_payload(s.recognizer.predict(mfcc(signal, s.cfg.features)))


@app.get("/api/results")
def results() -> dict:
    if not TEST_FILE.exists():
        raise HTTPException(404, "Évaluation finale non encore réalisée")
    return json.loads(TEST_FILE.read_text(encoding="utf-8"))
