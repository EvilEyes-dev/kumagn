"""Lecture du corpus SLR106 (métadonnées, vocabulaire, groupes de prononciation).

Le corpus n'est pas versionné : il doit être extrait dans ml/data/slr106/ (voir ml/README.md).
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

ML_DIR = Path(__file__).resolve().parent.parent
CORPUS_DIR = ML_DIR / "data" / "slr106" / "nicolingua-0004-west-african-va-asr-corpus" / "data"
AUDIO_DIR = CORPUS_DIR / "audio_samples"
META_DIR = CORPUS_DIR / "meta"

# Fichiers de vocabulaire contenant une colonne Susu (les prénoms n'en ont pas).
_VOCAB_FILES = (
    "vocab_wake_words.csv",
    "vocab_contact_management.csv",
    "vocab_digits.csv",
    "vocab_parents.csv",
)


@dataclass(frozen=True)
class Utterance:
    file: str
    speaker_id: str
    device_id: str
    session_id: str
    language: str
    label: str          # ex. "301_zero__susu"
    class_id: str       # ex. "301"
    speaker_gender: str
    speaker_age: int
    speaker_mothertongue: str

    @property
    def path(self) -> Path:
        return AUDIO_DIR / self.file

    @property
    def group(self) -> tuple[str, str]:
        """Groupe de prononciation : même locuteur + même classe.

        Les fichiers d'un groupe sont très probablement la MÊME prononciation
        captée simultanément par plusieurs appareils (durées identiques dans 72 %
        des cas). Ils ne doivent jamais être répartis entre références et tests.
        """
        return (self.speaker_id, self.label)


@dataclass(frozen=True)
class VocabEntry:
    class_id: str
    english: str
    french: str
    susu: str   # orthographe fournie par les auteurs du corpus : NON vérifiée


def check_corpus_present() -> None:
    if not (META_DIR / "metadata.csv").exists():
        raise FileNotFoundError(
            f"Corpus SLR106 introuvable dans {CORPUS_DIR}. Voir ml/README.md (section Données)."
        )


def load_utterances() -> list[Utterance]:
    check_corpus_present()
    with (META_DIR / "metadata.csv").open(newline="", encoding="utf-8") as f:
        return [
            Utterance(
                file=r["file"],
                speaker_id=r["speaker_id"],
                device_id=r["device_id"],
                session_id=r["recording_session_id"],
                language=r["language"],
                label=r["label"],
                class_id=r["utterance_id"].split("_", 1)[0],
                speaker_gender=r["speaker_gender"],
                speaker_age=int(r["speaker_age"]),
                speaker_mothertongue=r["speaker_mothertongue"],
            )
            for r in csv.DictReader(f)
        ]


def load_susu_vocab() -> dict[str, VocabEntry]:
    """Classe -> entrée de vocabulaire (FR / Susu) d'après les fichiers vocab_*.csv."""
    check_corpus_present()
    vocab: dict[str, VocabEntry] = {}
    for name in _VOCAB_FILES:
        with (META_DIR / name).open(newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                vocab[r["ID"]] = VocabEntry(
                    class_id=r["ID"], english=r["English"], french=r["French"], susu=r["Susu"]
                )
    return vocab
