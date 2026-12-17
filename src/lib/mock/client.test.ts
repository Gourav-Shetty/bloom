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
