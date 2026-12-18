import type { SupabaseClient } from '@supabase/supabase-js'
import { sha256 as jsSha256 } from 'js-sha256'
import type { BloomClient } from '../types'

/**
 * Dev-only mock backend: localStorage tables, IndexedDB photo blobs plus the
 * Vite middleware endpoints (/api/mock-db, /api/mock-upload) that persist them.
 */

type MockRow = Record<string, unknown>

interface MockDb {
  gifts: Record<string, MockRow>
  photos: MockRow[]
}

type MockQueryResult = { data: MockRow[]; error: null }

type MockInsertResult = Promise<{ data: MockRow | MockRow[]; error: null }> & {
  select: () => MockInsertResult
}

type MockClientShape = Pick<SupabaseClient, 'from' | 'storage' | 'rpc' | 'functions'> & { isMock: true }

type MockRpcResult = { data: unknown; error: { message: string } | null }

type MockInvokeResult = {
  data: unknown
  error: { message: string; context: { status: number } } | null
}

// Fallback ID generator (non-secure, no browser crypto API needed)
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

// Fallback Salt generator (dev mock only; the real backend salts in SQL)
function generateSalt(): string {
  return Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2)
}

const mockDb: MockDb = { gifts: {}, photos: [] }
let mockDbLoaded = false

// Loaded lazily so importing this module has no side effects (prod builds never use it).
function ensureMockDbLoaded(): MockDb {
  if (!mockDbLoaded) {
    mockDb.gifts = JSON.parse(localStorage.getItem('bloom_gifts') || '{}') as Record<string, MockRow>
    mockDb.photos = JSON.parse(localStorage.getItem('bloom_photos') || '[]') as MockRow[]
    mockDbLoaded = true
  }
  return mockDb
}

const saveMockDb = (): void => {
  localStorage.setItem('bloom_gifts', JSON.stringify(mockDb.gifts))
  localStorage.setItem('bloom_photos', JSON.stringify(mockDb.photos))
}

// Mirrors a row to the Vite middleware so other tabs/devices see it too.
async function persistRow(type: 'gift' | 'photo', row: MockRow): Promise<void> {
  try {
    await fetch('/api/mock-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, data: row }),
    })
  } catch (e) {
    console.warn(`Failed to POST ${type} to server DB:`, e)
  }
}

// Mock Storage Map for in-memory caching
const mockStorage = new Map<string, string>()

// IndexedDB configuration to persist Blob files across reloads/tabs
const DB_NAME = 'bloom_mock_storage_db'
const STORE_NAME = 'photos_blobs'

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function saveBlobToIndexedDb(key: string, fileBlob: Blob): Promise<void> {
  try {
    const db = await openIndexedDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const request = store.put(fileBlob, key)
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('IndexedDB write error:', err)
  }
}

async function getBlobFromIndexedDb(key: string): Promise<Blob | null> {
  try {
    const db = await openIndexedDb()
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const request = store.get(key)
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
      request.onerror = () => reject(request.error)
    })
  } catch (err) {
    console.error('IndexedDB read error:', err)
    return null
  }
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0
  const as = String(a)
  const bs = String(b)
  return as < bs ? -1 : as > bs ? 1 : 0
}

/** Merge photo rows by id: server rows win on conflicts, local-only rows survive. */
function mergePhotosById(local: MockRow[], server: MockRow[]): MockRow[] {
  const merged = new Map<string, MockRow>()
  for (const row of local) merged.set(String(row.id), row)
  for (const row of server) merged.set(String(row.id), row)
  return [...merged.values()]
}

class MockQueryBuilder {
  table: string
  filters: { column: string; value: unknown }[] = []
  orderConfig: { column: string; ascending: boolean } | null = null

  constructor(table: string) {
    this.table = table
  }

  select(): this {
    return this
  }

  eq(column: string, value: unknown): this {
    this.filters.push({ column, value })
    return this
  }

  order(column: string, { ascending = true }: { ascending?: boolean } = {}): this {
    this.orderConfig = { column, ascending }
    return this
  }

