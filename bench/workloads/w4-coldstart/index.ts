// ============================================================================
// W4: Cold Start & Burst Workload
// ============================================================================

import type { Workload, WorkloadContext } from '../base-workload.js';
import type { WorkloadConfig } from '../../config/types.js';
import type { Operation } from '../../harness/drivers/base-driver.js';
import type { BenchDriver } from '../../harness/drivers/base-driver.js';
import { ZipfSampler } from '../../scripts/seed/zipf.js';

type W4OpType = 'getItem' | 'listInventory' | 'addToCart';

interface WeightedOp {
  type: W4OpType;
  cumulativeWeight: number;
}

/**
 * W4 workload: Cold start and burst.
 *
 * Special lifecycle:
 * 1. Idle phase (10 min, no traffic) — allows Neon to scale to zero
 * 2. Burst phase — instant ramp to max connections and ops/sec
 *
 * Measures:
 * - Time to first successful op after idle
 * - Time to p95 stabilization
 * - Error rate during burst
 * - Reconnection count and timeouts
 */
export class W4ColdstartWorkload implements Workload {
  readonly name = 'W4_coldstart_burst';
  private weightedOps: WeightedOp[] = [];
  private context!: WorkloadContext;
  private zipf!: ZipfSampler;

  configure(config: WorkloadConfig, context: WorkloadContext): void {
    this.context = context;
    this.zipf = new ZipfSampler(context.itemCount);

    let cumulative = 0;
    this.weightedOps = [];
    for (const [opType, weight] of Object.entries(config.mix)) {
      cumulative += weight;
      this.weightedOps.push({
        type: opType as W4OpType,
        cumulativeWeight: cumulative,
      });
    }
    for (const op of this.weightedOps) {
      op.cumulativeWeight /= cumulative;
    }
  }

  generateOperation(random: number): Operation {
    const paramRandom = Math.abs(Math.sin(random * 54321 + 0.1)) % 1;

    let selectedType: W4OpType = 'getItem';
    for (const op of this.weightedOps) {
      if (random < op.cumulativeWeight) {
        selectedType = op.type;
        break;
      }
    }

    switch (selectedType) {
      case 'getItem':
        return {
          type: 'getItem',
          params: { itemId: this.zipf.sample(paramRandom) },
        };
      case 'listInventory': {
        const maxPage = Math.ceil(this.context.itemCount / this.context.pageSize);
        return {
          type: 'listInventory',
          params: {
            page: Math.floor(paramRandom * maxPage) + 1,
            pageSize: this.context.pageSize,
          },
        };
      }
      case 'addToCart': {
        const userId = Math.floor(paramRandom * this.context.userCount) + 1;
        return {
          type: 'addToCart',
          params: {
            userId,
            itemId: this.zipf.sample(Math.abs(Math.sin(paramRandom * 12345))),
            quantity: 1,
          },
        };
      }
      default:
        throw new Error(`Unknown W4 operation: ${selectedType}`);
    }
  }

  async validateInvariants(_driver: BenchDriver): Promise<string[]> {
    return [];
  }
}
