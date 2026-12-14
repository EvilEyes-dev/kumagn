"""Construit le tableau de validation linguistique du lexique SLR106 (susu <-> français).

  python -m svlab.lexicon

- Écrit ml/lexicon/slr106_susu_lexicon.csv (versionné) : une ligne par expression,
  statut "non_verifie" par défaut. Seule une personne compétente change ce statut
  (valeurs : non_verifie | valide | a_corriger), à la main, en remplissant
  verifie_par / verifie_le / remarques.
- Copie les clips candidats dans ml/data/lexicon_review/ (ignoré par Git) pour l'écoute.

Clips proposés : locuteurs dont la langue maternelle est le susu, du split TRAIN,
appareil d001, ayant enregistré les 20 classes. Les textes susu viennent des
fichiers vocab_*.csv des auteurs du corpus et ne sont PAS vérifiés.
"""
from __future__ import annotations

import csv
import shutil

from .corpus import ML_DIR, load_susu_vocab, load_utterances
from .splits import load_split

LEXICON_FILE = ML_DIR / "lexicon" / "slr106_susu_lexicon.csv"
REVIEW_DIR = ML_DIR / "data" / "lexicon_review"
FIELDS = ["class_id", "susu_source", "francais", "anglais", "audio_principal", "audio_alternatif",
          "locuteurs", "statut", "verifie_par", "verifie_le", "susu_corrige", "remarques"]


def main() -> None:
    utts = load_utterances()
    split = load_split()
    vocab = load_susu_vocab()
    natives = [u for u in utts if u.language == "susu" and u.speaker_mothertongue == "susu"
               and split[u.speaker_id] == "train" and u.device_id == "d001"]
    classes_by_spk: dict[str, set[str]] = {}
    for u in natives:
        classes_by_spk.setdefault(u.speaker_id, set()).add(u.class_id)
    complete = sorted(s for s, c in classes_by_spk.items() if c >= set(vocab))
    if len(complete) < 2:
        raise SystemExit(f"Moins de deux locuteurs natifs complets : {complete}")
    primary, alternate = complete[:2]
    by_key = {(u.speaker_id, u.class_id): u for u in natives}

    existing: dict[str, dict[str, str]] = {}
    if LEXICON_FILE.exists():  # ne jamais écraser une validation humaine
        with LEXICON_FILE.open(newline="", encoding="utf-8") as f:
            existing = {r["class_id"]: r for r in csv.DictReader(f)}

    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    rows = []
    for cid in sorted(vocab):
        v = vocab[cid]
        a, b = by_key[(primary, cid)], by_key[(alternate, cid)]
        for u, tag in ((a, "A"), (b, "B")):
            shutil.copy2(u.path, REVIEW_DIR / f"{cid}_{tag}_{u.file}")
        prev = existing.get(cid, {})
        rows.append({
            "class_id": cid, "susu_source": v.susu, "francais": v.french, "anglais": v.english,
            "audio_principal": a.file, "audio_alternatif": b.file, "locuteurs": f"{primary} / {alternate}",
            "statut": prev.get("statut", "non_verifie"), "verifie_par": prev.get("verifie_par", ""),
            "verifie_le": prev.get("verifie_le", ""), "susu_corrige": prev.get("susu_corrige", ""),
            "remarques": prev.get("remarques", ""),
        })
    LEXICON_FILE.parent.mkdir(parents=True, exist_ok=True)
    with LEXICON_FILE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} expressions -> {LEXICON_FILE}")
    print(f"clips à écouter -> {REVIEW_DIR}")
    print("statuts :", {s: sum(r['statut'] == s for r in rows) for s in {r['statut'] for r in rows}})


if __name__ == "__main__":
    main()
