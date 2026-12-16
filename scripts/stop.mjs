#!/usr/bin/env node
/** Arrête la base locale Supabase. Les données sont conservées (volumes Docker). */
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const result = spawnSync('npx', ['--yes', 'supabase@3.6.0', 'stop'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' })
process.exit(result.status ?? 1)
