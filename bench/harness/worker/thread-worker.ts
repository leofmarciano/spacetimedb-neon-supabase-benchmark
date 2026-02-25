// ============================================================================
// Thread worker — runs inside a worker_thread for parallel load generation
// ============================================================================

import { parentPort, workerData } from 'node:worker_threads';
import seedrandom from 'seedrandom';
import type { WorkerConfig, WorkerToMainMessage } from './worker-protocol.js';
import type { OperationResult, WorkloadConfig } from '../../config/types.js';
import { RateLimiter } from './rate-limiter.js';
import { RampController } from './ramp-controller.js';
import { createWorkload } from '../../workloads/workload-factory.js';
import { createDriver } from '../drivers/driver-factory.js';
import { loadEnv, getPlatform } from '../../config/loader.js';
import type { WorkloadId, Provider, Track, Profile, Scale } from '../../config/types.js';
import { getScaleCounts } from '../../scripts/seed/generators.js';

if (!parentPort) {
  throw new Error('thread-worker must be run inside a worker_thread');
}

const config = workerData as WorkerConfig;
const port = parentPort;

async function run() {
  loadEnv();

  const workloadConfig: WorkloadConfig = JSON.parse(config.workloadConfig);
  const platform = getPlatform(config.platformProvider as Provider);
  const driver = createDriver(platform, config.track as Track, config.profile as Profile);
  const workload = createWorkload(config.workloadId as WorkloadId);

  const counts = getScaleCounts(config.scale as Scale);
  workload.configure(workloadConfig, {
    itemCount: counts.items,
    userCount: counts.users,
    pageSize: (workloadConfig.payload as Record<string, unknown>)?.page_size as number ?? 20,
  });

  await driver.connect();

  const rng = seedrandom(config.seed) as unknown as () => number;
  const rateLimiter = new RateLimiter(config.targetOpsPerSec);
  const rampController = new RampController(
    config.targetOpsPerSec,
    workloadConfig.duration,
    workloadConfig.ramp_pattern || 'linear',
  );

  const totalDurationMs = rampController.getTotalDurationSec() * 1000;
  const startTime = performance.now();
  let totalOps = 0;
  const batchBuffer: OperationResult[] = [];
  const BATCH_SIZE = 100;

  while (true) {
    const now = performance.now();
    const elapsedMs = now - startTime;
    if (elapsedMs >= totalDurationMs) break;

    // Update rate
    const elapsedSec = elapsedMs / 1000;
    rateLimiter.setRate(rampController.getTargetRate(elapsedSec));

    await rateLimiter.acquire();

    const random = rng();
    const op = workload.generateOperation(random);
    const result = await driver.execute(op);
    totalOps++;

    if (rampController.isMeasured(elapsedSec)) {
      batchBuffer.push(result);
      if (batchBuffer.length >= BATCH_SIZE) {
        const msg: WorkerToMainMessage = {
          type: 'metrics_batch',
          workerId: config.workerId,
          results: batchBuffer.splice(0),
        };
        port.postMessage(msg);
      }
    }
  }

  // Flush remaining
  if (batchBuffer.length > 0) {
    const msg: WorkerToMainMessage = {
      type: 'metrics_batch',
      workerId: config.workerId,
      results: batchBuffer,
    };
    port.postMessage(msg);
  }

  await driver.disconnect();

  const doneMsg: WorkerToMainMessage = {
    type: 'done',
    workerId: config.workerId,
    totalOps,
  };
  port.postMessage(doneMsg);
}

run().catch((err) => {
  const errMsg: WorkerToMainMessage = {
    type: 'error',
    workerId: config.workerId,
    error: err instanceof Error ? err.message : String(err),
  };
  port.postMessage(errMsg);
});
