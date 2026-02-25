// ============================================================================
// Local worker — single-process load generator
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
 * Generates operations from the workload, executes them via the driver,
 * and records results in the metrics collector.
 *
 * Respects the ramp pattern and rate limit defined by the workload config.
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
   * elapses or stop() is called.
   */
  async run(): Promise<void> {
    this.running = true;
    this.startTime = performance.now();
    const totalDurationMs = this.rampController.getTotalDurationSec() * 1000;
    const rateUpdateIntervalMs = 100; // Update rate every 100ms
    let lastRateUpdate = this.startTime;

    this.config.collector.start();

    while (this.running) {
      const now = performance.now();
      const elapsedMs = now - this.startTime;

      // Check if we've exceeded total duration
      if (elapsedMs >= totalDurationMs) {
        break;
      }

      // Periodically update the rate limiter based on ramp position
      if (now - lastRateUpdate >= rateUpdateIntervalMs) {
        const elapsedSec = elapsedMs / 1000;
        const targetRate = this.rampController.getTargetRate(elapsedSec);
        this.rateLimiter.setRate(targetRate);
        lastRateUpdate = now;
      }

      // Wait for rate limiter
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

    this.config.collector.stop();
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
