-- ============================================================================
-- W2: Feed & Counters Schema
-- ============================================================================

-- Posts
CREATE TABLE IF NOT EXISTS posts (
  id         SERIAL PRIMARY KEY,
  author_id  INTEGER NOT NULL REFERENCES users(id),
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_posts_author_created ON posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC);

-- Likes (unique per user per post)
CREATE TABLE IF NOT EXISTS likes (
  post_id INTEGER NOT NULL REFERENCES posts(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (post_id, user_id)
);

-- Materialized like counts for fast read
CREATE TABLE IF NOT EXISTS like_counts (
  post_id INTEGER PRIMARY KEY REFERENCES posts(id),
  count   INTEGER NOT NULL DEFAULT 0
);
