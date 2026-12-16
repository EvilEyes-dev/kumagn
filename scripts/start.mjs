#!/usr/bin/env node
/**
 * KUMAGN : tout lancer en une commande, depuis la racine du dépôt.
 *
 *   npm start               base locale (Supabase dans Docker) + site sur http://localhost:5173
 *   npm start -- --studio   idem, avec l'interface d'administration Supabase Studio
 *   npm run stop            arrête la base locale (les données sont conservées)
 *
 * Prérequis : Node.js ^20.19 ou ≥ 22.12, et Docker démarré. Tout le reste est
 * téléchargé automatiquement : dépendances du site, CLI Supabase (version
 * épinglée), images Docker. Au premier lancement, la base est créée et toutes
 * les migrations sont appliquées (langues, images, défis, catégories).
 *
 * Sécurité : web/.env.local ne reçoit que l'adresse de l'API locale et la clé
 * PUBLISHABLE (publique par conception), jamais la clé secrète ; un fichier
 * existant n'est jamais écrasé.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = join(ROOT, 'web')
const ENV_FILE = join(WEB, '.env.local')
const SUPABASE = ['--yes', 'supabase@3.6.0']
const isWindows = process.platform === 'win32'
const withStudio = process.argv.includes('--studio')
// Services inutiles pour KUMAGN (gain de temps et de mémoire). Mailpit est gardé : il capture les
// e-mails « mot de passe oublié » (http://127.0.0.1:54324).
const EXCLUDED = ['realtime', 'imgproxy', 'edge-runtime', 'logflare', 'vector', 'supavisor', 'postgres-meta']
if (!withStudio) EXCLUDED.push('studio')

const step = (n, text) => console.log(`\n\u001b[1m[${n}/5] ${text}\u001b[0m`)
const fail = (text) => {
  console.error(`\n\u001b[31m✗ ${text}\u001b[0m\n`)
  process.exit(1)
}
const run = (cmd, args, options = {}) => spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', shell: isWindows, ...options })

// 1. Prérequis
step(1, 'Vérification des prérequis')
const [major, minor] = process.versions.node.split('.').map(Number)
if (!((major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22)) {
  fail(`Node.js ${process.versions.node} détecté : il faut Node.js ^20.19 ou ≥ 22.12 (https://nodejs.org).`)
}
if (run('docker', ['info'], { stdio: 'ignore' }).status !== 0) {
  fail('Docker est introuvable ou arrêté. Installe Docker Desktop (https://www.docker.com) et démarre-le, puis relance « npm start ».')
}
console.log(`Node.js ${process.versions.node} et Docker : OK`)

// 2. Dépendances du site (seulement si nécessaire)
step(2, 'Dépendances du site')
const lock = join(WEB, 'package-lock.json')
const installed = join(WEB, 'node_modules', '.package-lock.json')
if (!existsSync(installed) || statSync(lock).mtimeMs > statSync(installed).mtimeMs) {
  if (run('npm', ['ci'], { cwd: WEB }).status !== 0) fail('Installation des dépendances impossible (npm ci).')
} else {
  console.log('Déjà à jour.')
}

// 3. Base locale
step(3, 'Base locale Supabase (le premier lancement télécharge les images Docker : quelques minutes)')
const started = run('npx', [...SUPABASE, 'start', '-x', EXCLUDED.join(',')])
const status = run('npx', [...SUPABASE, 'status', '-o', 'json'], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' })
let info
try {
  info = JSON.parse(status.stdout.slice(status.stdout.indexOf('{')))
} catch {
  info = null
}
if (!info?.API_URL || !info?.PUBLISHABLE_KEY) {
  fail(`La base locale ne répond pas${started.status !== 0 ? ' (échec du démarrage ci-dessus)' : ''}. Vérifie que Docker a assez de mémoire, puis relance « npm start ».`)
}

// 4. Configuration du site
step(4, 'Configuration du site (web/.env.local)')
const wanted = `VITE_SUPABASE_URL=${info.API_URL}\nVITE_SUPABASE_PUBLISHABLE_KEY=${info.PUBLISHABLE_KEY}\n`
if (!existsSync(ENV_FILE)) {
  writeFileSync(ENV_FILE, `# Créé par « npm start » : base Supabase LOCALE. Clé publique uniquement.\n${wanted}`)
  console.log('Fichier créé.')
} else if (!readFileSync(ENV_FILE, 'utf8').includes(info.API_URL)) {
  console.log('\u001b[33m⚠ web/.env.local existe déjà et ne pointe pas vers la base locale : il est conservé tel quel.\u001b[0m')
} else {
  console.log('Déjà configuré.')
}

// 5. Site
step(5, 'Démarrage du site')
console.log('Site : http://localhost:5173')
console.log(`E-mails de test (mot de passe oublié) : ${info.MAILPIT_URL ?? 'http://127.0.0.1:54324'}`)
if (withStudio) console.log('Administration de la base (Studio) : http://127.0.0.1:54323')
console.log('Arrêt : Ctrl+C pour le site, puis « npm run stop » pour la base.\n')
const dev = spawn('npm', ['run', 'dev'], { cwd: WEB, stdio: 'inherit', shell: isWindows })
dev.on('exit', (code) => process.exit(code ?? 0))
