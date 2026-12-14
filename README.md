# SoussouVoice

Plateforme de collecte, validation et expérimentation de données vocales en **soussou (susu)**, une langue de Guinée.
MVP réalisé pour le hackathon Orange Digital Center (15–17 décembre 2026).

Parcours MVP : **enregistrement → transcription humaine → validation → expérimentation IA → comparaison des résultats.**

## Structure

```
web/        Frontend React + TypeScript strict + Vite + Tailwind CSS
supabase/   Migrations SQL (schéma, RLS, Storage) et tests de sécurité pgTAP
ml/         Reconnaissance de commandes soussou (SLR106) + API locale — voir ml/README.md
```

## Démo hackathon : assistant vocal soussou ↔ français (local, sans Internet)

### Ce que fait la démo, et ses limites

- **Soussou → français** : on prononce une expression au micro, et l'application affiche son équivalent français.
- **Français → soussou** : on choisit une expression française, et l'application affiche sa forme soussou et fait
  entendre un véritable enregistrement du corpus SLR106. Aucune voix n'est synthétisée.
- **Vocabulaire fermé** : 20 expressions d'un assistant téléphonique (chiffres, oui, non, contacts, maman, papa…).
  **Seules ces 20 expressions enregistrées sont reconnues au micro.** Toute autre parole doit être rejetée, et ce
  rejet reste imparfait (voir la page Résultats).
- **Ce n'est pas un traducteur libre** : aucune phrase ni conversation n'est traduite, dans aucun sens.
- Résultats mesurés, méthode et licences : pages « Résultats » et « Données et limites », et `ml/README.md`.

### Prérequis

- Python 3.12 et `ffmpeg` dans le PATH ; Node.js ≥ 20.
- Le corpus SLR106 extrait dans `ml/data/slr106/` (hors Git) : voir `ml/README.md`, section Données.
- La démo **n'utilise pas Supabase** et ne nécessite **aucun** fichier `.env`.

### Installation (une seule fois)

```bash
cd ml
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m svlab.classifier export   # optionnel : modèle entraîné (sinon la démo utilise DTW seul)
cd ../web
npm install
```

### Lancement (deux terminaux)

```bash
# Terminal 1 : backend (API de reconnaissance), depuis ml/
cd ml
.venv/bin/uvicorn svlab.api:app --host 127.0.0.1 --port 8000
# pour forcer la baseline sans entraînement : SV_MODEL=dtw .venv/bin/uvicorn svlab.api:app --host 127.0.0.1 --port 8000

# Terminal 2 : frontend, depuis web/
cd web
npm run dev
```

| Adresse | Rôle |
|---|---|
| http://localhost:5173 | Application de démonstration |
| http://127.0.0.1:8000/api/health | État du backend et système actif |
| http://127.0.0.1:8000/api/docs | Documentation de l'API |

Le frontend transmet les appels `/api` au backend (proxy Vite). Le micro du navigateur fonctionne sur `localhost`.
Si le micro pose problème pendant la démo, utilisez la page « Démonstration » : elle reconnaît des clips de
locuteurs jamais utilisés comme références.

## Mode 2 (collecte, Supabase) : démarrage local

Prérequis : Node.js ≥ 20, Docker.

```bash
# 1. Base de données locale (Postgres + Auth + Storage + API)
npx supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,realtime,mailpit,postgres-meta
npx supabase test db          # tests de sécurité (doivent tous passer)

# 2. Frontend
cd web
npm install
# créer web/.env.local (voir ci-dessous)
npm run dev
```

`web/.env.local` (ignoré par Git) :

```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY affichée par `npx supabase status`>
```

En production : URL et clé **publishable** du projet Supabase Cloud
(Dashboard → Project Settings → API Keys).

## Déploiement du schéma sur Supabase Cloud

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push          # applique supabase/migrations/
```

Ne jamais modifier le schéma depuis le dashboard : toute évolution passe par une nouvelle migration
(`npx supabase migration new <nom>`).

## Modèle de sécurité et de confidentialité

| Règle | Où elle est appliquée |
|---|---|
| Aucun accès anonyme | Droits SQL (`revoke` sur `anon`) |
| Audio privé, chemin `{user_id}/{recording_id}.{ext}`, pas d'écrasement | Bucket `recordings` privé + politiques `storage.objects` |
| Collecte impossible sans consentement « collection » valide | Politique d'upload + RPC `create_recording` |
| `prompt_text` ≠ `human_transcript` ≠ `asr_hypothesis` ; transcription jamais préremplie | Schéma `recordings` / `asr_results` |
| Pas d'auto-validation (ni l'auteur de l'audio, ni celui de la transcription) | RPC `validate_recording` |
| Pas d'`UPDATE` direct par les clients | Droits SQL : écritures via RPC uniquement |
| Usage IA limité aux enregistrements validés, non retirés, avec consentement « ai_evaluation » | RLS rôle `researcher` + vue `ml_eligible_recordings` + politique Storage |

### Consentements

Quatre consentements **distincts**, versionnés, enregistrés dans un journal append-only (`consent_events`) :
`collection`, `ai_evaluation`, `training`, `publication`.
Seul le **dernier** événement compte, et uniquement s'il porte sur la version **courante** du texte :
publier une nouvelle version d'un texte impose de redemander le consentement.
`training` et `publication` sont collectés mais **aucun usage n'est implémenté** dans le MVP.

> ⚠️ Les textes de consentement v1 (dans la migration initiale) sont des **brouillons** à faire relire avant toute collecte réelle.

### Retrait

- **Retrait d'un enregistrement** (`withdraw_recording`) : statut `withdrawn`, transcription, validations et
  résultats ASR supprimés, audio illisible pour validateurs et researchers. Le client supprime ensuite le
  fichier via l'API Storage (Supabase interdit la suppression directe en SQL). Le blocage en base est
  effectif même si cette suppression échoue.
- **Retrait d'un consentement** (`record_consent(..., false)`) : effet immédiat ; par exemple, retirer
  `ai_evaluation` rend tous les enregistrements de la personne invisibles pour le pipeline IA.
- Le pipeline ML devra **purger son cache local** des fichiers qui ne sont plus éligibles à chaque exécution.

### Rôles

`contributor` (par défaut), `validator`, `researcher`. Un rôle ne s'attribue que par un administrateur, dans le SQL editor :

```sql
update public.profiles set role = 'validator' where id = '<user-uuid>';
```

### Clés

- **Frontend** : uniquement l'URL et la clé `publishable`/`anon`, publiques par conception.
  `web/src/lib/env.ts` refuse de démarrer si une clé secrète y est placée.
- **Pipeline ML** : se connecte avec un **compte utilisateur de rôle `researcher`** (e-mail + mot de passe),
  donc soumis à la RLS. **La clé `service_role` / `secret` n'est utilisée nulle part dans ce projet.**
  Si un jour elle devient indispensable (tâche d'administration ponctuelle) : uniquement en local, dans un
  fichier `.env` ignoré par Git, dans un script dédié et documenté, jamais dans `web/`.

## Modèles de reconnaissance vocale

Aucune capacité de reconnaissance du soussou n'est supposée. Chaque modèle sera évalué après vérification de
sa documentation officielle, et les résultats (WER/CER) seront présentés comme des mesures de référence (*baselines*).
