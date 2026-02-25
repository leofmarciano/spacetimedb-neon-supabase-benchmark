// ============================================================================
// Configuration loader — validates JSON configs and loads .env
// ============================================================================

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import _Ajv from 'ajv';
import { config as loadDotenv } from 'dotenv';
import type {
  PlatformsConfig,
  WorkloadsConfig,
  PlatformConfig,
  WorkloadConfig,
  WorkloadId,
  Provider,
} from './types.js';

// Ajv CJS/ESM interop
const Ajv = _Ajv as unknown as typeof _Ajv.default;

const __dirname = dirname(fileURLToPath(import.meta.url));

const ajv = new Ajv({ allErrors: true, allowUnionTypes: true });

let platformsCache: PlatformsConfig | null = null;
let workloadsCache: WorkloadsConfig | null = null;

/**
 * Load .env file from project root. Safe to call multiple times.
 */
export function loadEnv(): void {
  const envPath = resolve(__dirname, '../../.env');
  loadDotenv({ path: envPath });
}

/**
 * Load and validate platforms.json.
 */
export function loadPlatforms(): PlatformsConfig {
  if (platformsCache) return platformsCache;

  const schemaPath = resolve(__dirname, 'platforms.schema.json');
  const dataPath = resolve(__dirname, 'platforms.json');

  const schema = JSON.parse(readFileSync(schemaPath, 'utf-8'));
  const data = JSON.parse(readFileSync(dataPath, 'utf-8'));

  const validate = ajv.compile(schema);
  if (!validate(data)) {
    const errors = validate.errors?.map((e: { instancePath: string; message?: string }) => `${e.instancePath} ${e.message}`).join('; ');
    throw new Error(`Invalid platforms.json: ${errors}`);
  }

  platformsCache = data as PlatformsConfig;
  return platformsCache;
}

/**
 * Load and validate workloads.json.
 */
export function loadWorkloads(): WorkloadsConfig {
  if (workloadsCache) return workloadsCache;

  const schemaPath = resolve(__dirname, 'workloads.schema.json');
  const dataPath = resolve(__dirname, 'workloads.json');

  const schema = JSON.parse(readFileSync(schemaPath, 'utf-8'));
  const data = JSON.parse(readFileSync(dataPath, 'utf-8'));

  const validate = ajv.compile(schema);
  if (!validate(data)) {
    const errors = validate.errors?.map((e: { instancePath: string; message?: string }) => `${e.instancePath} ${e.message}`).join('; ');
    throw new Error(`Invalid workloads.json: ${errors}`);
  }

  workloadsCache = data as WorkloadsConfig;
  return workloadsCache;
}

/**
 * Get a specific platform config. Throws if not found.
 */
export function getPlatform(provider: Provider): PlatformConfig {
  const platforms = loadPlatforms();
  const platform = platforms[provider];
  if (!platform) {
    throw new Error(`Platform "${provider}" not found in platforms.json. Available: ${Object.keys(platforms).join(', ')}`);
  }
  return platform;
}

/**
 * Get a specific workload config. Throws if not found.
 */
export function getWorkload(id: WorkloadId): WorkloadConfig {
  const workloads = loadWorkloads();
  const workload = workloads[id];
  if (!workload) {
    throw new Error(`Workload "${id}" not found in workloads.json. Available: ${Object.keys(workloads).join(', ')}`);
  }
  return workload;
}

/**
 * Resolve an env var name to its value. Throws if not set.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Required environment variable "${name}" is not set. Check your .env file.`);
  }
  return value;
}

/**
 * Resolve connection string for a platform from env vars.
 */
export function resolveConnectionString(platform: PlatformConfig, preferPooled: boolean = true): string {
  const conn = platform.connection;

  if (platform.provider === 'spacetimedb') {
    const uriVar = conn.uri_env_var;
    if (!uriVar) throw new Error('SpacetimeDB requires uri_env_var in connection config');
    return requireEnv(uriVar);
  }

  // Postgres-based platforms
  const envVar = preferPooled
    ? (conn.pooled_env_var || conn.direct_env_var)
    : (conn.direct_env_var || conn.pooled_env_var);

  if (!envVar) throw new Error(`No connection env var configured for ${platform.provider}`);
  return requireEnv(envVar);
}

/** Reset caches (for testing). */
export function resetCaches(): void {
  platformsCache = null;
  workloadsCache = null;
}