  async execute(): Promise<MockQueryResult> {
    ensureMockDbLoaded()

    // Sync with the host server mock database JSON file
    try {
      const response = await fetch('/api/mock-db')
      if (response.ok) {
        const serverDb = (await response.json()) as MockDb
        // Merge instead of overwrite: rows written locally (for example the
        // demo gift /preview stores in localStorage) may not be on the server
        // yet, and must survive. Server rows win when the same id exists.
        mockDb.gifts = { ...mockDb.gifts, ...(serverDb.gifts || {}) }
        mockDb.photos = mergePhotosById(mockDb.photos, serverDb.photos || [])
      }
    } catch (e) {
      console.warn('Could not sync with local server DB, using local storage fallback:', e)
    }

    let list: MockRow[] = []
    if (this.table === 'gifts') {
      list = Object.values(mockDb.gifts)
    } else if (this.table === 'photos') {
      list = [...mockDb.photos]
    }

    // Apply filters
    for (const filter of this.filters) {
      list = list.filter(item => item[filter.column] === filter.value)
    }

    // Apply sorting
    if (this.orderConfig) {
      const { column, ascending } = this.orderConfig
      list.sort((a, b) => compareValues(a[column], b[column]) * (ascending ? 1 : -1))
    }

    return { data: list, error: null }
  }

  async single(): Promise<{ data: MockRow | null; error: { message: string } | null }> {
    const res = await this.execute()
    return { data: res.data[0] || null, error: res.data[0] ? null : { message: 'Row not found' } }
  }

  then<TResult1 = MockQueryResult, TResult2 = never>(
    onfulfilled?: ((value: MockQueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected)
  }
}

class MockTable {
  table: string

  constructor(table: string) {
    this.table = table
  }

  select(): MockQueryBuilder {
    return new MockQueryBuilder(this.table)
  }

  insert(rows: MockRow | MockRow[]): MockInsertResult {
    const promise = (async (): Promise<{ data: MockRow | MockRow[]; error: null }> => {
      ensureMockDbLoaded()
      const data = Array.isArray(rows) ? rows : [rows]
      const inserted: MockRow[] = []

      for (const row of data) {
        const id = (row.id as string | undefined) || generateUUID()
        const newRow: MockRow = {
          ...row,
          id,
          created_at: new Date().toISOString(),
        }

        if (this.table === 'gifts') {
          mockDb.gifts[id] = newRow
          await persistRow('gift', newRow)
        } else if (this.table === 'photos') {
          mockDb.photos.push(newRow)
          await persistRow('photo', newRow)
        }

        inserted.push(newRow)
      }

      saveMockDb()

      return { data: Array.isArray(rows) ? inserted : inserted[0], error: null }
    })() as MockInsertResult

    promise.select = () => promise
    return promise
  }

  update(values: MockRow): { eq: (column: string, value: unknown) => Promise<{ error: null }> } {
    return {
      eq: async (column: string, value: unknown) => {
        ensureMockDbLoaded()
        if (this.table === 'gifts') {
          const match = Object.values(mockDb.gifts).find(item => item[column] === value)
          if (match) {
            Object.assign(match, values)
            saveMockDb()
            try {
              await fetch('/api/mock-db', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: 'gift', data: match }),
              })
            } catch (e) {
              console.warn('Failed to POST update to server DB:', e)
            }
          }
        }
        return { error: null }
      },
    }
  }
}

