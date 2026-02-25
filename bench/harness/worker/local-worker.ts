// ============================================================================
// Local worker — single-process load generator with concurrent operations
// ============================================================================

import seedrandom, { type PRNG } from 'seedrandom';
import type { BenchDriver } from '../drivers/base-driver.js';
import type { Workload } from '../../workloads/base-workload.js';
import type { MetricsCollector } from '../metrics/collector.js';
import { RateLimiter } from './rate-limiter.js';
import { RampController } from './ramp-controller.js';
import type { WorkloadConfig } from '../../config/types.js';

export interface LocalWorkerConfig {
  driver: BenchDriver;
  workload: Workload;
  collector: MetricsCollector;
  workloadConfig: WorkloadConfig;
  seed: string;
}

/**
 * Runs the benchmark load generation loop in the current process.
 * Fires operations concurrently (up to `connections` in-flight at once)
 * so that network latency doesn't bottleneck throughput.
 */
export class LocalWorker {
  private config: LocalWorkerConfig;
  private running = false;
  private rng: () => number;
  private rateLimiter: RateLimiter;
  private rampController: RampController;
  private startTime = 0;

  constructor(config: LocalWorkerConfig) {
    this.config = config;
    this.rng = seedrandom(config.seed) as unknown as () => number;

    const { concurrency, duration, ramp_pattern } = config.workloadConfig;
    this.rateLimiter = new RateLimiter(concurrency.target_ops_per_sec);
    this.rampController = new RampController(
      concurrency.target_ops_per_sec,
      duration,
      ramp_pattern || 'linear',
    );
  }

  /**
   * Start the load generation loop. Runs until the configured duration
   * elapses or stop() is called. Launches N concurrent "lanes" that each
   * independently acquire rate tokens and fire operations.
   */
  async run(): Promise<void> {
    this.running = true;
    this.startTime = performance.now();
    const totalDurationMs = this.rampController.getTotalDurationSec() * 1000;
    const concurrency = this.config.workloadConfig.concurrency.connections;

    this.config.collector.start();

    // Background task: update rate limiter every 100ms
    const rateUpdater = setInterval(() => {
      const elapsedSec = (performance.now() - this.startTime) / 1000;
      const targetRate = this.rampController.getTargetRate(elapsedSec);
      this.rateLimiter.setRate(targetRate);
    }, 100);

    // Launch N concurrent lanes
    const lanes = Array.from({ length: concurrency }, (_, i) =>
      this.runLane(i, totalDurationMs)
    );

    await Promise.all(lanes);

    clearInterval(rateUpdater);
    this.config.collector.stop();
  }

  /**
   * A single concurrent lane — loops: acquire token → fire op → record result.
   */
  private async runLane(_laneId: number, totalDurationMs: number): Promise<void> {
    while (this.running) {
      const elapsedMs = performance.now() - this.startTime;
      if (elapsedMs >= totalDurationMs) break;

      // Wait for rate limiter (shared across all lanes)
      await this.rateLimiter.acquire();
      if (!this.running) break;

      // Generate and execute operation
      const random = this.rng();
      const op = this.config.workload.generateOperation(random);
      const result = await this.config.driver.execute(op);

      // Only record metrics during the measured window
      const elapsedSec = (performance.now() - this.startTime) / 1000;
      if (this.rampController.isMeasured(elapsedSec)) {
        this.config.collector.record(result);
      }
    }
  }

  /** Stop the load generation loop gracefully. */
  stop(): void {
    this.running = false;
  }

  /** Get elapsed time in seconds since start. */
  getElapsedSec(): number {
    return (performance.now() - this.startTime) / 1000;
  }
}
