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

/** One photo as signed by the sign-gift-media edge function (snake_case). */
interface SignedPhotoPayload {
  id: string
  storage_path: string
  order_index: number
  /** Absent when the object is missing or corrupt: the collage offers a retry. */
  signed_url?: string
}

/** Shape of the JSON returned by the sign-gift-media edge function. */
interface SignMediaPayload {
  ok: boolean
  photos?: SignedPhotoPayload[]
  code?: 'WRONG_PIN' | 'LOCKED'
  retry_after_seconds?: number
}

export type SignMediaResult =
  | { ok: true; photos: GiftPhoto[] }
  | { ok: false; code: 'WRONG_PIN' | 'LOCKED'; retryAfterSeconds?: number }

/**
 * Signs one gift's photo URLs through the sign-gift-media edge function.
 *
 * The storage bucket grants anon no SELECT, so this - right after a successful
 * PIN entry - is the only way the recipient's browser gets media URLs. The
 * function re-verifies the PIN server-side with the same lockout rules and
 * returns 10-minute signed URLs.
 *
 * Like verifyGiftPin it never throws: transport or backend failures are
 * logged and reported as a wrong PIN so the lock screen can simply retry.
 */
export async function signGiftMedia(
  client: BloomClient,
  giftId: string,
  pin: string,
): Promise<SignMediaResult> {
  try {
    const { data, error } = await client.functions.invoke('sign-gift-media', {
      body: { gift_id: giftId, pin },
    })

    if (error) {
      console.error('sign-gift-media failed:', error)
      return { ok: false, code: 'WRONG_PIN' }
    }

    const payload = data as SignMediaPayload | null
    if (payload?.ok === true) {
      const photos = (payload.photos ?? []).map((photo) => ({
        id: photo.id,
        gift_id: giftId,
        storage_path: photo.storage_path,
        order_index: photo.order_index,
        signedUrl: photo.signed_url,
      }))
      return { ok: true, photos }
    }
    if (payload?.code === 'LOCKED') {
      return { ok: false, code: 'LOCKED', retryAfterSeconds: payload.retry_after_seconds }
    }
    return { ok: false, code: 'WRONG_PIN' }
  } catch (err) {
    console.error('sign-gift-media failed:', err)
    return { ok: false, code: 'WRONG_PIN' }
  }
}