const mockStorageClient = {
  from: (bucket: string) => ({
    upload: async (path: string, file: File | Blob) => {
      const key = `${bucket}/${path}`
      const objectUrl = URL.createObjectURL(file)
      mockStorage.set(key, objectUrl)

      // Save file Blob in IndexedDB so it survives browser reloads/redirects
      await saveBlobToIndexedDb(key, file)

      // Also upload to host server disk so it is accessible by other devices on local network
      try {
        const cleanPath = path.replace(/\//g, '_')
        await fetch('/api/mock-upload', {
          method: 'POST',
          headers: { 'x-filename': cleanPath },
          body: file,
        })
      } catch (e) {
        console.warn('Failed to upload photo to server disk:', e)
      }

      return { data: { path }, error: null }
    },
    createSignedUrl: async (path: string, expiresIn: number) => {
      void expiresIn
      const cleanPath = path.replace(/\//g, '_')
      const origin = window.location.origin
      const serverUrl = `${origin}/uploads/${cleanPath}`

      // Check if file exists on server by doing a quick HEAD request
      try {
        const check = await fetch(serverUrl, { method: 'HEAD' })
        if (check.ok) {
          return { data: { signedUrl: serverUrl }, error: null }
        }
      } catch {
        // Fallback to local
      }

      const key = `${bucket}/${path}`
      const blob = await getBlobFromIndexedDb(key)
      if (blob) {
        const objectUrl = URL.createObjectURL(blob)
        return { data: { signedUrl: objectUrl }, error: null }
      }

      const storedUrl = mockStorage.get(key)
      return { data: { signedUrl: storedUrl || path }, error: null }
    },
    getPublicUrl: (path: string) => {
      const cleanPath = path.replace(/\//g, '_')
      const origin = window.location.origin
      return { data: { publicUrl: `${origin}/uploads/${cleanPath}` } }
    },
  }),
}

/**
 * Dev-only stand-in for the RPCs the app calls. It mirrors the production
 * functions' payload shapes so /preview and the wizard stay usable offline:
 *   create_gift, add_gift_photo, record_gift_metric, verify_gift_pin.
 * No lockout and no rate limit in dev.
 */
async function mockRpc(fn: string, args: MockRow = {}): Promise<MockRpcResult> {
  ensureMockDbLoaded()
  const giftId = String(args.p_gift_id ?? '')

  switch (fn) {
    case 'create_gift': {
      const id = generateUUID()
      const salt = generateSalt()
      const manageToken = generateUUID().replace(/-/g, '') + generateUUID().replace(/-/g, '')
      const gift: MockRow = {
        id,
        created_at: new Date().toISOString(),
        sender_name: args.p_sender,
        recipient_name: args.p_recipient,
        monogram: String(args.p_monogram ?? '').toUpperCase().slice(0, 2),
        salt,
        pin_hash: jsSha256(String(args.p_pin ?? '') + salt),
        message: args.p_message,
        bouquet_style: args.p_bouquet,
        sticker_theme: args.p_theme,
        spotify_track_id: args.p_spotify,
        scheduled_for: args.p_scheduled ?? null,
        manage_token_hash: jsSha256(manageToken),
        opened_at: null,
        replay_count: 0,
        music_played_at: null,
        reveal_completed_at: null,
        photos_scratched_count: 0,
      }
      mockDb.gifts[id] = gift
      saveMockDb()
      await persistRow('gift', gift)
      return { data: { gift_id: id, manage_token: manageToken }, error: null }
    }

    case 'add_gift_photo': {
      const gift = mockDb.gifts[giftId]
      if (!gift || gift.manage_token_hash !== jsSha256(String(args.p_manage_token ?? ''))) {
        return { data: null, error: { message: 'INVALID_MANAGE_TOKEN' } }
      }
      const photo: MockRow = {
        id: generateUUID(),
        gift_id: giftId,
        storage_path: args.p_path,
        order_index: args.p_order,
      }
      mockDb.photos.push(photo)
      saveMockDb()
      await persistRow('photo', photo)
      return { data: null, error: null }
    }

    case 'record_gift_metric': {
      const gift = mockDb.gifts[giftId]
      if (gift) {
        const now = new Date().toISOString()
        switch (args.p_metric) {
          case 'music': gift.music_played_at = gift.music_played_at ?? now; break
          case 'reveal': gift.reveal_completed_at = gift.reveal_completed_at ?? now; break
          case 'replay': gift.replay_count = Number(gift.replay_count ?? 0) + 1; break
          case 'scratch': gift.photos_scratched_count = Number(gift.photos_scratched_count ?? 0) + 1; break
          default: return { data: null, error: { message: 'INVALID_METRIC' } }
        }
        saveMockDb()
        await persistRow('gift', gift)
      }
      return { data: null, error: null }
    }

    case 'get_manage_state': {
      const gift = mockDb.gifts[giftId]
      if (!gift || !gift.manage_token_hash || gift.manage_token_hash !== jsSha256(String(args.p_token ?? ''))) {
        return { data: null, error: null }
      }
      const photosCount = mockDb.photos.filter(photo => photo.gift_id === giftId).length
      return {
        data: {
          recipient_name: gift.recipient_name,
          created_at: gift.created_at ?? null,
          photos_count: photosCount,
        },
        error: null,
      }
    }

    case 'verify_gift_pin': {
      const gift = mockDb.gifts[giftId]
      if (!gift) return { data: { ok: false, code: 'WRONG_PIN' }, error: null }

      const pin = String(args.p_pin ?? '')
      // Demo rows accept any 4-digit PIN; real rows verify sha256(pin + salt).
      const valid = gift.pin_hash === 'demohash'
        ? /^\d{4}$/.test(pin)
        : gift.pin_hash === jsSha256(pin + String(gift.salt))

      if (!valid) return { data: { ok: false, code: 'WRONG_PIN' }, error: null }

      if (!gift.opened_at) {
        gift.opened_at = new Date().toISOString()
        saveMockDb()
        await persistRow('gift', gift)
      }
      const photos = mockDb.photos
        .filter(photo => photo.gift_id === giftId)
        .sort((a, b) => Number(a.order_index) - Number(b.order_index))
        .map(photo => ({ id: photo.id, storage_path: photo.storage_path, order_index: photo.order_index }))
      return { data: { ok: true, gift, photos }, error: null }
    }

    default:
      return { data: null, error: { message: `Unknown RPC: ${fn}` } }
  }
}

/**
 * Dev-only stand-in for the edge functions the app invokes.
 *   sign-gift-media mirrors the real one: verify the PIN with the same mock
 *   logic as verify_gift_pin, then hand out signed URLs for the gift's photos.
 *   revoke-gift mirrors the real function: token check, then delete the gift
 *   and its photos. The Vite mock DB has no delete endpoint, so the deletion
 *   is local to this browser's mock tables (a reload can resurrect the row
 *   from mock_db.json).
 */
async function mockInvoke(functionName: string, options?: { body?: unknown }): Promise<MockInvokeResult> {
  ensureMockDbLoaded()

  if (functionName === 'sign-gift-media') {
    const body = (options?.body ?? {}) as { gift_id?: unknown; pin?: unknown }
    const giftId = String(body.gift_id ?? '')

    const verify = await mockRpc('verify_gift_pin', { p_gift_id: giftId, p_pin: String(body.pin ?? '') })
    const payload = verify.data as { ok?: boolean; photos?: MockRow[] } | null
    if (payload?.ok !== true) return { data: { ok: false, code: 'WRONG_PIN' }, error: null }

    const photos: MockRow[] = []
    for (const photo of payload.photos ?? []) {
      const { data } = await mockStorageClient.from('photos').createSignedUrl(String(photo.storage_path), 600)
      photos.push({ ...photo, signed_url: data?.signedUrl ?? photo.storage_path })
    }
    return { data: { ok: true, photos }, error: null }
  }

  if (functionName !== 'revoke-gift') {
    return { data: null, error: { message: `Unknown function: ${functionName}`, context: { status: 404 } } }
  }

  const body = (options?.body ?? {}) as { gift_id?: unknown; token?: unknown }
  const giftId = String(body.gift_id ?? '')
  const gift = mockDb.gifts[giftId]

  if (!gift) return { data: null, error: { message: 'Not found', context: { status: 404 } } }
  if (!gift.manage_token_hash || gift.manage_token_hash !== jsSha256(String(body.token ?? ''))) {
    return { data: null, error: { message: 'Forbidden', context: { status: 403 } } }
  }

  delete mockDb.gifts[giftId]
  mockDb.photos = mockDb.photos.filter(photo => photo.gift_id !== giftId)
  saveMockDb()

  return { data: { deleted: true }, error: null }
}

const mockClientShape = {
  from: (table: string) => new MockTable(table),
  storage: mockStorageClient,
  rpc: mockRpc,
  functions: { invoke: mockInvoke },
  isMock: true,
} as unknown as MockClientShape

export const mockClient: BloomClient = mockClientShape as unknown as BloomClient
