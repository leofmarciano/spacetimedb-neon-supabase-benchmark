#!/usr/bin/env node
// ============================================================================
// Validates .env completeness and connectivity
// ============================================================================

import { loadEnv, loadPlatforms } from '../../config/loader.js';

const REQUIRED_VARS: Record<string, string[]> = {
  neon: ['NEON_CONNECTION_STRING'],
  supabase: ['SUPABASE_CONNECTION_STRING'],
  spacetimedb: ['SPACETIMEDB_URI', 'SPACETIMEDB_MODULE_NAME'],
};

async function main() {
  loadEnv();
  const platforms = loadPlatforms();
  let hasErrors = false;

  console.log('Validating environment configuration...\n');

  for (const [name, platform] of Object.entries(platforms)) {
    console.log(`Platform: ${name}`);
    const required = REQUIRED_VARS[platform.provider] ?? [];

    for (const envVar of required) {
      const value = process.env[envVar];
      if (!value) {
        console.log(`  MISSING: ${envVar}`);
        hasErrors = true;
      } else {
        console.log(`  OK: ${envVar} (set)`);
      }
    }
    console.log('');
  }

  // Check global vars
  const globalVars = ['APPSERVER_PORT'];
  console.log('Global:');
  for (const envVar of globalVars) {
    const value = process.env[envVar];
    console.log(`  ${value ? 'OK' : 'OPTIONAL'}: ${envVar} ${value ? '(set)' : '(using default)'}`);
  }

  if (hasErrors) {
    console.log('\nSome required environment variables are missing.');
    console.log('Copy .env.example to .env and fill in your values.');
    process.exit(1);
  } else {
    console.log('\nAll required environment variables are set.');
  }
}

main().catch(console.error);
