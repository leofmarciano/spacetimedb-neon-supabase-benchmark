-- ============================================================================
-- W1: OLTP Cart & Inventory Schema
-- ============================================================================

-- Items (product catalog)
CREATE TABLE IF NOT EXISTS items (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  price      INTEGER NOT NULL,          -- price in cents
  stock      INTEGER NOT NULL DEFAULT 0,
  popularity INTEGER NOT NULL DEFAULT 0  -- Zipf rank for hot-key distribution
);

CREATE INDEX IF NOT EXISTS idx_items_popularity ON items (popularity);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL
);

-- Carts
CREATE TABLE IF NOT EXISTS carts (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id),
  status     TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_carts_user_status ON carts (user_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_active_user ON carts (user_id) WHERE status = 'active';

-- Cart items
CREATE TABLE IF NOT EXISTS cart_items (
  id       SERIAL PRIMARY KEY,
  cart_id  INTEGER NOT NULL REFERENCES carts(id),
  item_id  INTEGER NOT NULL REFERENCES items(id),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  UNIQUE (cart_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON cart_items (cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_item ON cart_items (item_id);
