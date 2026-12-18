import type { BloomClient } from '../../lib/supabase'
import { DEFAULT_SPOTIFY_TRACK_ID } from './presets'
import type { ComposeDraft } from './validation'

/** The result of a successful `create_gift` RPC. */
export interface CreatedGift {
  giftId: string
  /** Returned once by the server; the sender needs it to manage the gift. */
  manageToken: string
}

/** Shape of the jsonb returned by the create_gift RPC (snake_case). */
interface CreateGiftPayload {
  gift_id?: string
  manage_token?: string
}

/** Extract the Spotify track ID from a share link, falling back to the default track. */
export function getTrackId(url: string): string {
  if (!url) return DEFAULT_SPOTIFY_TRACK_ID
  return url.split('/track/')[1]?.split('?')[0] || DEFAULT_SPOTIFY_TRACK_ID
}

/**
 * Creates the gift through the create_gift RPC. The server owns the salt, the
 * PIN hash, the management token and the per-IP rate limit, so the client
 * never hashes or salts anything.
 *
 * Throws a friendly Error on failure (the compose page alerts its message).
 */
export async function createGift(client: BloomClient, draft: ComposeDraft): Promise<CreatedGift> {
  const { data, error } = await client.rpc('create_gift', {
    p_sender: draft.senderName,
    p_recipient: draft.recipientName,
    p_monogram: draft.monogram.toUpperCase(),
    p_pin: draft.pin,
    p_message: draft.message,
    p_bouquet: draft.bouquetStyle,
    p_theme: draft.stickerTheme,
    p_spotify: getTrackId(draft.spotifyLink),
    p_scheduled: draft.scheduledFor || null,
  })

  if (error) {
    if (String(error.message).includes('RATE_LIMITED')) {
      throw new Error('Too many gifts created from this device in the last hour. Please try again later.')
    }
    throw new Error(error.message || 'Could not create the gift.')
  }

  const payload = data as CreateGiftPayload | null
  if (!payload?.gift_id || !payload.manage_token) {
    throw new Error('The gift was created without a management token.')
  }

  return { giftId: payload.gift_id, manageToken: payload.manage_token }
}
