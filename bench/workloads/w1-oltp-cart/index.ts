// ============================================================================
// W1: OLTP Cart & Inventory Workload
// ============================================================================

import type { Workload, WorkloadContext } from '../base-workload.js';
import type { WorkloadConfig } from '../../config/types.js';
import type { Operation } from '../../harness/drivers/base-driver.js';
import type { BenchDriver } from '../../harness/drivers/base-driver.js';
import { W1OperationGenerator, type W1OpType } from './operations.js';

interface WeightedOp {
  type: W1OpType;
  cumulativeWeight: number;
}

/**
 * W1 workload: OLTP shopping cart with hot keys.
 * - 80% reads, 20% writes
 * - Hot keys via Zipf distribution (1% items get ~30% of accesses)
 * - Short transactions with real contention
 */
export class W1OltpCartWorkload implements Workload {
  readonly name = 'W1_oltp_cart';
  private opGenerator!: W1OperationGenerator;
  private weightedOps: WeightedOp[] = [];

  configure(config: WorkloadConfig, context: WorkloadContext): void {
    this.opGenerator = new W1OperationGenerator(context);

    // Build cumulative weight table from mix
    let cumulative = 0;
    this.weightedOps = [];
    for (const [opType, weight] of Object.entries(config.mix)) {
      cumulative += weight;
      this.weightedOps.push({
        type: opType as W1OpType,
        cumulativeWeight: cumulative,
      });
    }

    // Normalize to 0-1 range
    for (const op of this.weightedOps) {
      op.cumulativeWeight /= cumulative;
    }
  }

  generateOperation(random: number): Operation {
    // Use the first part of random for op selection, second for param generation
    const opRandom = random;
    const paramRandom = Math.abs(Math.sin(random * 54321 + 0.1)) % 1;

    // Select operation type based on weighted mix
    let selectedType: W1OpType = 'getItem';
    for (const op of this.weightedOps) {
      if (opRandom < op.cumulativeWeight) {
        selectedType = op.type;
        break;
      }
    }

    return this.opGenerator.generate(selectedType, paramRandom);
  }

  async validateInvariants(_driver: BenchDriver): Promise<string[]> {
    // Simplified for now — full validation in invariants.ts
    return [];
  }
}
