# WALI

> « Chaque voix fait grandir une langue. »

**WALI** est une application ludique d'apprentissage et de découverte du **soussou** (susu), une langue de
Guinée. Le joueur relève des défis de prononciation, gagne de l'XP, fait évoluer **Kémo**, son compagnon calao,
complète une collection de mots et peut participer à la communauté en écoutant les prononciations d'autres joueurs.

Projet préparé pour le hackathon Orange Digital Center (15–17 décembre 2026). Le dépôt s'appelle encore
`SoussouVoice`, son nom de travail initial ; l'application s'appelle WALI.

Les enregistrements vocaux sont des données personnelles : la voix n'est jamais enregistrée ni utilisée sans des
autorisations explicites et séparées (voir [Données vocales et consentements](#données-vocales-et-consentements)).

## État actuel

Le projet est en cours de développement. Ce README décrit uniquement ce qui existe dans le dépôt.

**Disponible dans l'interface (`web/`)**

- Création de compte, connexion, déconnexion et reprise de session (Supabase Auth, e-mail et mot de passe).
- Coquille de l'application WALI : barre latérale en desktop, barre d'onglets en mobile.
- Routes protégées : `/accueil`, `/defi`, `/collection`, `/profil` exigent une session.
- L'écran **Accueil** est une coquille vide. **Jouer**, **Collection** et **Profil** affichent « Bientôt
  disponible ». La page `/compte` (provisoire) permet de se déconnecter.

**Prêt côté serveur, pas encore relié aux écrans**

Le schéma Supabase et ses fonctions (RPC) couvrent déjà : langues cibles, progression et XP par langue, stades de
Kémo, défis, quiz, contribution vocale, avis communautaires, décisions linguistiques officielles, retrait et
suppression des enregistrements. Les services TypeScript qui les appellent sont dans `web/src/services/`.
Ces fonctionnalités sont testées en SQL, mais **aucun écran ne les utilise encore**.

**Contenu linguistique** : une langue disponible (soussou), une en préparation (pular, non jouable).
Les défis portent sur **16 mots soussou validés** (issus du lexique `ml/lexicon/slr106_susu_lexicon.csv`).
Aucune illustration de mot n'existe encore.

## Organisation du dépôt

```
web/              Application WALI : React 19, TypeScript strict, Vite, Tailwind CSS 4
  src/stitch/       Composants visuels (design Stitch) : boutons, cartes, Kémo, navigation, logo WALI
  src/features/     Écrans : authentification (auth/), accueil et pages provisoires (home/)
  src/services/     Accès à Supabase : auth, consentements, progression, défis, contributions, avis
  src/auth/         Session Supabase partagée par les écrans
  src/hooks/        Hooks réutilisables (capture micro)
  src/lib/          Configuration, client Supabase typé, types générés depuis le schéma
supabase/         Configuration locale, migrations SQL, tests pgTAP
  migrations/       Schéma, RLS, Storage, RPC (une migration par évolution)
  tests/database/   Tests pgTAP (sécurité, collecte gamifiée)
  janitor/          Processus local de suppression des fichiers audio retirés
ml/               Laboratoire ML expérimental, indépendant de WALI (voir ml/README.md)
frontend-stitch/  Maquettes Stitch de référence (HTML desktop et mobile, illustrations)
```

## Prérequis

- **Node.js** `^20.19` ou `≥ 22.12` (exigé par Vite 8), avec npm.
- **Docker**, pour Supabase en local.
- La CLI Supabase est utilisée via `npx supabase@3.6.0` : aucune installation globale n'est nécessaire.
  La version est épinglée car c'est celle avec laquelle le projet a été testé ; `npx` la télécharge au premier
  usage. Le premier démarrage télécharge aussi les images Docker de Supabase (accès réseau nécessaire).

Python n'est nécessaire que pour le processus de suppression audio et ses tests (Python ≥ 3.9, bibliothèque
standard uniquement ; testé en Python 3.12), et pour le laboratoire ML (voir `ml/README.md`).

## Lancement local

Toutes les commandes `npx supabase@3.6.0` se lancent depuis la **racine du dépôt**.

### 1. Supabase local

```bash
npx supabase@3.6.0 start
```

Au premier démarrage, la base est créée et les migrations de `supabase/migrations/` sont appliquées : elles
contiennent le schéma **et** les données initiales (langues, stades de Kémo, 16 mots, défis, textes de consentement).

> ⚠️ **À confirmer sur une installation vierge.** `supabase/config.jsonc` active un seed (`./seed.sql`), mais ce
> fichier n'existe pas : le comportement de la CLI dans ce cas (simple avertissement ou erreur) n'a pas encore été
> vérifié. Les données initiales n'en dépendent pas, elles sont dans les migrations.

Pour démarrer moins de conteneurs (sans Studio, ni Realtime, ni serveur de mails de test) :

```bash
npx supabase@3.6.0 start -x studio,realtime,mailpit,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta
```

Vérifier l'état et récupérer l'URL et la clé publique :

```bash
npx supabase@3.6.0 status
```

En local, l'inscription est ouverte et la confirmation par e-mail est désactivée
(`supabase/config.jsonc` : `enable_confirmations: false`) : un compte créé est immédiatement actif.

### 2. Configuration du frontend

Créer `web/.env.local` (ignoré par Git) avec les deux variables attendues par `web/src/lib/env.ts` :

| Variable | Valeur |
|---|---|
| `VITE_SUPABASE_URL` | `API_URL` affichée par `npx supabase@3.6.0 status` (en local : `http://127.0.0.1:54321`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | clé **publishable** affichée par `npx supabase@3.6.0 status` (`sb_publishable_…`) |

Ces variables sont incluses dans le code envoyé au navigateur : elles sont **publiques**. N'y placez jamais la clé
`secret` ni la clé `service_role` : le frontend détecte une clé privilégiée et refuse de l'utiliser. Sans ces
variables, ou avec une clé refusée, les écrans affichent « Configuration Supabase manquante » au lieu de planter.

### 3. Frontend

```bash
cd web
npm install
npm run dev
```

Ouvrir http://localhost:5173 : sans session, l'application mène à la page de connexion. Après connexion, elle mène
à `/accueil`.

## Migrations

| Fichier | Contenu |
|---|---|
| `20261214210227_init_schema.sql` | Profils et rôles, consentements versionnés, bucket audio privé, premier circuit d'enregistrement (fermé aux clients par `20261215120100_gamified_collection.sql`, tables conservées) |
| `20261215120000_consent_scopes.sql` | Ajout des finalités `community_review` et `linguistic_review` |
| `20261215120100_gamified_collection.sql` | Langues, progression, Kémo, défis, quiz, contributions, avis, décisions, retrait, données linguistiques initiales |

Appliquer sur la base locale les migrations ajoutées depuis le dernier démarrage, sans effacer les données :

```bash
npx supabase@3.6.0 migration list    # appliquées / en attente
npx supabase@3.6.0 migration up      # applique celles en attente (base locale)
```

Toute évolution du schéma passe par une **nouvelle** migration (`npx supabase@3.6.0 migration new <nom>`), jamais par une
modification d'une migration existante ni par le dashboard.

> ⚠️ `npx supabase@3.6.0 db reset` **efface la base locale** (comptes et données compris) avant de la recréer.
> À n'utiliser qu'en connaissance de cause.

Après une modification du schéma, régénérer les types TypeScript de `web/src/lib/database.types.ts` à partir de la
base locale migrée (schéma `public` uniquement) :

```bash
npx supabase@3.6.0 gen types typescript --schema public > /tmp/database.types.ts
```

puis remplacer le contenu de `web/src/lib/database.types.ts` par ce résultat, **en conservant son commentaire
d'en-tête** (fichier généré, limites connues du générateur).

## Tests et vérifications

```bash
# Base de données (depuis la racine, Supabase local démarré) : tests pgTAP, exécutés puis annulés (rollback)
npx supabase@3.6.0 test db

# Processus de suppression audio : tests unitaires contre un faux serveur local
python3 supabase/janitor/test_audio_janitor.py -v

# Frontend (depuis web/)
npx tsc -b       # contrôle TypeScript
npm run lint     # oxlint
npm run build    # contrôle TypeScript puis build de production dans web/dist/
```

## Données vocales et consentements

Les règles sont appliquées **dans la base** (RLS, droits SQL, fonctions `security definer`), pas seulement dans
l'interface.

- **Écritures** :
  - les données métier (consentements, progression, contributions, avis, décisions, retraits) ne s'écrivent que
    par des RPC : les clients n'ont aucun droit `INSERT`, `UPDATE` ou `DELETE` direct sur ces tables ;
  - le fichier audio est déposé **directement dans Storage**, sous des politiques strictes : emplacement délivré
    par le serveur, valable une fois et peu de temps, réservé à un adulte ayant accordé la collecte ; aucun
    écrasement ni suppression par le client ;
  - exception héritée de l'ancien pipeline ML : les tables `asr_runs` et `asr_results` restent ouvertes en
    insertion directe, mais la RLS la réserve au rôle `researcher`.
- **Six autorisations indépendantes**, versionnées, enregistrées dans un journal append-only :
  collecte (`collection`), écoute communautaire (`community_review`), validation linguistique
  (`linguistic_review`), évaluation par IA (`ai_evaluation`), entraînement (`training`), publication
  (`publication`). Aucune n'implique une autre. Seul le dernier choix compte, et uniquement s'il porte sur la
  version actuelle du texte.
  - `ai_evaluation` et `publication` sont enregistrées en base mais **ne pilotent encore aucun usage** dans le
    circuit actuel.
  - **Aucun écran ne recueille encore ces six autorisations** : elles ne sont aujourd'hui accessibles que par les
    RPC et les services (`web/src/services/consents.ts`).
- **Voix réservée aux adultes** (attestation déclarative) : enregistrer sa voix, mais aussi **écouter et évaluer**
  les contributions d'autres joueurs. Un mineur peut jouer au quiz, sans voix.
- **Pseudonymat** : l'audio est stocké sous une clé aléatoire, et chaque contribution a des identifiants
  indépendants. Un évaluateur n'a accès ni à l'identité de l'auteur, ni à un identifiant permettant de relier deux
  enregistrements. En revanche, **il entend la voix**, qui peut suffire à reconnaître une personne ou à rapprocher
  plusieurs enregistrements. Pas d'auto-évaluation.
- **Validation communautaire** : trois avis décisifs au plus (« Correct » ou « Incorrect » ;
  « Je ne sais pas » n'est pas décisif), cinq attributions au plus. Le verdict communautaire reste provisoire :
  **seul un linguiste habilité** (rôle `validator`) rend une décision officielle.
- **Retrait** d'un enregistrement, définitif :
  - l'audio devient **immédiatement inaccessible** à tous, auteur compris, et sa suppression est mise en file ;
  - l'**effacement physique** du fichier n'a lieu qu'au passage du processus `supabase/janitor/audio_janitor.py`,
    lancé **manuellement**, en local, avec la clé `service_role` passée par variable d'environnement (voir
    l'en-tête du script). Aucun planificateur n'est installé ;
  - restent conservés : l'XP gagnée, les avis et décisions déjà rendus, et une trace minimale (mot demandé, dates) ;
  - une copie déjà téléchargée par un évaluateur ou un linguiste **ne peut pas être révoquée**.
- **XP** (par langue) :
  - contribution vocale : +10 par soumission enregistrée (y compris si elle est rejetée ensuite), **conservés
    après un retrait** ;
  - avis communautaire : +5 pour un avis décisif, +2 pour « Je ne sais pas » ;
  - quiz : +5 **uniquement pour une bonne réponse**, une fois par défi et par jour (UTC) ;
  - limites : 60 contributions (tentatives de dépôt) et 100 avis par période glissante de 24 heures.
- **Stades de Kémo** : Bébé (0 XP), Jeune compagnon (50 XP), Compagnon évolué (150 XP).

> ⚠️ Les textes de consentement en base sont des **brouillons non validés juridiquement**. Aucune collecte réelle
> ne doit avoir lieu avant leur relecture par une personne compétente.

**Rôles** : `contributor` (par défaut), `validator` (linguiste), `researcher`. Un rôle ne s'attribue que par un
administrateur, en SQL, sur la base concernée :

```sql
update public.profiles set role = 'validator' where id = '<user-uuid>';
```

## Laboratoire ML expérimental (`ml/`)

`ml/` contient un travail de recherche **séparé de WALI** : reconnaissance d'un vocabulaire fermé de commandes
soussou sur le corpus public SLR106 (MFCC + DTW, puis classifieur de rejet), avec ses résultats mesurés, son
lexique validé et une API locale expérimentale.

- WALI **n'utilise pas** ce laboratoire : aucun écran, aucun appel réseau, aucun démarrage automatique.
  Aucune évaluation automatique de la prononciation n'est proposée dans WALI.
- Installation, données, méthode, résultats et limites : voir [`ml/README.md`](ml/README.md).
- Le corpus et les modèles (`ml/data/`) sont hors Git.

## Déploiement (Supabase Cloud + Vercel)

Le micro du navigateur n'est accessible qu'en **HTTPS** (ou sur `localhost`). Pour que des joueurs utilisent
l'application depuis leur téléphone, il faut mettre en ligne **deux** éléments :

- la base, l'authentification et le stockage audio : un projet **Supabase Cloud** ;
- le site React (`web/`) : **Vercel** (HTTPS automatique).

Le site seul ne suffit pas : il appellerait `127.0.0.1:54321`, c'est-à-dire l'appareil du joueur lui-même.

### 1. Supabase Cloud

1. Créer un projet sur https://supabase.com (région proche des joueurs) et noter son **mot de passe de base**.
2. Depuis la racine du dépôt, lier le projet puis appliquer les 6 migrations de `supabase/migrations/` :

   ```bash
   npx supabase@3.6.0 login
   npx supabase@3.6.0 link --project-ref <project-ref>   # visible dans l'URL du tableau de bord
   npx supabase@3.6.0 db push --remote --dry-run         # simulation : liste les migrations, ne modifie rien
   npx supabase@3.6.0 db push --remote                   # crée tables, RLS, bucket audio, langues, images, défis
   ```

   ⚠️ Avec la CLI 3.6.0, `db push` **sans `--remote` vise la base LOCALE**, même quand un projet est lié.

   Aucun seed n'est nécessaire : les données initiales (langues, concepts illustrés, défis, textes de
   consentement) sont dans les migrations.
3. Dans **Authentication → Sign In / Providers → Email** : désactiver **Confirm email**. Sinon chaque joueur doit
   valider un lien reçu par e-mail avant de jouer (le fichier `supabase/config.jsonc` ne s'applique qu'en local).
4. Dans **Authentication → URL Configuration** : renseigner l'adresse du site Vercel dans **Site URL** (et dans
   **Redirect URLs**).
5. Comptes linguistes : après leur inscription dans l'application, attribuer le rôle dans **SQL Editor** :

   ```sql
   update public.profiles set role = 'validator'
   where id = (select id from auth.users where email = '<e-mail du linguiste>');
   ```

6. Relever dans **Project Settings → API Keys** l'**URL du projet** et la clé **publishable** (`sb_publishable_…`).
   Ne jamais utiliser la clé `secret` / `service_role` dans le site.

### 2. Vercel

1. Le code doit être sur un dépôt Git (GitHub, GitLab ou Bitbucket) : Vercel déploie depuis le dépôt.
2. Sur https://vercel.com : **Add New → Project**, importer le dépôt, puis :
   - **Root Directory** : `web`
   - **Framework Preset** : Vite (commande `npm run build`, dossier `dist`, détectés automatiquement)
   - **Node.js** : 22.x (Vite 8 exige Node `^20.19` ou `≥ 22.12`)
3. **Environment Variables** :

   | Nom | Valeur |
   |---|---|
   | `VITE_SUPABASE_URL` | URL du projet Supabase Cloud (`https://<project-ref>.supabase.co`) |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | clé publishable (`sb_publishable_…`) |

   Ces valeurs sont incluses dans le code envoyé au navigateur : elles sont publiques par conception. Après toute
   modification d'une variable, il faut **redéployer** (elles sont lues au moment du build).
4. **Deploy**. `web/vercel.json` renvoie toutes les adresses de l'application (`/accueil`, `/defi`…) vers
   `index.html` : recharger une page ne donne pas d'erreur 404.
5. Reporter l'adresse obtenue (`https://….vercel.app`) dans Supabase (étape 1.4).

### 3. Vérifications après mise en ligne

Sur un téléphone, en HTTPS : la page de Bienvenue, l'inscription, le choix de la langue, l'autorisation du micro,
un défi complet (enregistrement, réécoute, envoi), puis l'évaluation par un second compte adulte et la décision
dans l'Espace linguiste.

### Limites connues en ligne

- Le processus `supabase/janitor/audio_janitor.py` (effacement physique des fichiers audio retirés) refuse toute
  autre adresse que l'instance locale : en ligne, un enregistrement retiré devient immédiatement inaccessible,
  mais son fichier n'est pas effacé physiquement tant qu'un processus équivalent n'est pas mis en place.
- Les textes de consentement en base sont des **brouillons non validés juridiquement** (voir plus haut) : à faire
  relire avant toute collecte auprès de vrais utilisateurs.
