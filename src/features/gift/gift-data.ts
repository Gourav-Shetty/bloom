import type { BloomClient, GiftPhoto, GiftPrivate } from '../../lib/supabase'

/** The photo fields the PIN RPC reveals; signed URLs are added by the caller. */
export type PhotoRef = Pick<GiftPhoto, 'id' | 'storage_path' | 'order_index'>

export type VerifyPinResult =
  | { ok: true; gift: GiftPrivate; photos: PhotoRef[] }
  | { ok: false; code: 'WRONG_PIN' | 'LOCKED'; retryAfterSeconds?: number }

/** Shape of the jsonb returned by the verify_gift_pin RPC (snake_case). */
interface VerifyPinPayload {
  ok: boolean
  gift?: GiftPrivate
  photos?: PhotoRef[]
  code?: 'WRONG_PIN' | 'LOCKED'
  retry_after_seconds?: number
}

/**
 * Checks the PIN server-side. The RPC owns hashing, the attempt log and the
 * lockout, so the client never sees the salt or the hash.
 *
 * Any transport or backend error is reported as a wrong PIN: the lock screen
 * has no separate error state, and the failure is logged for debugging.
 */
export async function verifyGiftPin(
  client: BloomClient,
  giftId: string,
  pin: string,
): Promise<VerifyPinResult> {
  try {
    const { data, error } = await client.rpc('verify_gift_pin', { p_gift_id: giftId, p_pin: pin })

    if (error) {
      console.error('verify_gift_pin failed:', error)
      return { ok: false, code: 'WRONG_PIN' }
    }

    const payload = data as VerifyPinPayload | null
    if (payload?.ok === true && payload.gift) {
      return { ok: true, gift: payload.gift, photos: payload.photos ?? [] }
    }
    if (payload?.code === 'LOCKED') {
      return { ok: false, code: 'LOCKED', retryAfterSeconds: payload.retry_after_seconds }
    }
    return { ok: false, code: 'WRONG_PIN' }
  } catch (err) {
    console.error('verify_gift_pin failed:', err)
    return { ok: false, code: 'WRONG_PIN' }
  }
}
