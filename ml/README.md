# SoussouVoice Lab (`ml/`)

Reconnaissance de **commandes vocales en soussou** sur un vocabulaire restreint (20 expressions du corpus SLR106),
et API locale de démonstration. Fonctionne **sans Internet** une fois installé.

> Ce n'est **pas** un traducteur libre : le système reconnaît uniquement 20 expressions connues
> et associe chacune à son équivalent français. Toute autre parole doit être rejetée (rejet imparfait, voir Limites).

## Installation

Prérequis : Python 3.12, `ffmpeg` dans le PATH. L'environnement est isolé dans `ml/.venv` (ignoré par Git).

```bash
cd ml
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt     # numpy, scipy, scikit-learn, soundfile, fastapi, uvicorn
```

Ni PyTorch ni MMS ne sont nécessaires.

## Données (hors Git)

Corpus **SLR106** — *West African Virtual Assistant Speech Recognition Corpus*, Doumbouya, Einstein & Piech (AAAI 2021),
licence **CC BY-SA 4.0**, https://www.openslr.org/106/

```bash
mkdir -p data/slr106 && cd data/slr106
# archive de 254 926 537 octets
curl -LO https://nicolingua.s3.eu-west-2.amazonaws.com/nicolingua-0004-west-african-va-asr-corpus.tgz
echo "6a121cabbaf94970f0d63749c4ddc960051a5aaefc8c5d64f4a246e78c6d7c2e  nicolingua-0004-west-african-va-asr-corpus.tgz" | sha256sum -c
tar xzf nicolingua-0004-west-african-va-asr-corpus.tgz
```

`ml/data/` est ignoré par Git : aucun fichier audio n'est versionné.

## Commandes

```bash
cd ml
.venv/bin/python -m svlab.splits            # écrit splits/slr106_susu_v1.json (vérifie l'absence de fuite)
.venv/bin/python -m svlab.lexicon           # tableau de validation + clips à écouter dans data/lexicon_review/
.venv/bin/python -m svlab.evaluate tune     # réglages sur DEV uniquement -> results/dtw_dev.json
.venv/bin/python -m svlab.evaluate final    # UNE évaluation sur TEST -> results/dtw_test.json
.venv/bin/uvicorn svlab.api:app --host 127.0.0.1 --port 8000   # API locale (doc : /api/docs)
```

## Méthode (baseline, aucun entraînement)

- **Découpage** (`splits.py`) : par `speaker_id`, toutes langues confondues (48 des 49 locuteurs sont multilingues),
  stratifié par langue maternelle, graine `20261215`, 30 % test / 20 % dev / 50 % train **en locuteurs**.
  Résultat : test 13 locuteurs, dev 8, train 22 ; 6 locuteurs sans susu exclus.
  Les fichiers d'un même groupe de prononciation (même locuteur, même classe, captés par plusieurs appareils)
  restent dans le même split : c'est vérifié par assertion.
- **Caractéristiques** : MFCC 13 + Δ + ΔΔ (25 ms / 10 ms, 26 filtres mel), normalisation par énoncé,
  découpage du silence à −30 dB du maximum (obligatoire pour l'usage en direct).
- **Reconnaissance** : DTW contre les 1 100 énoncés susu des locuteurs **train** ; score d'une classe =
  moyenne des 3 plus petites distances.
- **Rejet** : seuil réglé sur dev pour rejeter 10 % des commandes connues.
- Le split test n'a été utilisé **qu'une fois**, avec la configuration figée sur dev.

## Résultats mesurés (split test : 13 locuteurs jamais vus, 632 fichiers, 244 prononciations)

Source : `results/dtw_test.json`.

| Métrique | Par fichier | Par prononciation |
|---|---|---|
| Top-1 | 87,2 % | 87,3 % |
| Top-3 | 96,2 % | 96,7 % |
| Commandes connues rejetées à tort | 9,5 % | 10,2 % |
| Exactitude quand la commande est acceptée | 90,9 % | 90,9 % |
| Hors-vocabulaire accepté à tort (2 143 énoncés en d'autres langues ou prénoms) | 46,7 % | — |

## Limites

- **Vocabulaire fermé** de 20 expressions (assistant téléphonique : chiffres, oui/non, contacts, maman/papa).
- **Rejet faible** : près d'un énoncé hors-vocabulaire sur deux est accepté, en particulier en maninka, langue proche.
  Le hors-vocabulaire est approché par d'autres langues, pas par d'autres mots soussou.
- **Peu de locuteurs natifs** : 7 sur 43 dans le corpus, 2 dans le test. Le top-1 mesuré sur ces 2 natifs est de 78,7 %
  sur 108 fichiers, un chiffre seulement indicatif.
- Confusion principale : *firin* (deux) → *keren* (un).
- Les textes soussou viennent des auteurs du corpus et sont **en cours de vérification** (`lexicon/slr106_susu_lexicon.csv`).

## Licences

- `splits/`, `lexicon/` et `results/` dérivent des métadonnées de SLR106 : ils sont diffusés sous **CC BY-SA 4.0**,
  avec attribution au corpus.
- Code : celui du dépôt.
