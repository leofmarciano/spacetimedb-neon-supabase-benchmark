// ============================================================================
// `bench run` command implementation
// ============================================================================

import type { BenchmarkOptions } from '../config/types.js';
import { loadEnv, getPlatform, getWorkload } from '../config/loader.js';
import { createDriver } from '../harness/drivers/driver-factory.js';
import { createWorkload } from '../workloads/workload-factory.js';
import { RunContext } from '../harness/run-context.js';
import { executeRun } from '../harness/orchestrator.js';

/**
 * Executes the `bench run` command with the given options.
 * Orchestrates N repetitions of the benchmark.
 */
export async function runCommand(options: BenchmarkOptions): Promise<void> {
  // Load environment
  loadEnv();

  // Resolve configs
  const platform = getPlatform(options.platform);
  const workloadConfig = getWorkload(options.workload);

  console.log('Benchmark Configuration:');
  console.log(`  Platform: ${options.platform}`);
  console.log(`  Track: ${options.track}`);
  console.log(`  Profile: ${options.profile}`);
  console.log(`  Workload: ${options.workload} (${workloadConfig.name})`);
  console.log(`  Scale: ${options.scale}`);
  console.log(`  Repetitions: ${options.repeat}`);
  console.log(`  Output: ${options.outputDir}`);
  console.log('');

  // Create driver (reuse across repetitions)
  const driver = createDriver(platform, options.track, options.profile);
  await driver.connect();

  try {
    for (let rep = 1; rep <= options.repeat; rep++) {
      const workload = createWorkload(options.workload);

      const ctx = new RunContext(
        options,
        platform,
        workloadConfig,
        driver,
        workload,
        rep,
      );

      await executeRun(ctx);

      // Brief pause between repetitions
      if (rep < options.repeat) {
        console.log('\nPausing 5s between repetitions...\n');
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }

    console.log(`\nAll ${options.repeat} repetition(s) complete.`);
  } finally {
    await driver.disconnect();
  }
}
