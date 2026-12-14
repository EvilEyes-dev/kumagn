"""Tableau de validation linguistique du lexique (susu <-> français).

  python -m svlab.lexicon

Fichier : ml/lexicon/slr106_susu_lexicon.csv (versionné). Deux sources, toujours distinguées
par la colonne `source` :
  - `slr106`       : les 20 classes susu du corpus. Les colonnes *_source / francais / anglais
                     reproduisent le corpus tel quel (traçabilité) ;
  - `soussouvoice` : expressions ajoutées par l'équipe (ex. 311 « fouyan »), sans audio du corpus.

Les décisions humaines ne sont JAMAIS écrasées par une régénération : statut, verifie_par,
verifie_le, remarques et les corrections (susu_corrige, francais_corrige, anglais_corrige).
L'application affiche la correction si elle existe, sinon le texte source.

Deux validations DISTINCTES, modifiées uniquement par une personne compétente :
  - statut_linguistique (texte et sens)      : non_verifie | valide | a_corriger
  - statut_audio (écoute des clips A et B)   : non_verifie | valide | a_corriger | sans_audio
Valider le sens d'une expression ne valide PAS ses enregistrements.
Clips proposés pour les classes du corpus : locuteurs natifs du split TRAIN, appareil d001,
ayant enregistré les 20 classes. Ils sont copiés dans ml/data/lexicon_review/ (hors Git).
"""
from __future__ import annotations

import csv
import shutil

from .corpus import ML_DIR, load_susu_vocab, load_utterances
from .splits import load_split

LEXICON_FILE = ML_DIR / "lexicon" / "slr106_susu_lexicon.csv"
REVIEW_DIR = ML_DIR / "data" / "lexicon_review"
FIELDS = ["class_id", "source", "susu_source", "francais", "anglais", "audio_principal", "audio_alternatif",
          "locuteurs", "statut_linguistique", "verifie_par", "verifie_le", "susu_corrige", "francais_corrige",
          "anglais_corrige", "statut_audio", "audio_verifie_par", "audio_verifie_le", "remarques"]
HUMAN_FIELDS = ("statut_linguistique", "verifie_par", "verifie_le", "susu_corrige", "francais_corrige",
                "anglais_corrige", "statut_audio", "audio_verifie_par", "audio_verifie_le", "remarques")


def read_lexicon() -> list[dict[str, str]]:
    if not LEXICON_FILE.exists():
        return []
    with LEXICON_FILE.open(newline="", encoding="utf-8") as f:
        rows = []
        for r in csv.DictReader(f):
            row = {k: (r.get(k) or "") for k in FIELDS} | {"source": r.get("source") or "slr106"}
            # ancien format : une seule colonne `statut`, qui ne portait que sur le texte et le sens
            row["statut_linguistique"] = row["statut_linguistique"] or r.get("statut") or ""
            rows.append(row)
        return rows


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

    existing = {r["class_id"]: r for r in read_lexicon()}
    for cid in vocab:
        if existing.get(cid, {}).get("source", "slr106") != "slr106":
            raise SystemExit(f"Conflit : l'identifiant {cid} du corpus est déjà utilisé par une autre source.")

    REVIEW_DIR.mkdir(parents=True, exist_ok=True)
    rows = []
    for cid in sorted(vocab):
        v = vocab[cid]
        a, b = by_key[(primary, cid)], by_key[(alternate, cid)]
        for u, tag in ((a, "A"), (b, "B")):
            shutil.copy2(u.path, REVIEW_DIR / f"{cid}_{tag}_{u.file}")
        prev = existing.get(cid, {})
        rows.append({
            "class_id": cid, "source": "slr106", "susu_source": v.susu, "francais": v.french, "anglais": v.english,
            "audio_principal": a.file, "audio_alternatif": b.file, "locuteurs": f"{primary} / {alternate}",
            **{k: prev.get(k, "") for k in HUMAN_FIELDS},
        })
        rows[-1]["statut_linguistique"] = rows[-1]["statut_linguistique"] or "non_verifie"
        rows[-1]["statut_audio"] = rows[-1]["statut_audio"] or "non_verifie"
    # Entrées ajoutées par l'équipe : recopiées telles quelles
    rows += [r for cid, r in sorted(existing.items()) if r["source"] != "slr106"]

    LEXICON_FILE.parent.mkdir(parents=True, exist_ok=True)
    with LEXICON_FILE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)
    print(f"{len(rows)} expressions -> {LEXICON_FILE}")
    print("par source :", {s: sum(r['source'] == s for r in rows) for s in {r['source'] for r in rows}})
    for col in ("statut_linguistique", "statut_audio"):
        print(f"{col} :", {s: sum(r[col] == s for r in rows) for s in sorted({r[col] for r in rows})})


if __name__ == "__main__":
    main()
