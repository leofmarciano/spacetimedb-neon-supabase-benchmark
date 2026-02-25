// ============================================================================
// Run orchestrator — state machine for benchmark execution
// ============================================================================

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunContext } from './run-context.js';
import { runPreflight } from './preflight.js';
import { LocalWorker } from './worker/local-worker.js';
import { getScaleCounts } from '../scripts/seed/generators.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Executes the full benchmark lifecycle for a single run:
 * preflight → setup → seed → warmup/ramp/steady/cooldown → report
 */
export async function executeRun(ctx: RunContext): Promise<void> {
  const { driver, platform, workloadConfig, options, collector, artifacts, metadata } = ctx;

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Run ${metadata.run_id}`);
  console.log(`  Platform: ${options.platform} | Track: ${options.track} | Profile: ${options.profile}`);
  console.log(`  Workload: ${options.workload} | Scale: ${options.scale}`);
  console.log(`  Repetition: ${metadata.repetition}/${metadata.total_repetitions}`);
  console.log(`${'='.repeat(60)}\n`);

  // Phase 1: Preflight
  console.log('[Phase 1/6] Preflight');
  const rttBaseline = await runPreflight(driver, platform, options.workload, options.scale);
  artifacts.writeRTTBaseline(rttBaseline);

  // Phase 2: Setup (schema)
  console.log('\n[Phase 2/6] Setup (schema)');
  await applySchemas(ctx);

  // Phase 3: Seed (skip if already seeded at correct scale)
  console.log('\n[Phase 3/6] Seed');
  console.log(`  Dataset at scale ${options.scale} already validated by preflight.`);

  // Phase 4: Write run metadata and config snapshot
  console.log('\n[Phase 4/6] Recording metadata');
  artifacts.writeRunMeta(metadata);
  artifacts.writeConfigSnapshot(ctx.getConfigSnapshot());

  // Phase 5: Execute workload
  console.log('\n[Phase 5/6] Executing workload');
  const counts = getScaleCounts(options.scale);
  ctx.workload.configure(workloadConfig, {
    itemCount: counts.items,
    userCount: counts.users,
    pageSize: (workloadConfig.payload as Record<string, unknown>)?.page_size as number ?? 20,
  });

  const worker = new LocalWorker({
    driver,
    workload: ctx.workload,
    collector,
    workloadConfig,
    seed: `${metadata.run_id}-worker-0`,
  });

  const totalSec = (
    workloadConfig.duration.warmup_sec +
    workloadConfig.duration.ramp_up_sec +
    workloadConfig.duration.steady_state_sec +
    workloadConfig.duration.ramp_down_sec +
    workloadConfig.duration.cooldown_sec
  );
  console.log(`  Total duration: ${totalSec}s (warmup: ${workloadConfig.duration.warmup_sec}s, steady: ${workloadConfig.duration.steady_state_sec}s)`);
  console.log(`  Target: ${workloadConfig.concurrency.target_ops_per_sec} ops/s`);
  console.log('  Running...');

  await worker.run();

  // Phase 6: Collect and report
  console.log('\n[Phase 6/6] Generating report');
  const summary = collector.summarize(workloadConfig.slo);

  artifacts.writeLatencyHistogram(collector.getHistogram());
  artifacts.writeTimeseries(collector.getTimeseries());
  artifacts.writeErrors(collector.getErrors());
  artifacts.writeMetricsSummary(summary);
  artifacts.writeSummary(metadata, summary, workloadConfig.slo);

  // Print summary to console
  console.log('\n--- Results ---');
  console.log(`  Throughput: ${summary.throughput_ops_per_sec.toFixed(1)} ops/s`);
  console.log(`  Latency p50=${summary.latency.p50_ms.toFixed(2)}ms p95=${summary.latency.p95_ms.toFixed(2)}ms p99=${summary.latency.p99_ms.toFixed(2)}ms p99.9=${summary.latency.p999_ms.toFixed(2)}ms`);
  console.log(`  Error rate: ${summary.error_rate_pct.toFixed(4)}%`);
  console.log(`  SLO: ${summary.slo_pass ? 'PASS' : 'FAIL'}`);
  console.log(`  Artifacts: ${artifacts.getRunDir()}`);
}

/**
 * Apply schema SQL files for the workload.
 */
async function applySchemas(ctx: RunContext): Promise<void> {
  if (ctx.options.track === 'integrated' && ctx.options.platform === 'spacetimedb') {
    console.log('  SpacetimeDB: schema is defined in the module. Skipping SQL setup.');
    return;
  }

  const schemasDir = resolve(__dirname, '../schemas/postgres');

  // Always apply common schema
  const commonSQL = readFileSync(resolve(schemasDir, 'common.sql'), 'utf-8');
  await ctx.driver.setup(commonSQL);
  console.log('  Applied common.sql');

  // Apply workload-specific schema
  const schemaFiles: Record<string, string> = {
    W1: '001_w1_oltp_cart.sql',
    W2: '002_w2_feed.sql',
    W3: '003_w3_realtime.sql',
  };

  const schemaFile = schemaFiles[ctx.options.workload];
  if (schemaFile) {
    const sql = readFileSync(resolve(schemasDir, schemaFile), 'utf-8');
    await ctx.driver.setup(sql);
    console.log(`  Applied ${schemaFile}`);
  }
}
