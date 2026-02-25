// ============================================================================
// Postgres system metrics — collected from pg_stat views
// ============================================================================

import type { Pool } from 'pg';

export interface PostgresMetrics {
  active_connections: number;
  idle_connections: number;
  waiting_connections: number;
  cache_hit_ratio: number;
  lock_count: number;
  deadlocks: number;
  transactions_committed: number;
  transactions_rolled_back: number;
}

/**
 * Collects Postgres system metrics from pg_stat views.
 * Some metrics may not be accessible on managed platforms.
 */
export async function collectPostgresMetrics(pool: Pool): Promise<PostgresMetrics> {
  const metrics: PostgresMetrics = {
    active_connections: 0,
    idle_connections: 0,
    waiting_connections: 0,
    cache_hit_ratio: 0,
    lock_count: 0,
    deadlocks: 0,
    transactions_committed: 0,
    transactions_rolled_back: 0,
  };

  try {
    // Connection stats
    const connRes = await pool.query(`
      SELECT state, COUNT(*) as count
      FROM pg_stat_activity
      WHERE datname = current_database()
      GROUP BY state
    `);
    for (const row of connRes.rows) {
      if (row.state === 'active') metrics.active_connections = parseInt(row.count, 10);
      else if (row.state === 'idle') metrics.idle_connections = parseInt(row.count, 10);
      else if (row.state === 'idle in transaction') metrics.waiting_connections = parseInt(row.count, 10);
    }

    // Cache hit ratio
    const cacheRes = await pool.query(`
      SELECT
        CASE WHEN sum(heap_blks_hit) + sum(heap_blks_read) > 0
          THEN sum(heap_blks_hit)::float / (sum(heap_blks_hit) + sum(heap_blks_read))
          ELSE 0
        END as cache_hit_ratio
      FROM pg_statio_user_tables
    `);
    metrics.cache_hit_ratio = parseFloat(cacheRes.rows[0]?.cache_hit_ratio || '0');

    // Lock count
    const lockRes = await pool.query('SELECT COUNT(*) as count FROM pg_locks');
    metrics.lock_count = parseInt(lockRes.rows[0]?.count || '0', 10);

    // Transaction stats
    const txRes = await pool.query(`
      SELECT xact_commit, xact_rollback, deadlocks
      FROM pg_stat_database
      WHERE datname = current_database()
    `);
    if (txRes.rows[0]) {
      metrics.transactions_committed = parseInt(txRes.rows[0].xact_commit, 10);
      metrics.transactions_rolled_back = parseInt(txRes.rows[0].xact_rollback, 10);
      metrics.deadlocks = parseInt(txRes.rows[0].deadlocks, 10);
    }
  } catch (err) {
    // Metrics collection is best-effort on managed platforms
    console.warn('Could not collect some Postgres metrics:', err instanceof Error ? err.message : err);
  }

  return metrics;
}
