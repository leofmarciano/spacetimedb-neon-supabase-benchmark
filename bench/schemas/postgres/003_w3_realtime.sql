-- ============================================================================
-- W3: Realtime State (Rooms) Schema
-- ============================================================================

-- Rooms
CREATE TABLE IF NOT EXISTS rooms (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  max_users INTEGER NOT NULL DEFAULT 50
);

-- Room membership
CREATE TABLE IF NOT EXISTS room_members (
  room_id   INTEGER NOT NULL REFERENCES rooms(id),
  user_id   INTEGER NOT NULL REFERENCES users(id),
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_room_members_user ON room_members (user_id);

-- Room state (versioned JSON state per room)
CREATE TABLE IF NOT EXISTS room_state (
  room_id    INTEGER PRIMARY KEY REFERENCES rooms(id),
  state_json JSONB NOT NULL DEFAULT '{}',
  version    INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
