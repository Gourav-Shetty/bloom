import { createClient } from '@supabase/supabase-js'
import { sha256 as jsSha256 } from 'js-sha256'
import { mockClient } from './mock/client'
import type { BackendMode, BloomClient } from './types'

export type { BackendMode, BloomClient, GiftPhoto, GiftPrivate, GiftPublic } from './types'
export { generateSalt, generateUUID } from './mock/client'

export const BUCKET = 'photos'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Picks the backend: real Supabase whenever credentials exist, the mock only
 * in dev, and a throwing stub in production when nothing is configured.
 */
export function resolveBackendMode({ isDev, hasEnv }: { isDev: boolean; hasEnv: boolean }): BackendMode {
  if (hasEnv) return 'supabase'
  return isDev ? 'mock' : 'error'
}

function createUnconfiguredClient(): BloomClient {
  const notConfigured = (): never => {
    throw new Error('Supabase is not configured')
  }
  const client = {
    from: notConfigured,
    storage: { from: notConfigured },
  }
  return client as unknown as BloomClient
}

const isDev = import.meta.env.DEV
const backendMode = resolveBackendMode({
  isDev,
  hasEnv: Boolean(supabaseUrl && supabaseAnonKey),
})

function createBackendClient(): BloomClient {
  if (backendMode === 'supabase') {
    return createClient(supabaseUrl as string, supabaseAnonKey as string) as BloomClient
  }
  // `isDev` is statically false in production builds, so the mock is unreachable there.
  if (isDev && backendMode === 'mock') {
    return mockClient
  }
  return createUnconfiguredClient()
}

export const supabase: BloomClient = createBackendClient()

// SHA-256 for PIN security, using the js-sha256 library (kept until Task 8 replaces PIN auth).
export async function sha256(message: string): Promise<string> {
  return jsSha256(message)
}
