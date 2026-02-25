-- ============================================================================
-- Common benchmark metadata table
-- Tracks seed state, schema version, and run provenance
-- ============================================================================

CREATE TABLE IF NOT EXISTS _bench_metadata (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
)
