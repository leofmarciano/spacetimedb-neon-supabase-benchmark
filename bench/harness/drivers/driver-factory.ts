// ============================================================================
// Driver factory — returns the correct driver for a given platform/track
// ============================================================================

import type { BenchDriver, DriverConfig } from './base-driver.js';
import type { Provider, Track, Profile, PlatformConfig } from '../../config/types.js';
import { resolveConnectionString, requireEnv } from '../../config/loader.js';
import { PostgresDriver } from './postgres/driver.js';
import { SpacetimeDbDriver } from './spacetimedb/driver.js';

/**
 * Creates the appropriate driver for the given platform, track, and profile.
 */
export function createDriver(
  platform: PlatformConfig,
  track: Track,
  profile: Profile,
): BenchDriver {
  const provider = platform.provider;

  // Validate track compatibility
  if (!platform.supported_tracks.includes(track)) {
    throw new Error(
      `Platform "${provider}" does not support track "${track}". ` +
      `Supported: ${platform.supported_tracks.join(', ')}`
    );
  }

  switch (provider) {
    case 'neon':
    case 'supabase': {
      if (track === 'integrated') {
        throw new Error(
          `Postgres-based platform "${provider}" cannot run in integrated track. Use db_only.`
        );
      }
      const connectionString = resolveConnectionString(platform, profile === 'default');
      const config: DriverConfig = {
        connectionString,
        poolSize: profile === 'tuned' ? 50 : 20,
      };
      return new PostgresDriver(provider, config, profile);
    }

    case 'spacetimedb': {
      if (track === 'db_only') {
        throw new Error(
          'SpacetimeDB runs in integrated track only. Use --track integrated.'
        );
      }
      const uri = requireEnv(platform.connection.uri_env_var || 'SPACETIMEDB_URI');
      const moduleName = requireEnv(platform.connection.module_name_env_var || 'SPACETIMEDB_MODULE_NAME');
      return new SpacetimeDbDriver({ uri, moduleName });
    }

    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}
