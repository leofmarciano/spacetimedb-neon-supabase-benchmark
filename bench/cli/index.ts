#!/usr/bin/env node
// ============================================================================
// bench CLI — benchmark harness controller
// ============================================================================

import { Command } from 'commander';
import { resolve } from 'node:path';
import { runCommand } from './run-command.js';
import type { Provider, Track, Profile, WorkloadId, Scale } from '../config/types.js';
import { compareCommand } from './compare-command.js';

const program = new Command();

program
  .name('bench')
  .description('Benchmark harness for SpacetimeDB vs Neon vs Supabase')
  .version('0.1.0');

program
  .command('run')
  .description('Execute a benchmark run')
  .requiredOption('--platform <provider>', 'Platform: neon | supabase | spacetimedb')
  .requiredOption('--track <track>', 'Track: db_only | integrated')
  .option('--profile <profile>', 'Profile: default | tuned', 'default')
  .requiredOption('--workload <workload>', 'Workload: W1 | W2 | W3 | W4')
  .option('--scale <scale>', 'Dataset scale: 100k | 1M | 10M', '100k')
  .option('--repeat <n>', 'Number of repetitions', '1')
  .option('--workers <n>', 'Number of local workers', '1')
  .option('--output-dir <dir>', 'Artifacts output directory', resolve('bench/artifacts/runs'))
  .option('--parity-mode <mode>', 'Parity mode: cost | capacity')
  .action(async (opts) => {
    try {
      await runCommand({
        platform: opts.platform as Provider,
        track: opts.track as Track,
        profile: (opts.profile || 'default') as Profile,
        workload: opts.workload as WorkloadId,
        scale: (opts.scale || '100k') as Scale,
        repeat: parseInt(opts.repeat || '1', 10),
        workers: parseInt(opts.workers || '1', 10),
        outputDir: opts.outputDir,
        parityMode: opts.parityMode,
      });
    } catch (err) {
      console.error('\nBenchmark failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
  });

program
  .command('seed')
  .description('Seed the database with deterministic data')
  .requiredOption('--platform <provider>', 'Platform: neon | supabase | spacetimedb')
  .option('--scale <scale>', 'Dataset scale: 100k | 1M | 10M', '100k')
  .option('--skip-if-seeded', 'Skip if already seeded at the correct scale')
  .action(async (opts) => {
    try {
      const { loadEnv, getPlatform, resolveConnectionString } = await import('../config/loader.js');
      loadEnv();
      const platform = getPlatform(opts.platform as Provider);

      if (platform.provider === 'spacetimedb') {
        console.log('SpacetimeDB seeding not yet implemented. Coming in Phase 2.');
        return;
      }

      const connStr = resolveConnectionString(platform, false); // Use direct connection for seeding
      const { seedPostgres } = await import('../scripts/seed/seed-postgres.js');
      await seedPostgres(connStr, opts.scale as Scale, { skipIfSeeded: opts.skipIfSeeded });
    } catch (err) {
      console.error('Seeding failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
  });

program
  .command('compare')
  .description('Compare results across platforms')
  .requiredOption('--workload <workload>', 'Workload: W1 | W2 | W3 | W4')
  .option('--scale <scale>', 'Dataset scale: 100k | 1M | 10M', '100k')
  .option('--input-dir <dir>', 'Artifacts input directory', resolve('bench/artifacts/runs'))
  .action(async (opts) => {
    try {
      const { loadEnv } = await import('../config/loader.js');
      loadEnv();
      await compareCommand({
        workload: opts.workload as WorkloadId,
        scale: (opts.scale || '100k') as Scale,
        inputDir: opts.inputDir,
      });
    } catch (err) {
      console.error('Compare failed:', err instanceof Error ? err.message : err);
      process.exit(1);
    }
  });

program.parse();
