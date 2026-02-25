// ============================================================================
// Preflight validation — runs before every benchmark execution
// ============================================================================

import type { BenchDriver } from './drivers/base-driver.js';
import type { PlatformConfig, RTTBaseline, Scale, WorkloadId } from '../config/types.js';
import { getScaleCounts } from '../scripts/seed/generators.js';

/**
 * Runs all preflight checks and returns the RTT baseline.
 * Throws on any validation failure — the run must not proceed.
 */
export async function runPreflight(
  driver: BenchDriver,
  platform: PlatformConfig,
  workload: WorkloadId,
  scale: Scale,
): Promise<RTTBaseline> {
  console.log('Preflight checks starting...');

  // 1. Health check
  console.log('  [1/4] Health check...');
  const healthy = await driver.healthCheck();
  if (!healthy) {
    throw new Error(`Preflight FAILED: ${platform.provider} health check failed. Check connectivity.`);
  }
  console.log('        OK');

  // 2. RTT measurement (5 samples)
  console.log('  [2/4] Measuring RTT (5 samples)...');
  const rttSamples = await measureRTT(driver, 5);
  const sortedRTT = [...rttSamples].sort((a, b) => a - b);
  const medianRTT = sortedRTT[Math.floor(sortedRTT.length / 2)];
  const p99RTT = sortedRTT[Math.floor(sortedRTT.length * 0.99)];
  console.log(`        Median: ${medianRTT.toFixed(2)}ms, p99: ${p99RTT.toFixed(2)}ms`);

  if (medianRTT > 500) {
    console.warn(`  WARNING: High RTT (${medianRTT.toFixed(0)}ms). Results may be dominated by network latency.`);
  }

  // 3. Dataset validation
  console.log('  [3/4] Validating dataset...');
  const counts = getScaleCounts(scale);
  let datasetValid = true;

  try {
    const itemCount = await driver.getRowCount('items');
    const userCount = await driver.getRowCount('users');

    if (itemCount !== counts.items) {
      console.error(`        Items: expected ${counts.items}, found ${itemCount}`);
      datasetValid = false;
    }
    if (userCount !== counts.users) {
      console.error(`        Users: expected ${counts.users}, found ${userCount}`);
      datasetValid = false;
    }

    if (datasetValid) {
      console.log(`        OK (${itemCount} items, ${userCount} users)`);
    } else {
      throw new Error(
        `Preflight FAILED: Dataset mismatch for scale ${scale}. Run seeding first.`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Preflight FAILED')) throw err;
    throw new Error(
      `Preflight FAILED: Could not validate dataset. Tables may not exist. Run setup and seed first. Error: ${err}`
    );
  }

  // 4. Region inference (best-effort)
  console.log(`  [4/4] Platform: ${platform.provider}, region: ${platform.region}`);
  console.log('Preflight checks passed.');

  return {
    platform: platform.provider,
    endpoint: platform.region,
    samples: rttSamples,
    median_ms: medianRTT,
    p99_ms: p99RTT,
    measured_at: new Date().toISOString(),
  };
}

/**
 * Measures RTT to the database via simple SELECT 1 queries.
 */
async function measureRTT(driver: BenchDriver, samples: number): Promise<number[]> {
  const results: number[] = [];
  for (let i = 0; i < samples; i++) {
    const start = performance.now();
    await driver.healthCheck();
    results.push(performance.now() - start);
  }
  return results;
}
