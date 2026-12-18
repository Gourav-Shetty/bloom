import { describe, expect, it, vi } from 'vitest'
import type { BloomClient } from '../../lib/supabase'
import type { ComposeDraft } from './validation'
import { createGift, getTrackId } from './create-gift'

function clientWithRpc(rpc: ReturnType<typeof vi.fn>): BloomClient {
  return { rpc } as unknown as BloomClient
}

const DRAFT: ComposeDraft = {
  senderName: 'Romeo',
  recipientName: 'Juliet',
  monogram: 'rj',
  pin: '1234',
  message: 'My dearest Juliet',
  bouquetStyle: 'blushing-roses',
  stickerTheme: 'red-valentine',
  spotifyLink: 'https://open.spotify.com/track/track-123?si=abc',
  scheduledFor: '2026-12-20T14:30',
  photos: [],
}

describe('createGift', () => {
  it('maps the RPC payload to giftId and manageToken', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { gift_id: 'gift-1', manage_token: 'token-abc' },
      error: null,
    })

    await expect(createGift(clientWithRpc(rpc), DRAFT)).resolves.toEqual({
      giftId: 'gift-1',
      manageToken: 'token-abc',
    })
  })

  it('sends the draft fields with the uppercased monogram and extracted track id', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { gift_id: 'gift-1', manage_token: 'token-abc' },
      error: null,
    })

    await createGift(clientWithRpc(rpc), DRAFT)

    expect(rpc).toHaveBeenCalledWith('create_gift', {
      p_sender: 'Romeo',
      p_recipient: 'Juliet',
      p_monogram: 'RJ',
      p_pin: '1234',
      p_message: 'My dearest Juliet',
      p_bouquet: 'blushing-roses',
      p_theme: 'red-valentine',
      p_spotify: 'track-123',
      p_scheduled: '2026-12-20T14:30',
    })
  })

  it('sends the default track and a null schedule when the draft has neither', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { gift_id: 'gift-1', manage_token: 'token-abc' },
      error: null,
    })

    await createGift(clientWithRpc(rpc), { ...DRAFT, spotifyLink: '', scheduledFor: '' })

    expect(rpc).toHaveBeenCalledWith(
      'create_gift',
      expect.objectContaining({ p_spotify: '7n3BVENCi9odYvNeFwcmCv', p_scheduled: null }),
    )
  })

  it('throws a friendly error when the RPC reports RATE_LIMITED', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'RATE_LIMITED' } })

    await expect(createGift(clientWithRpc(rpc), DRAFT)).rejects.toThrow(/too many gifts/i)
  })

  it('throws the backend message for other RPC errors', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'permission denied' } })

    await expect(createGift(clientWithRpc(rpc), DRAFT)).rejects.toThrow('permission denied')
  })

  it('throws when the payload is missing the manage token', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { gift_id: 'gift-1' }, error: null })

    await expect(createGift(clientWithRpc(rpc), DRAFT)).rejects.toThrow(/management token/i)
  })
})

describe('getTrackId', () => {
  it('extracts the track id from a share link', () => {
    expect(getTrackId('https://open.spotify.com/track/abc123?si=xyz')).toBe('abc123')
  })

  it('falls back to the default track for an empty or unrecognised link', () => {
    expect(getTrackId('')).toBe('7n3BVENCi9odYvNeFwcmCv')
    expect(getTrackId('https://open.spotify.com/playlist/abc')).toBe('7n3BVENCi9odYvNeFwcmCv')
  })
})
