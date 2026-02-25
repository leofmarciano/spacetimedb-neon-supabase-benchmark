// ============================================================================
// Postgres pool configuration factory
// ============================================================================

import type { PoolConfig } from 'pg';
import type { Profile } from '../../../config/types.js';

export interface PostgresPoolOptions {
  connectionString: string;
  profile: Profile;
  maxConnections?: number;
}

/**
 * Creates a pg.PoolConfig tuned for the given profile.
 */
export function createPoolConfig(opts: PostgresPoolOptions): PoolConfig {
  const base: PoolConfig = {
    connectionString: opts.connectionString,
    ssl: { rejectUnauthorized: false },
    // Always set statement_timeout to prevent runaway queries
    statement_timeout: 30_000,
  };

  if (opts.profile === 'tuned') {
    return {
      ...base,
      max: opts.maxConnections ?? 50,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    };
  }

  // default profile
  return {
    ...base,
    max: opts.maxConnections ?? 20,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  };
}
