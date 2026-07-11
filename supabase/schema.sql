CREATE TABLE gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  sender_name TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  monogram VARCHAR(2) NOT NULL,
  salt TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  message TEXT NOT NULL,
  bouquet_style TEXT NOT NULL,
  sticker_theme TEXT NOT NULL,
  video_path TEXT,
  spotify_track_id TEXT,
  scheduled_for TIMESTAMP WITH TIME ZONE,
  opened_at TIMESTAMP WITH TIME ZONE,
  replay_count INTEGER DEFAULT 0,
  music_played_at TIMESTAMP WITH TIME ZONE,
  reveal_completed_at TIMESTAMP WITH TIME ZONE,
  photos_scratched_count INTEGER DEFAULT 0
);

CREATE TABLE photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gift_id UUID REFERENCES gifts(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  order_index INTEGER NOT NULL
);
