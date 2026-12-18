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

-- =============================================================================
-- Security slice (mirrors migrations/20261217120000_security.sql)
-- =============================================================================

ALTER TABLE gifts ADD COLUMN IF NOT EXISTS manage_token_hash TEXT;

CREATE TABLE IF NOT EXISTS pin_attempts (
  gift_id UUID,
  attempted_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  success BOOLEAN
);

CREATE OR REPLACE VIEW gift_public
WITH (security_invoker = false) AS
SELECT id, sender_name, recipient_name, scheduled_for, bouquet_style, sticker_theme
FROM gifts;

-- Read-only: default privileges grant ALL on new relations to API roles.
REVOKE ALL ON gift_public FROM anon, authenticated;
REVOKE ALL ON gift_public FROM public;
GRANT SELECT ON gift_public TO anon;

ALTER TABLE gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE pin_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pin_attempts_deny_api_roles ON pin_attempts;
CREATE POLICY pin_attempts_deny_api_roles ON pin_attempts
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (false)
  WITH CHECK (false);
