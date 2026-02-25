// ============================================================================
// Worker pool — manages multiple worker_threads for parallel load generation
// ============================================================================

import { Worker } from 'node:worker_threads';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { WorkerConfig, WorkerToMainMessage } from './worker-protocol.js';
import type { MetricsCollector } from '../metrics/collector.js';
import type { PlatformConfig, WorkloadConfig, BenchmarkOptions } from '../../config/types.js';
import { resolveConnectionString } from '../../config/loader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKER_PATH = resolve(__dirname, 'thread-worker.ts');

export interface WorkerPoolConfig {
  count: number;
  options: BenchmarkOptions;
  platform: PlatformConfig;
  workloadConfig: WorkloadConfig;
  collector: MetricsCollector;
  runId: string;
}

/**
 * Manages N worker threads for distributed load generation.
 * Each worker runs its own driver, workload, and rate limiter.
 * Metrics are sent back via postMessage and aggregated centrally.
 */
export class WorkerPool {
  private workers: Worker[] = [];
  private config: WorkerPoolConfig;

  constructor(config: WorkerPoolConfig) {
    this.config = config;
  }

  /** Start all workers. Returns when all workers complete. */
  async run(): Promise<void> {
    const { count, options, platform, workloadConfig, collector, runId } = this.config;
    const ratePerWorker = Math.ceil(workloadConfig.concurrency.target_ops_per_sec / count);

    const connectionString = platform.provider !== 'spacetimedb'
      ? resolveConnectionString(platform, options.profile === 'default')
      : undefined;

    const promises: Promise<void>[] = [];

    for (let i = 0; i < count; i++) {
      const workerConfig: WorkerConfig = {
        type: 'config',
        workerId: i,
        seed: `${runId}-worker-${i}`,
        platformProvider: options.platform,
        connectionString,
        uri: platform.connection.uri_env_var ? process.env[platform.connection.uri_env_var] : undefined,
        moduleName: platform.connection.module_name_env_var ? process.env[platform.connection.module_name_env_var] : undefined,
        track: options.track,
        profile: options.profile,
        workloadId: options.workload,
        workloadConfig: JSON.stringify(workloadConfig),
        scale: options.scale,
        targetOpsPerSec: ratePerWorker,
      };

      const worker = new Worker(WORKER_PATH, {
        workerData: workerConfig,
        execArgv: ['--import', 'tsx'],
      });

      this.workers.push(worker);

      const promise = new Promise<void>((resolvePromise, rejectPromise) => {
        worker.on('message', (msg: WorkerToMainMessage) => {
          switch (msg.type) {
            case 'metrics_batch':
              for (const result of msg.results) {
                collector.record(result);
              }
              break;
            case 'done':
              console.log(`  Worker ${msg.workerId} completed: ${msg.totalOps} ops`);
              resolvePromise();
              break;
            case 'error':
              console.error(`  Worker ${msg.workerId} error: ${msg.error}`);
              rejectPromise(new Error(msg.error));
              break;
          }
        });

        worker.on('error', (err) => {
          console.error(`  Worker ${i} thread error:`, err.message);
          rejectPromise(err);
        });

        worker.on('exit', (code) => {
          if (code !== 0) {
            rejectPromise(new Error(`Worker ${i} exited with code ${code}`));
          }
        });
      });

      promises.push(promise);
    }

    collector.start();
    await Promise.all(promises);
    collector.stop();

    this.workers = [];
  }

  /** Stop all workers gracefully. */
  async stop(): Promise<void> {
    for (const worker of this.workers) {
      await worker.terminate();
    }
    this.workers = [];
  }
}
