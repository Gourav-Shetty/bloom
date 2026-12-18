import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface ServerDb {
  gifts: Record<string, unknown>
  photos: unknown[]
}

/**
 * Load a fresh mock client (fresh module state) with the server DB endpoint
 * stubbed, the way the Vite middleware would answer it.
 */
async function loadClient(serverDb: ServerDb) {
  vi.resetModules()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => serverDb })) as unknown as typeof fetch,
  )
  const { mockClient } = await import('./client')
  return mockClient
}

describe('mock client server sync', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps local-only gifts, such as the demo gift /preview writes', async () => {
    localStorage.setItem('bloom_gifts', JSON.stringify({ demo: { id: 'demo', sender_name: 'Romeo' } }))

    const mockClient = await loadClient({ gifts: {}, photos: [] })
    const { data } = await mockClient.from('gifts').select('*').eq('id', 'demo').single()

    expect(data).toMatchObject({ id: 'demo', sender_name: 'Romeo' })
  })

  it('lets the server row win when a gift id exists in both places', async () => {
    localStorage.setItem('bloom_gifts', JSON.stringify({ same: { id: 'same', sender_name: 'Local' } }))

    const mockClient = await loadClient({
      gifts: { same: { id: 'same', sender_name: 'Server' } },
      photos: [],
    })
    const { data } = await mockClient.from('gifts').select('*').eq('id', 'same').single()

    expect(data).toMatchObject({ id: 'same', sender_name: 'Server' })
  })

  it('merges photo rows by id', async () => {
    localStorage.setItem(
      'bloom_photos',
      JSON.stringify([
        { id: 'shared', storage_path: 'local.jpg' },
        { id: 'local-only', storage_path: 'local.jpg' },
      ]),
    )

    const mockClient = await loadClient({
      gifts: {},
      photos: [
        { id: 'shared', storage_path: 'server-wins.jpg' },
        { id: 'server', storage_path: 'server.jpg' },
      ],
    })
    const { data } = await mockClient.from('photos').select('*')

    expect(data).toHaveLength(3)
    expect(data).toContainEqual(expect.objectContaining({ id: 'shared', storage_path: 'server-wins.jpg' }))
    expect(data).toContainEqual(expect.objectContaining({ id: 'local-only', storage_path: 'local.jpg' }))
    expect(data).toContainEqual(expect.objectContaining({ id: 'server', storage_path: 'server.jpg' }))
  })
})

