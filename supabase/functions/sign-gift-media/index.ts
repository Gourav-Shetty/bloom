/* global Deno */
// =============================================================================
// sign-gift-media: short-lived signed URLs for one gift's photos.
//
// POST { gift_id, pin }
//   -> 200 { ok: true, photos: [{ id, storage_path, order_index, signed_url }] }
//   -> 200 { ok: false, code: 'WRONG_PIN' | 'LOCKED', retry_after_seconds? }
//   -> 400 | 405 | 500 { error }
//
// The PIN is re-verified by the existing verify_gift_pin SQL function, so the
// attempt log and lockout rules are exactly the client RPC's; a failed verify
// is returned to the caller unchanged. Only after it succeeds does the function
// sign URLs, with the service role, for 10 minutes.
//
// Why: the `photos` bucket grants anon no SELECT (Storage implements listing
// and signing as the same SELECT), so this function is the only way the
// recipient's browser gets media URLs.
//
// Deployed with: supabase functions deploy sign-gift-media
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by the platform.
// The service role must be able to execute verify_gift_pin (Supabase's default
// function privileges grant it; check at cutover).
// =============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2'

/** Must match BUCKET in src/lib/supabase.ts. */
const BUCKET = 'photos'

/** Same lifetime as the old client-side signed URLs. */
const SIGNED_URL_SECONDS = 600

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

interface PhotoRef {
  id: string
  storage_path: string
  order_index: number
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' })

  let body: { gift_id?: unknown; pin?: unknown }
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'invalid_json' })
  }

  const giftId = typeof body.gift_id === 'string' ? body.gift_id : ''
  // An empty PIN is still a PIN attempt: it goes to verify like any other.
  const pin = typeof body.pin === 'string' ? body.pin : null
  if (!giftId || pin === null) return json(400, { error: 'gift_id and pin are required' })
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(giftId)) {
    return json(400, { error: 'invalid_gift_id' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) return json(500, { error: 'not_configured' })

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } })

  try {
    // 1. Re-verify: one place owns the hash check, the attempt log and the
    //    lockout. The failure payload is forwarded as-is.
    const { data: verify, error: verifyError } = await admin.rpc('verify_gift_pin', {
      p_gift_id: giftId,
      p_pin: pin,
    })
    if (verifyError) return json(500, { error: 'verify_failed' })
    if (verify?.ok !== true) return json(200, verify)

    // 2. Sign every registered photo of this gift.
    const photos = (verify.photos ?? []) as PhotoRef[]
    const signed: Array<PhotoRef & { signed_url: string }> = []
    for (const photo of photos) {
      const { data, error } = await admin.storage
        .from(BUCKET)
        .createSignedUrl(photo.storage_path, SIGNED_URL_SECONDS)
      if (error || !data?.signedUrl) return json(500, { error: 'sign_failed' })
      signed.push({ ...photo, signed_url: data.signedUrl })
    }

    return json(200, { ok: true, photos: signed })
  } catch (err) {
    console.error('sign-gift-media failed:', err)
    return json(500, { error: 'unexpected_error' })
  }
})
