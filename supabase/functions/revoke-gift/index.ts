/* global Deno */
// =============================================================================
// revoke-gift: sender-only permanent deletion of a gift.
//
// POST { gift_id, token } -> 200 { deleted: true } | 400 | 403 | 404 | 500
//
// The token is the one-time secret from the management link. It is hashed here
// and compared with gifts.manage_token_hash; only a match may delete. The
// function runs with the service role (RLS would otherwise hide the row), so it
// is the ONLY place that decides who may delete what.
//
// Deletion order matters: storage objects first, the gift row second. If the
// row went first, a storage failure would orphan files that the (now dead)
// management link could never reach again. Removing objects is idempotent, so
// a retry after a partial failure is safe.
//
// Deployed with: supabase functions deploy revoke-gift
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by the platform.
// =============================================================================

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

/** Must match BUCKET in src/lib/supabase.ts. */
const BUCKET = 'photos'

/** Supabase Storage caps a single remove call at 100 paths. */
const REMOVE_CHUNK = 100

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Length-independent, constant-time-ish string compare for the token hash. */
function hashesEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/**
 * Every object stored under a folder, recursively. Supabase Storage has no
 * recursive list; folders come back as entries with a null id.
 */
async function listFolder(client: SupabaseClient, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 3) return []

  const { data, error } = await client.storage.from(BUCKET).list(prefix, { limit: 1000 })
  if (error) throw error

  const paths: string[] = []
  for (const entry of data ?? []) {
    const path = `${prefix}/${entry.name}`
    if (entry.id === null) {
      paths.push(...(await listFolder(client, path, depth + 1)))
    } else {
      paths.push(path)
    }
  }
  return paths
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' })

  let body: { gift_id?: unknown; token?: unknown }
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'invalid_json' })
  }

  const giftId = typeof body.gift_id === 'string' ? body.gift_id : ''
  const token = typeof body.token === 'string' ? body.token : ''
  if (!giftId || !token) return json(400, { error: 'gift_id and token are required' })
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(giftId)) {
    return json(400, { error: 'invalid_gift_id' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) return json(500, { error: 'not_configured' })

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

  try {
    // 1. Authorise: the gift must exist and the token hash must match.
    const { data: gift, error: lookupError } = await admin
      .from('gifts')
      .select('id, manage_token_hash, video_path')
      .eq('id', giftId)
      .maybeSingle()

    if (lookupError) return json(500, { error: 'lookup_failed' })
    if (!gift) return json(404, { error: 'not_found' })

    const tokenHash = await sha256Hex(token)
    if (!gift.manage_token_hash || !hashesEqual(tokenHash, gift.manage_token_hash)) {
      return json(403, { error: 'forbidden' })
    }

    // 2. Collect every storage path for this gift: the video, the registered
    //    photo rows (covers legacy paths that do not start with the gift id)
    //    and anything else left under the gift's folder (orphaned uploads).
    const paths = new Set<string>()
    if (gift.video_path) paths.add(gift.video_path)

    const { data: photoRows, error: photoError } = await admin
      .from('photos')
      .select('storage_path')
      .eq('gift_id', giftId)
    if (photoError) return json(500, { error: 'lookup_failed' })
    for (const photo of photoRows ?? []) {
      if (photo.storage_path) paths.add(photo.storage_path)
    }

    for (const path of await listFolder(admin, giftId)) paths.add(path)

    // 3. Delete the objects in Storage-sized chunks.
    const allPaths = [...paths]
    for (let i = 0; i < allPaths.length; i += REMOVE_CHUNK) {
      const { error: removeError } = await admin.storage.from(BUCKET).remove(allPaths.slice(i, i + REMOVE_CHUNK))
      if (removeError) return json(500, { error: 'storage_delete_failed' })
    }

    // 4. Delete the gift row; photos rows cascade (photos.gift_id REFERENCES gifts ON DELETE CASCADE).
    const { error: deleteError } = await admin.from('gifts').delete().eq('id', giftId)
    if (deleteError) return json(500, { error: 'delete_failed' })

    return json(200, { deleted: true })
  } catch (err) {
    console.error('revoke-gift failed:', err)
    return json(500, { error: 'unexpected_error' })
  }
})
