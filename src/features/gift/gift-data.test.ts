import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BloomClient, GiftPrivate } from '../../lib/supabase'
import { verifyGiftPin } from './gift-data'

const GIFT: GiftPrivate = {
  id: 'gift-1',
  sender_name: 'Romeo',
  recipient_name: 'Juliet',
  scheduled_for: null,
  bouquet_style: 'blushing-roses',
  sticker_theme: 'red-valentine',
  monogram: 'RJ',
  message: 'My dearest Juliet',
  spotify_track_id: null,
  opened_at: '2026-12-18T10:00:00+00:00',
  replay_count: 0,
  music_played_at: null,
  reveal_completed_at: null,
  photos_scratched_count: 0,
}

const PHOTOS = [{ id: 'photo-1', storage_path: 'gift-1/photo-1.jpg', order_index: 0 }]

function clientWithRpc(rpc: ReturnType<typeof vi.fn>): BloomClient {
  return { rpc } as unknown as BloomClient
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('verifyGiftPin', () => {
  it('returns the typed gift and photos when the RPC resolves ok', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { ok: true, gift: GIFT, photos: PHOTOS },
      error: null,
    })

    const result = await verifyGiftPin(clientWithRpc(rpc), 'gift-1', '1234')

    expect(rpc).toHaveBeenCalledWith('verify_gift_pin', { p_gift_id: 'gift-1', p_pin: '1234' })
    expect(result).toEqual({ ok: true, gift: GIFT, photos: PHOTOS })
  })

  it('maps a LOCKED payload to retryAfterSeconds', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { ok: false, code: 'LOCKED', retry_after_seconds: 600 },
      error: null,
    })

    const result = await verifyGiftPin(clientWithRpc(rpc), 'gift-1', '9999')

    expect(result).toEqual({ ok: false, code: 'LOCKED', retryAfterSeconds: 600 })
  })

  it('maps a WRONG_PIN payload without a retry delay', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { ok: false, code: 'WRONG_PIN' },
      error: null,
    })

    const result = await verifyGiftPin(clientWithRpc(rpc), 'gift-1', '0000')

    expect(result).toEqual({ ok: false, code: 'WRONG_PIN' })
  })

  it('returns WRONG_PIN, logs the error and never throws when the RPC rejects', async () => {
    const error = new Error('network down')
    const rpc = vi.fn().mockRejectedValue(error)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    await expect(verifyGiftPin(clientWithRpc(rpc), 'gift-1', '1234')).resolves.toEqual({
      ok: false,
      code: 'WRONG_PIN',
    })
    expect(consoleError).toHaveBeenCalled()
  })

  it('returns WRONG_PIN and logs the error when the RPC resolves with an error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    const result = await verifyGiftPin(clientWithRpc(rpc), 'gift-1', '1234')

    expect(result).toEqual({ ok: false, code: 'WRONG_PIN' })
    expect(consoleError).toHaveBeenCalled()
  })

  it('defaults photos to an empty list when the ok payload omits them', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ok: true, gift: GIFT }, error: null })

    const result = await verifyGiftPin(clientWithRpc(rpc), 'gift-1', '1234')

    expect(result).toEqual({ ok: true, gift: GIFT, photos: [] })
  })
})
