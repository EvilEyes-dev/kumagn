# KUMAGN

> « La voix de nos cultures. »

**KUMAGN** est un jeu vocal qui fait vivre les langues de Guinée. Une **image** s'affiche avec son sens en
français ; le joueur la **nomme à voix haute** dans sa langue (soussou ou pular). D'autres joueurs adultes de la
même langue écoutent anonymement cette réponse et donnent leur avis, puis un **linguiste** rend la décision
officielle. Chaque réponse fait gagner de l'XP et grandir **Kémo**, le compagnon calao du joueur.

Aucun mot écrit n'est imposé : c'est le joueur qui apporte le mot, avec sa prononciation. Les enregistrements
validés constituent peu à peu une ressource vocale pour des langues peu outillées.

Projet préparé pour le hackathon Orange Digital Center (15–17 décembre 2026). Noms antérieurs : **SoussouVoice**
(nom de travail, encore présent dans le premier texte de consentement) puis **WALI** (présent dans les
commentaires de migrations déjà appliquées, qui ne sont jamais modifiées).

- Application en ligne : https://kumagn.vercel.app

Les enregistrements vocaux sont des données personnelles : la voix n'est jamais enregistrée ni utilisée sans des
autorisations explicites et séparées (voir [Données vocales et consentements](#données-vocales-et-consentements)).

## Le jeu

1. **Bienvenue** (`/`) : présentation, inscription ou connexion (e-mail et mot de passe). À l'inscription, le
   joueur choisit un **pseudonyme** (3 à 20 caractères, unique) : c'est lui qui s'affiche dans l'application à la
   place de l'e-mail (« Bonjour, Kumba ! », profil). Il reste privé : ni les autres joueurs ni les linguistes ne
   le voient. **Mot de passe oublié** : lien sur la page de connexion, e-mail avec un lien vers
   `/nouveau-mot-de-passe` (message identique que le compte existe ou non).
2. **Avant de commencer**, juste après l'inscription et tant que ce n'est pas accepté : un écran unique, à la place
   de tous les écrans du jeu. Le joueur certifie avoir 18 ans ou plus et accepte, par une action explicite
   (« J'accepte et je commence », rien n'est pré-coché), que sa voix soit enregistrée puis écoutée par d'autres
   joueurs adultes et par des linguistes. La vérification est la raison d'être de KUMAGN : sans cet accord, on ne
   joue pas (seule la déconnexion reste possible).
3. **Choix de la langue** : soussou, pular et malinké sont jouables ; le kissi et le guerzé sont affichés « en
   préparation ».
4. **Défi par image** (`/defi`) : une image et son sens en français (« L'eau », « Le soleil »…) ; le joueur
   s'enregistre, se réécoute, recommence s'il le souhaite, puis envoie. Un pré-contrôle technique écarte les
   prises vides ou trop courtes. La session porte sur la catégorie en cours du parcours (ou celle choisie dans la
   Collection), images jamais enregistrées d'abord. Un joueur qui ne connaît pas le mot peut **passer** l'image
   (avant ou après une prise) : rien n'est enregistré et elle lui sera reproposée.
5. **Récompenses** : +10 XP par réponse envoyée, écran « Bien joué ! » ou « Kémo a grandi ! » au passage d'un
   stade, récapitulatif de fin de session (« Catégorie terminée ! Nouvelle catégorie débloquée »).
6. **Gardien des voix** (`/valider`, onglet « Gardien » du menu) : écouter la réponse anonyme d'un autre joueur
   de la même langue et répondre « Correct », « Incorrect » ou « Je ne sais pas » (+5 XP pour un avis décisif,
   +2 XP sinon). Mise en avant sur l'accueil, proposée à la fin de chaque session de défi et comptée dans les
   objectifs du jour ; volontairement non bloquante : quand peu de joueurs partagent une langue, il n'y a parfois
   aucune voix à écouter.
7. **Collection : un parcours par catégories** (`/collection`) : Salutations et maison, Fruits, Légumes,
   Tubercules et céréales, Vêtements, Nature et animaux, Arbres. Seule la première est ouverte au départ ; une
   catégorie s'ouvre quand **5 images sur 6 de la précédente ont été envoyées** (sans attendre leur validation),
   pour qu'un mot inconnu ne bloque jamais le joueur ; chaque catégorie compte 6 images.
   Une catégorie verrouillée ne s'ouvre pas ; une catégorie sans image (« Bientôt ») ne bloque pas la suite. Une
   catégorie ouverte (`/collection/<catégorie>`) montre ses images, l'état de chaque réponse (en attente d'avis,
   validée par un linguiste, non retenue, non partagée…) et un bouton « Jouer cette catégorie ». **Kémo** (`/compagnon`) : ses stades d'évolution.
8. **Profil** (`/profil`) : langue, autorisations (retirer l'une des trois met le jeu en pause jusqu'à un nouvel
   accord), liste de ses enregistrements avec retrait définitif, déconnexion.
9. **Espace linguiste** (`/linguiste`) : réservé au rôle `validator`. Le linguiste ne joue pas : son interface se
   limite à cet espace et à son profil. Il écoute les réponses classées par résultat communautaire (désaccords,
   indécis, jugées incorrectes, sans avis, jugées correctes), décide une par une ou par lot et
   consulte l'historique de ses décisions. Aucune identité d'auteur ni d'évaluateur n'est affichée.

**Accueil et engagement** : Kémo parle (un message selon la situation : série à prolonger, images restantes,
stade tout proche…) et saute quand on le touche ; la carte « Ton parcours » montre la catégorie en cours, ses
images (envoyées en couleur), ce qu'il reste avant de débloquer la suivante, et la collection entière ; trois
**objectifs du jour** (nommer 3 images, vérifier 2 voix, gagner 50 XP) et la **série de jours** sont calculés
côté navigateur à partir de l'historique d'XP du joueur, sans XP supplémentaire. Micro-animations (apparition des
cartes, remplissage des barres, Kémo) désactivées si le système demande moins d'animations.

## État actuel

**Contenu** :
- **42 images** (concepts illustrés), **6 par catégorie** : salutations et maison, fruits, légumes, tubercules et
  céréales, vêtements, nature et animaux, arbres ;
- les photos sont **générées par IA** (sauf « Merci », illustration d'origine) ; sources dans
  `frontend-stitch/assets/images/`, versions WebP de l'application dans `web/src/assets/concepts/` ;
- **126 défis actifs** : ces 42 images en soussou, en pular et en malinké ;
- kissi (`kqs`) et guerzé (`gkp`) : langues déclarées « en préparation », sans défi jouable ;
- les 16 anciens défis à mot écrit soussou (issus du lexique validé `ml/lexicon/slr106_susu_lexicon.csv`) sont
  **désactivés** ; ce lexique reste en base pour le quiz.

**Prévu côté serveur, sans écran** : le **quiz** destiné aux joueurs sans voix (mineurs), fondé sur les mots écrits
validés (`answer_quiz`). Un mineur ne peut aujourd'hui ni enregistrer ni écouter de voix.

**Pas encore fait** : effacement physique automatique des fichiers audio en ligne (voir
[Limites connues en ligne](#limites-connues-en-ligne)), relecture juridique des textes de consentement, transcription
écrite par les linguistes, davantage d'images.

## Organisation du dépôt

```
web/              Application KUMAGN : React 19, TypeScript strict, Vite, Tailwind CSS 4
  src/stitch/       Composants visuels (design Stitch) : boutons, cartes, Kémo, micro, images, navigation, logo
  src/features/     Écrans, un dossier par fonctionnalité : welcome, auth, home, language, challenge, consent,
                    review, collection, companion, profile, linguist, streak, contributions
  src/services/     Accès à Supabase : auth, consentements, progression, défis, contributions, avis, linguiste
  src/auth/         Session Supabase partagée et rôle du compte (affichage seulement)
  src/hooks/        Hooks réutilisables (capture micro)
  src/assets/       Kémo, illustrations des concepts, logo KUMAGN (WebP)
  src/lib/          Configuration, client Supabase typé, types générés depuis le schéma
  vercel.json       Réécriture des routes vers index.html (déploiement Vercel)
supabase/         Configuration locale, migrations SQL, tests pgTAP
  migrations/       Schéma, RLS, Storage, RPC (une migration par évolution)
  tests/database/   Tests pgTAP (sécurité, collecte, retrait du consentement communautaire, défis par image)
  janitor/          Processus local de suppression des fichiers audio retirés
ml/               Laboratoire ML expérimental, indépendant de KUMAGN (voir ml/README.md)
frontend-stitch/  Maquettes Stitch de référence (desktop et mobile), illustrations et logo d'origine
```

## Prérequis

- **Node.js** `^20.19` ou `≥ 22.12` (exigé par Vite 8), avec npm.
- **Docker**, pour Supabase en local.
- La CLI Supabase est utilisée via `npx supabase@3.6.0` : aucune installation globale n'est nécessaire.
  La version est épinglée car c'est celle avec laquelle le projet a été testé ; `npx` la télécharge au premier
  usage. Le premier démarrage télécharge aussi les images Docker de Supabase (accès réseau nécessaire).

Python n'est nécessaire que pour le processus de suppression audio et ses tests (Python ≥ 3.9, bibliothèque
standard uniquement ; testé en Python 3.12), et pour le laboratoire ML (voir `ml/README.md`).

## Démarrage rapide (une seule commande)

Prérequis : **Node.js** `^20.19` ou `≥ 22.12`, et **Docker** démarré (Docker Desktop sous Windows et macOS).

```bash
git clone https://github.com/EvilEyes-dev/kumagn.git
cd kumagn
npm start
```

`npm start` (script `scripts/start.mjs`) fait tout le reste :

1. vérifie Node.js et Docker, et explique quoi installer s'il manque quelque chose ;
2. installe les dépendances du site (`web/`) ;
3. démarre la base **locale** Supabase (CLI 3.6.0 téléchargée automatiquement) : au premier lancement, les images
   Docker sont téléchargées (quelques minutes) et toutes les migrations sont appliquées ;
4. crée `web/.env.local` avec l'adresse de l'API locale et la clé **publique** (jamais la clé secrète) ; un fichier
   existant n'est jamais écrasé ;
5. lance le site sur http://localhost:5173.

Chacun travaille sur **sa propre base locale** : la base en ligne n'est jamais touchée.

| Commande | Effet |
|---|---|
| `npm start` | base locale + site |
| `npm start -- --studio` | idem, avec l'interface d'administration de la base (http://127.0.0.1:54323) |
| `npm run stop` | arrête la base locale (les données sont conservées) |

Les e-mails envoyés en local (« mot de passe oublié ») ne partent pas : ils sont capturés par Mailpit,
http://127.0.0.1:54324. Le détail des étapes, pour un lancement manuel, est dans la section suivante.

## Lancement local

Toutes les commandes `npx supabase@3.6.0` se lancent depuis la **racine du dépôt**.

### 1. Supabase local

```bash
npx supabase@3.6.0 start
```

Au premier démarrage, la base est créée et les migrations de `supabase/migrations/` sont appliquées : elles
contiennent le schéma **et** les données initiales (langues, stades de Kémo, lexique, concepts illustrés, défis,
textes de consentement).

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

Ouvrir http://localhost:5173 : un visiteur arrive sur la page de **Bienvenue**. Après connexion, un joueur arrive
sur `/accueil`, un linguiste sur `/linguiste`. Une page protégée ouverte sans session mène à la connexion, puis
revient à cette page.

Le micro du navigateur exige `localhost` ou HTTPS : pour tester depuis un téléphone, utiliser la version en ligne
(voir [Déploiement](#déploiement-supabase-cloud--vercel)).

## Migrations

| Fichier | Contenu |
|---|---|
| `20261214210227_init_schema.sql` | Profils et rôles, consentements versionnés, bucket audio privé, premier circuit d'enregistrement (fermé aux clients par `20261215120100_gamified_collection.sql`, tables conservées) |
| `20261215120000_consent_scopes.sql` | Ajout des finalités `community_review` et `linguistic_review` |
| `20261215120100_gamified_collection.sql` | Langues, progression, Kémo, défis, quiz, contributions, avis, décisions, retrait, données linguistiques initiales |
| `20261215200000_community_result_consent_withdrawn.sql` | Nouvelle valeur `consent_withdrawn` du résultat communautaire |
| `20261215200100_community_consent_withdrawal.sql` | Retrait de `community_review` : les réponses en attente d'avis passent directement à la validation linguistique |
| `20261215220000_image_challenges.sql` | Défis par image (concepts illustrés), 6 images en soussou et en pular, pular disponible, malinké en préparation, anciens défis écrits désactivés |
| `20261216120000_more_image_concepts.sql` | 23 nouveaux concepts illustrés et leurs défis en soussou et en pular (29 au total) |
| `20261216130000_concept_categories.sql` | Catégories d'images (ordre du parcours) et rattachement de chaque image |
| `20261216150000_require_review_consent.sql` | Enregistrer exige aussi les deux accords de vérification (écoute communautaire et validation linguistique) |
| `20261216170000_companion_stage_thresholds.sql` | Kémo grandit moins vite : Jeune compagnon à 100 XP, Compagnon évolué à 300 XP |
| `20261216190000_player_pseudonym.sql` | Pseudonyme du joueur (format, unicité, reprise à l'inscription, `set_pseudonym`, `pseudonym_available`) |
| `20261216210000_complete_categories_and_languages.sql` | 13 images (6 par catégorie), malinké jouable, kissi et guerzé en préparation |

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
# Base de données (depuis la racine, Supabase local démarré) : 268 assertions pgTAP, exécutées puis annulées (rollback)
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
  - **Ce que demande KUMAGN** : juste après l'inscription, en une action explicite, l'attestation de majorité
    et trois autorisations **enregistrées séparément** : `collection`, `community_review` et `linguistic_review`.
    Elles sont nécessaires pour jouer (vérifier les voix est la raison d'être de l'application) ; chacune se
    retire dans le Profil, ce qui met le jeu en pause. Le **serveur** l'impose aussi : il refuse tout
    enregistrement sans majorité, collecte, écoute communautaire **et** validation linguistique (vérifiées à la
    réservation de l'emplacement et à l'envoi), et toute écoute sans majorité.
  - `ai_evaluation`, `training` et `publication` ne sont **jamais demandées** : KUMAGN n'utilise pas les voix des
    joueurs pour une IA. Elles n'apparaissent dans le Profil que si elles ont été accordées un jour, pour pouvoir
    les retirer.
  - Retirer `community_review` fait passer les réponses en attente d'avis directement à la validation
    linguistique.
- **Voix réservée aux adultes** (attestation déclarative) : enregistrer sa voix, mais aussi **écouter et évaluer**
  les contributions d'autres joueurs. Le quiz sans voix prévu pour les mineurs n'a pas encore d'écran.
- **Pseudonymat** : l'audio est stocké sous une clé aléatoire, et chaque contribution a des identifiants
  indépendants. Un évaluateur n'a accès ni à l'identité de l'auteur, ni à un identifiant permettant de relier deux
  enregistrements. En revanche, **il entend la voix**, qui peut suffire à reconnaître une personne ou à rapprocher
  plusieurs enregistrements. Pas d'auto-évaluation. Un linguiste ne peut décider ni sur sa propre voix, ni sur une
  réponse qu'il a déjà évaluée comme joueur.
- **Validation communautaire** : trois avis décisifs au plus (« Correct » ou « Incorrect » ;
  « Je ne sais pas » n'est pas décisif), cinq attributions au plus. Le verdict communautaire reste provisoire :
  **seul un linguiste habilité** (rôle `validator`) rend une décision officielle.
- **Retrait** d'un enregistrement, définitif :
  - l'audio devient **immédiatement inaccessible** à tous, auteur compris, et sa suppression est mise en file ;
  - l'**effacement physique** du fichier n'a lieu qu'au passage du processus `supabase/janitor/audio_janitor.py`,
    lancé **manuellement**, en local, avec la clé `service_role` passée par variable d'environnement (voir
    l'en-tête du script). Aucun planificateur n'est installé ;
  - restent conservés : l'XP gagnée, les avis et décisions déjà rendus, et une trace minimale (image demandée, dates) ;
  - une copie déjà téléchargée par un évaluateur ou un linguiste **ne peut pas être révoquée**.
- **XP** (par langue) :
  - contribution vocale : +10 par soumission enregistrée (y compris si elle est rejetée ensuite), **conservés
    après un retrait** ;
  - avis communautaire : +5 pour un avis décisif, +2 pour « Je ne sais pas » ;
  - quiz : +5 **uniquement pour une bonne réponse**, une fois par défi et par jour (UTC) ;
  - limites : 60 contributions (tentatives de dépôt) et 100 avis par période glissante de 24 heures.
- **Stades de Kémo** : Bébé (0 XP), Jeune compagnon (100 XP : au moins une catégorie entière, plus une deuxième
  ou des vérifications), Compagnon évolué (300 XP : environ tout le parcours actuel).

> ⚠️ Les textes de consentement en base sont des **brouillons non validés juridiquement**. Aucune collecte réelle
> ne doit avoir lieu avant leur relecture par une personne compétente.

**Rôles** : `contributor` (joueur, par défaut), `validator` (linguiste : Espace linguiste et Profil uniquement),
`researcher`. Un rôle ne s'attribue que par un administrateur, en SQL, sur la base concernée :

```sql
update public.profiles set role = 'validator' where id = '<user-uuid>';
```

## Laboratoire ML expérimental (`ml/`)

`ml/` contient un travail de recherche **séparé de KUMAGN** : reconnaissance d'un vocabulaire fermé de commandes
soussou sur le corpus public SLR106 (MFCC + DTW, puis classifieur de rejet), avec ses résultats mesurés, son
lexique validé et une API locale expérimentale.

- KUMAGN **n'utilise pas** ce laboratoire : aucun écran, aucun appel réseau, aucun démarrage automatique.
  Aucune évaluation automatique de la prononciation n'est proposée dans KUMAGN.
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
2. Depuis la racine du dépôt, lier le projet puis appliquer les migrations de `supabase/migrations/` :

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
4. Dans **Authentication → URL Configuration** : renseigner l'adresse du site Vercel dans **Site URL**, et ajouter
   dans **Redirect URLs** l'adresse du site et `https://<site>/nouveau-mot-de-passe` (lien « mot de passe oublié »).
5. **E-mails (mot de passe oublié)** : sans configuration, Supabase n'envoie des e-mails qu'aux membres de
   l'équipe du projet, en petite quantité. Pour tous les joueurs, brancher un service d'envoi (Resend, Brevo…) dans
   **Authentication → Emails → SMTP Settings**. En local, les e-mails sont capturés par Mailpit
   (http://127.0.0.1:54324), sans être envoyés.
6. Comptes linguistes : après leur inscription dans l'application, attribuer le rôle dans **SQL Editor** :

   ```sql
   update public.profiles set role = 'validator'
   where id = (select id from auth.users where email = '<e-mail du linguiste>');
   ```

7. Relever dans **Project Settings → API Keys** l'**URL du projet** et la clé **publishable** (`sb_publishable_…`).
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
