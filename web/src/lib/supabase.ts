import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ServiceError } from '../services/errors'
import type { Database } from './database.types'
import { readSupabaseConfig } from './env'

/**
 * Client Supabase unique pour toute l'application.
 * Toutes les requêtes partent avec le JWT de l'utilisateur connecté :
 * PostgreSQL applique alors les politiques RLS correspondant à son rôle.
 * La session est conservée et rafraîchie par Supabase Auth lui-même.
 *
 * Types : générés depuis le schéma migré (voir database.types.ts).
 */
export const supabaseConfig = readSupabaseConfig()

/**
 * Sans configuration valide, aucun client n'est créé : toute utilisation
 * lève une ServiceError explicite (« not_configured ») au lieu de faire
 * planter l'application au chargement.
 */
function unconfiguredClient(message: string): SupabaseClient<Database> {
  return new Proxy(
    {},
    {
      get() {
        throw new ServiceError('not_configured', message)
      },
    },
  ) as SupabaseClient<Database>
}

export const supabase: SupabaseClient<Database> = supabaseConfig.ok
  ? createClient<Database>(supabaseConfig.url, supabaseConfig.key)
  : unconfiguredClient(supabaseConfig.message)

export type { Database }
