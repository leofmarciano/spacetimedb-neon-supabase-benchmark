// ============================================================================
// Run context — holds all state for a single benchmark run
// ============================================================================

import { nanoid } from 'nanoid';
import type {
  RunMetadata,
  BenchmarkOptions,
  PlatformConfig,
  WorkloadConfig,
  ConfigSnapshot,
} from '../config/types.js';
import type { BenchDriver } from './drivers/base-driver.js';
import type { Workload } from '../workloads/base-workload.js';
import { MetricsCollector } from './metrics/collector.js';
import { ArtifactWriter } from './artifacts/writer.js';

/**
 * RunContext bundles everything needed for a single benchmark run repetition.
 * Passed to every phase of the orchestrator.
 */
export class RunContext {
  readonly runId: string;
  readonly metadata: RunMetadata;
  readonly options: BenchmarkOptions;
  readonly platform: PlatformConfig;
  readonly workloadConfig: WorkloadConfig;
  readonly driver: BenchDriver;
  readonly workload: Workload;
  readonly collector: MetricsCollector;
  readonly artifacts: ArtifactWriter;

  constructor(
    options: BenchmarkOptions,
    platform: PlatformConfig,
    workloadConfig: WorkloadConfig,
    driver: BenchDriver,
    workload: Workload,
    repetition: number,
  ) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    this.runId = `${timestamp}_${nanoid(8)}`;
    this.options = options;
    this.platform = platform;
    this.workloadConfig = workloadConfig;
    this.driver = driver;
    this.workload = workload;
    this.collector = new MetricsCollector();
    this.artifacts = new ArtifactWriter(options.outputDir, this.runId);

    this.metadata = {
      run_id: this.runId,
      timestamp: new Date().toISOString(),
      platform: options.platform,
      track: options.track,
      profile: options.profile,
      workload: options.workload,
      scale: options.scale,
      repetition,
      total_repetitions: options.repeat,
      parity_mode: options.parityMode,
    };
  }

  /** Generate a config snapshot for artifact storage. */
  getConfigSnapshot(): ConfigSnapshot {
    return {
      platform: this.platform,
      workload: this.workloadConfig,
      profile: this.options.profile,
      track: this.options.track,
      scale: this.options.scale,
      env_vars_present: Object.keys(process.env)
        .filter((k) => k.startsWith('NEON_') || k.startsWith('SUPABASE_') || k.startsWith('SPACETIMEDB_') || k.startsWith('BENCH_'))
        .sort(),
    };
  }
}
