import { createClient } from '@supabase/supabase-js'
import { env } from './env'

/**
 * Client Supabase unique pour toute l'application.
 * Toutes les requêtes partent avec le JWT de l'utilisateur connecté :
 * PostgreSQL applique alors les politiques RLS correspondant à son rôle.
 *
 * Les types de la base (Database) seront générés après application
 * de la migration : `npx supabase gen types typescript`.
 */
export const supabase = createClient(env.supabaseUrl, env.supabaseKey)
