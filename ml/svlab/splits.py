"""Découpage train / dev / test strictement par locuteur.

Méthode (version slr106_susu_v1) :
  - unité de découpage : speaker_id. Tous les énoncés d'un locuteur, dans
    TOUTES les langues, vont dans le même split (48 des 49 locuteurs sont
    multilingues : un découpage par (locuteur, langue) ferait fuir des voix) ;
  - population : les 43 locuteurs ayant enregistré du susu ; les 6 autres sont
    marqués "excluded" ;
  - stratification par langue maternelle (facteur de biais principal) ;
  - dans chaque strate (ordre alphabétique) : locuteurs triés puis mélangés
    avec un unique random.Random(SEED) ; 30 % test, 20 % dev, reste train
    (en nombre de locuteurs, arrondi Python, au moins 1 si la strate a ≥ 3 locuteurs).

Usage : python -m svlab.splits   (écrit ml/splits/slr106_susu_v1.json)
"""
from __future__ import annotations

import hashlib
import json
import random
from collections import Counter
from pathlib import Path

from .corpus import ML_DIR, Utterance, load_utterances

SPLIT_VERSION = "slr106_susu_v1"
SEED = 20261215
RATIOS = {"test": 0.30, "dev": 0.20}
SPLIT_FILE = ML_DIR / "splits" / f"{SPLIT_VERSION}.json"


def compute_split(utterances: list[Utterance]) -> dict[str, str]:
    susu = [u for u in utterances if u.language == "susu"]
    stratum = {u.speaker_id: u.speaker_mothertongue for u in susu}
    rng = random.Random(SEED)
    split: dict[str, str] = {}
    for s in sorted(set(stratum.values())):
        speakers = sorted(spk for spk, st in stratum.items() if st == s)
        rng.shuffle(speakers)
        n = len(speakers)
        n_test = max(1, round(n * RATIOS["test"])) if n >= 3 else 0
        n_dev = max(1, round(n * RATIOS["dev"])) if n >= 3 else 0
        for i, spk in enumerate(speakers):
            split[spk] = "test" if i < n_test else "dev" if i < n_test + n_dev else "train"
    for u in utterances:
        split.setdefault(u.speaker_id, "excluded")
    return split


def verify_no_leakage(utterances: list[Utterance], split: dict[str, str]) -> None:
    """Échoue si un locuteur ou un groupe de prononciation apparaît dans deux splits."""
    seen: dict[object, str] = {}
    for u in utterances:
        for key in (("spk", u.speaker_id), ("grp", u.group)):
            s = split[u.speaker_id]
            if seen.setdefault(key, s) != s:
                raise AssertionError(f"Fuite : {key} présent dans {seen[key]} et {s}")


def load_split() -> dict[str, str]:
    if not SPLIT_FILE.exists():
        raise FileNotFoundError(f"{SPLIT_FILE} absent : lancer `python -m svlab.splits`.")
    return json.loads(SPLIT_FILE.read_text(encoding="utf-8"))["speakers"]


def main() -> None:
    utts = load_utterances()
    split = compute_split(utts)
    verify_no_leakage(utts, split)
    meta_sha = hashlib.sha256((Path(utts[0].path).parent.parent / "meta" / "metadata.csv").read_bytes()).hexdigest()
    susu = [u for u in utts if u.language == "susu"]
    summary = {
        s: {
            "speakers": sum(1 for v in split.values() if v == s),
            "susu_files": sum(1 for u in susu if split[u.speaker_id] == s),
            "susu_pronunciations": len({u.group for u in susu if split[u.speaker_id] == s}),
            "mothertongue": dict(Counter(
                next(u.speaker_mothertongue for u in susu if u.speaker_id == spk)
                for spk, v in split.items() if v == s
            )) if s != "excluded" else {},
        }
        for s in ("train", "dev", "test", "excluded")
    }
    SPLIT_FILE.parent.mkdir(parents=True, exist_ok=True)
    SPLIT_FILE.write_text(json.dumps({
        "version": SPLIT_VERSION,
        "seed": SEED,
        "method": "speaker-level, stratified by speaker_mothertongue, ratios test=0.30 dev=0.20 train=rest (in speakers)",
        "metadata_sha256": meta_sha,
        "summary": summary,
        "speakers": dict(sorted(split.items())),
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Split écrit : {SPLIT_FILE}")
    print("Aucune fuite de locuteur ni de groupe de prononciation : vérifié.")
    for s, v in summary.items():
        print(f"  {s:8s} {v}")


if __name__ == "__main__":
    main()
