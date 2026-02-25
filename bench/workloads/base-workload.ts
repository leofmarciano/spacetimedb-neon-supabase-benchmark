// ============================================================================
// Abstract workload interface
// ============================================================================

import type { Operation } from '../harness/drivers/base-driver.js';
import type { BenchDriver } from '../harness/drivers/base-driver.js';
import type { WorkloadConfig } from '../config/types.js';

export interface WorkloadContext {
  itemCount: number;
  userCount: number;
  postCount?: number;
  pageSize: number;
}

/**
 * Workload defines the pattern of operations to execute.
 * Each workload generates operations according to its configured mix
 * and distribution, using a seeded RNG for reproducibility.
 */
export interface Workload {
  readonly name: string;

  /** Configure the workload with its JSON config and dataset dimensions. */
  configure(config: WorkloadConfig, context: WorkloadContext): void;

  /**
   * Generate the next operation to execute.
   * Must be deterministic given the same RNG seed sequence.
   * @param random A uniform random number in [0, 1)
   */
  generateOperation(random: number): Operation;

  /**
   * Validate post-run invariants (e.g., no negative stock).
   * Returns a list of violations, or empty if all invariants hold.
   */
  validateInvariants(driver: BenchDriver): Promise<string[]>;
}
