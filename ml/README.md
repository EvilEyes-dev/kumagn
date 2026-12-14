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

Les bibliothèques de calcul sont **figées** (`numpy`, `scipy`, `scikit-learn`, `joblib`, `soundfile`), car ce sont
celles qui ont produit les résultats et le modèle exporté. Vérifié le 14/12/2026 : un venv neuf installé depuis
`requirements.txt` reconstruit avec `classifier export` un modèle strictement identique.
scikit-learn reste en 1.10.x : `SVC(probability=True)`, utilisé par un candidat rejeté, disparaît en 1.11.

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

## Expérience 2 : classifieur entraîné pour le rejet (`classifier.py`)

```bash
.venv/bin/python -m svlab.classifier tune     # entraînement sur TRAIN, choix sur DEV -> results/clf_dev.json
.venv/bin/python -m svlab.classifier final    # UNE évaluation sur TEST + comparaison DTW -> results/clf_test.json
.venv/bin/python -m svlab.classifier export   # ré-entraîne la config gelée sur TRAIN -> data/models/ (hors Git)
```

- **Objectif** : mieux rejeter le hors-vocabulaire. C'est un **modèle entraîné**.
- **Données d'entraînement (TRAIN uniquement)** : les 20 commandes, plus une classe « inconnu » formée des 4 142 énoncés
  non soussou des locuteurs train.
- **Candidats** (budget de 2 h) :
  - A. MFCC ramenées à une longueur fixe, avec régression logistique ou SVM : top-1 sur dev de 49 à 66 %, **rejeté** ;
  - B. les 20 scores DTW par classe, avec régression logistique. Pour les exemples d'entraînement, les références du
    même locuteur sont exclues.
- **Critère d'adoption, fixé avant exécution** (sur DEV, au même taux de rejet des connus, 10 %) : au moins 10 points
  de gain sur le hors-vocabulaire, et au plus 3 points de perte en top-1.
  B (C = 1) a été adopté : top-1 dev 88,5 % contre 91,3 % pour DTW, hors-vocabulaire accepté 26,4 % contre 37,4 %.

### Comparaison sur le même TEST (évaluation unique)

| | MFCC + DTW | DTW + régression logistique (entraînée) |
|---|---|---|
| Top-1 (632 fichiers) | 87,2 % | 86,4 % |
| Commandes connues rejetées | 9,5 % | 11,4 % |
| Exactitude si acceptée | 90,9 % | 92,9 % |
| **Hors-vocabulaire accepté à tort** (2 143) | **46,7 %** | **27,3 %** |
| Natifs (2 locuteurs, 108 fichiers) : top-1 / rejet | 78,7 % / 11,1 % | 83,3 % / 19,4 % |
| Maninka (7 loc., 302) : top-1 / rejet | 87,4 % / 9,3 % | 84,4 % / 11,6 % |
| Pular (4 loc., 222) : top-1 / rejet | 91,0 % / 9,0 % | 90,5 % / 7,2 % |

Le hors-vocabulaire accepté à tort par le classifieur se répartit ainsi : maninka 39,9 % (n = 416),
français 35,1 % (n = 336), pular 25,3 % (n = 316), prénoms 20,6 % (n = 1 075).
Une partie des acceptations du maninka sont des mots apparentés de même sens (*kelen* / *keren* pour « un »).

L'API utilise le classifieur s'il a été exporté. `SV_MODEL=dtw` force la baseline.

## Limites

- **Vocabulaire fermé** de 20 expressions (assistant téléphonique : chiffres, oui/non, contacts, maman/papa).
- **Rejet imparfait** : 46,7 % du hors-vocabulaire accepté avec DTW, 27,3 % avec le classifieur ; le maninka, langue proche, est le plus difficile.
  Le hors-vocabulaire est approché par d'autres langues, pas par d'autres mots soussou.
- **Peu de locuteurs natifs** : 7 sur 43 dans le corpus, 2 dans le test. Le top-1 mesuré sur ces 2 natifs est de 78,7 %
  sur 108 fichiers, un chiffre seulement indicatif.
- Confusion principale : *firin* (deux) → *keren* (un).
- **Lexique** (`lexicon/slr106_susu_lexicon.csv`) : deux validations distinctes.
  `statut_linguistique` (texte et sens) : 21/21 `valide`, vérifiées le 14/12/2026 par le porteur du projet, locuteur
  du soussou. `statut_audio` (écoute des clips A et B) : 20 `non_verifie`, 1 `sans_audio` ; aucun enregistrement
  n'a encore été écouté et validé individuellement. Décisions consignées :
  - correction du corpus : *sese* (classe 301, label `301_zero`) signifie **« rien »**, pas « zéro ».
    Seule la traduction change ; le mot prononcé et les résultats mesurés sont inchangés ;
  - ajout de *fouyan* = **« zéro »** (classe **311**, `source = soussouvoice`). Il n'a **aucun enregistrement** :
    il est consultable dans le sens Français → Soussou, mais **n'est pas reconnu au micro** tant qu'il n'a pas été
    enregistré, intégré à l'entraînement et évalué.
- Les fichiers `results/*.json` conservent la traduction du corpus au moment de l'évaluation (301 = « zero ») ;
  l'API affiche les traductions du lexique vérifié.

## Licences

- `splits/`, `lexicon/` et `results/` dérivent des métadonnées de SLR106 : ils sont diffusés sous **CC BY-SA 4.0**,
  avec attribution au corpus.
- Code : celui du dépôt.
