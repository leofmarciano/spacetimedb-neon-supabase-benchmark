// ============================================================================
// SpacetimeDB module publish script
// ============================================================================

import { execSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, requireEnv } from '../../config/loader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MODULE_DIR = resolve(__dirname, '../../../spacetimedb-module');

/**
 * Build and publish the SpacetimeDB benchmark module.
 * Requires:
 * - Rust toolchain installed
 * - `spacetime` CLI installed
 * - SPACETIMEDB_MODULE_NAME env var set
 */
export async function publishModule(): Promise<void> {
  loadEnv();
  const moduleName = requireEnv('SPACETIMEDB_MODULE_NAME');

  console.log('Building SpacetimeDB module...');
  execSync('spacetime build', {
    cwd: MODULE_DIR,
    stdio: 'inherit',
  });

  console.log(`Publishing module as "${moduleName}"...`);
  execSync(`spacetime publish --delete-data "${moduleName}"`, {
    cwd: MODULE_DIR,
    stdio: 'inherit',
  });

  console.log('Module published successfully.');
}

// Allow running directly
const isMain = process.argv[1]?.endsWith('publish-module.ts') ||
               process.argv[1]?.endsWith('publish-module.js');
if (isMain) {
  publishModule().catch((err) => {
    console.error('Failed to publish module:', err);
    process.exit(1);
  });
}
