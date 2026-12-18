import type { SupabaseClient } from '@supabase/supabase-js'

/** Gift fields that are safe to show before the PIN is verified. */
export interface GiftPublic {
  id: string
  sender_name: string
  recipient_name: string
  scheduled_for: string | null
  bouquet_style: string
  sticker_theme: string
}

/** Gift fields revealed only after the PIN is verified. */
export interface GiftPrivate extends GiftPublic {
  monogram: string
  message: string
  spotify_track_id: string | null
  opened_at: string | null
  replay_count: number
  music_played_at: string | null
  reveal_completed_at: string | null
  photos_scratched_count: number
}

export interface GiftPhoto {
  id: string
  gift_id: string
  storage_path: string
  order_index: number
  signedUrl?: string
}

export type BackendMode = 'supabase' | 'mock' | 'error'

/** The Supabase client, or the dev-only mock standing in for it. */
export type BloomClient = SupabaseClient & { isMock?: boolean }