describe('mock rpc backend', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('creates a gift that opens with its PIN and accepts photos with the manage token', async () => {
    const mockClient = await loadClient({ gifts: {}, photos: [] })

    const { data: created, error } = await mockClient.rpc('create_gift', {
      p_sender: 'Romeo',
      p_recipient: 'Juliet',
      p_monogram: 'rj',
      p_pin: '1234',
      p_message: 'hi',
      p_bouquet: 'blushing-roses',
      p_theme: 'red-valentine',
      p_spotify: 'track-1',
      p_scheduled: null,
    })
    expect(error).toBeNull()
    const gift = created as unknown as { gift_id: string; manage_token: string }
    expect(gift.gift_id).toBeTruthy()
    expect(gift.manage_token).toMatch(/^[0-9a-f]{64}$/)

    const { data: opened } = await mockClient.rpc('verify_gift_pin', { p_gift_id: gift.gift_id, p_pin: '1234' })
    expect(opened).toMatchObject({ ok: true, gift: { monogram: 'RJ' } })

    const { data: wrong } = await mockClient.rpc('verify_gift_pin', { p_gift_id: gift.gift_id, p_pin: '9999' })
    expect(wrong).toEqual({ ok: false, code: 'WRONG_PIN' })

    const { error: photoError } = await mockClient.rpc('add_gift_photo', {
      p_gift_id: gift.gift_id,
      p_manage_token: gift.manage_token,
      p_path: `${gift.gift_id}/a.jpg`,
      p_order: 0,
    })
    expect(photoError).toBeNull()

    const { error: badTokenError } = await mockClient.rpc('add_gift_photo', {
      p_gift_id: gift.gift_id,
      p_manage_token: 'not-the-token',
      p_path: 'x.jpg',
      p_order: 1,
    })
    expect(badTokenError).toMatchObject({ message: 'INVALID_MANAGE_TOKEN' })
  })

  it('records metrics on the stored gift', async () => {
    const mockClient = await loadClient({ gifts: {}, photos: [] })
    const { data: created } = await mockClient.rpc('create_gift', {
      p_sender: 'A', p_recipient: 'B', p_monogram: 'AB', p_pin: '1234', p_message: 'm',
      p_bouquet: 'b', p_theme: 't', p_spotify: null, p_scheduled: null,
    })
    const { gift_id: giftId } = created as unknown as { gift_id: string }

    await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'scratch' })
    await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'scratch' })
    await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'replay' })
    await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'music' })
    await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'reveal' })
    const { error } = await mockClient.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: 'bogus' })
    expect(error).toMatchObject({ message: 'INVALID_METRIC' })

    const stored = (JSON.parse(localStorage.getItem('bloom_gifts') || '{}') as Record<string, Record<string, unknown>>)[giftId]
    expect(stored).toMatchObject({ photos_scratched_count: 2, replay_count: 1 })
    expect(stored.music_played_at).toBeTruthy()
    expect(stored.reveal_completed_at).toBeTruthy()
  })

  it('accepts any 4-digit PIN for demo rows', async () => {
    localStorage.setItem('bloom_gifts', JSON.stringify({
      demo: { id: 'demo', pin_hash: 'demohash', salt: 'demosalt' },
    }))
    const mockClient = await loadClient({ gifts: {}, photos: [] })

    const { data } = await mockClient.rpc('verify_gift_pin', { p_gift_id: 'demo', p_pin: '0000' })

    expect(data).toMatchObject({ ok: true })
  })

  it('serves signed photo URLs from the sign-gift-media stub only for the right PIN', async () => {
    const mockClient = await loadClient({ gifts: {}, photos: [] })
    const { data: created } = await mockClient.rpc('create_gift', {
      p_sender: 'A', p_recipient: 'B', p_monogram: 'AB', p_pin: '1234', p_message: 'm',
      p_bouquet: 'b', p_theme: 't', p_spotify: null, p_scheduled: null,
    })
    const { gift_id: giftId, manage_token: manageToken } = created as unknown as {
      gift_id: string
      manage_token: string
    }
    await mockClient.rpc('add_gift_photo', {
      p_gift_id: giftId, p_manage_token: manageToken, p_path: `${giftId}/a.jpg`, p_order: 0,
    })

    const { data: wrong } = await mockClient.functions.invoke('sign-gift-media', {
      body: { gift_id: giftId, pin: '9999' },
    })
    expect(wrong).toEqual({ ok: false, code: 'WRONG_PIN' })

    const { data } = await mockClient.functions.invoke('sign-gift-media', {
      body: { gift_id: giftId, pin: '1234' },
    })
    expect(data).toMatchObject({
      ok: true,
      photos: [{ storage_path: `${giftId}/a.jpg`, order_index: 0, signed_url: expect.any(String) }],
    })
  })

  it('shows the manage state and revokes the gift only with its manage token', async () => {
    const mockClient = await loadClient({ gifts: {}, photos: [] })
    const { data: created } = await mockClient.rpc('create_gift', {
      p_sender: 'Romeo', p_recipient: 'Juliet', p_monogram: 'RJ', p_pin: '1234', p_message: 'hi',
      p_bouquet: 'blushing-roses', p_theme: 'red-valentine', p_spotify: null, p_scheduled: null,
    })
    const { gift_id: giftId, manage_token: manageToken } = created as unknown as {
      gift_id: string
      manage_token: string
    }
    await mockClient.rpc('add_gift_photo', {
      p_gift_id: giftId, p_manage_token: manageToken, p_path: `${giftId}/a.jpg`, p_order: 0,
    })

    const { data: hidden } = await mockClient.rpc('get_manage_state', { p_gift_id: giftId, p_token: 'wrong' })
    expect(hidden).toBeNull()

    const { data: state } = await mockClient.rpc('get_manage_state', { p_gift_id: giftId, p_token: manageToken })
    expect(state).toMatchObject({ recipient_name: 'Juliet', photos_count: 1 })

    const { error: forbidden } = await mockClient.functions.invoke('revoke-gift', {
      body: { gift_id: giftId, token: 'wrong' },
    })
    expect(forbidden).toMatchObject({ context: { status: 403 } })

    const { data: revoked } = await mockClient.functions.invoke('revoke-gift', {
      body: { gift_id: giftId, token: manageToken },
    })
    expect(revoked).toEqual({ deleted: true })

    const { data: gone } = await mockClient.rpc('get_manage_state', { p_gift_id: giftId, p_token: manageToken })
    expect(gone).toBeNull()
    expect(JSON.parse(localStorage.getItem('bloom_photos') || '[]')).toEqual([])
  })
})
