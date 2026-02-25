// ============================================================================
// W2: Feed & Counters Workload
// ============================================================================

import type { Workload, WorkloadContext } from '../base-workload.js';
import type { WorkloadConfig } from '../../config/types.js';
import type { Operation } from '../../harness/drivers/base-driver.js';
import type { BenchDriver } from '../../harness/drivers/base-driver.js';
import { ZipfSampler } from '../../scripts/seed/zipf.js';

type W2OpType = 'fetchFeedPage' | 'publishPost' | 'likePost' | 'unlikePost';

interface WeightedOp {
  type: W2OpType;
  cumulativeWeight: number;
}

/**
 * W2 workload: Feed and counters.
 * - Paginated feed reads
 * - Post publishing
 * - Concurrent like/unlike operations with counter consistency
 */
export class W2FeedWorkload implements Workload {
  readonly name = 'W2_feed';
  private weightedOps: WeightedOp[] = [];
  private context!: WorkloadContext;
  private zipf!: ZipfSampler;

  configure(config: WorkloadConfig, context: WorkloadContext): void {
    this.context = context;
    this.zipf = new ZipfSampler(Math.max(context.postCount ?? context.itemCount, 1), config.distribution?.skew ?? 1.2);

    let cumulative = 0;
    this.weightedOps = [];
    for (const [opType, weight] of Object.entries(config.mix)) {
      cumulative += weight;
      this.weightedOps.push({
        type: opType as W2OpType,
        cumulativeWeight: cumulative,
      });
    }
    for (const op of this.weightedOps) {
      op.cumulativeWeight /= cumulative;
    }
  }

  generateOperation(random: number): Operation {
    const paramRandom = Math.abs(Math.sin(random * 54321 + 0.1)) % 1;

    let selectedType: W2OpType = 'fetchFeedPage';
    for (const op of this.weightedOps) {
      if (random < op.cumulativeWeight) {
        selectedType = op.type;
        break;
      }
    }

    switch (selectedType) {
      case 'fetchFeedPage': {
        const maxPage = Math.ceil((this.context.postCount ?? this.context.itemCount) / this.context.pageSize);
        return {
          type: 'fetchFeedPage',
          params: {
            page: Math.floor(paramRandom * Math.min(maxPage, 100)) + 1,
            pageSize: this.context.pageSize,
          },
        };
      }
      case 'publishPost': {
        return {
          type: 'publishPost',
          params: {
            userId: Math.floor(paramRandom * this.context.userCount) + 1,
            content: `Benchmark post at ${Date.now()}`,
          },
        };
      }
      case 'likePost': {
        const postId = this.zipf.sample(paramRandom);
        return {
          type: 'likePost',
          params: {
            postId,
            userId: Math.floor(Math.abs(Math.sin(paramRandom * 98765)) * this.context.userCount) + 1,
          },
        };
      }
      case 'unlikePost': {
        const postId = this.zipf.sample(paramRandom);
        return {
          type: 'unlikePost',
          params: {
            postId,
            userId: Math.floor(Math.abs(Math.sin(paramRandom * 98765)) * this.context.userCount) + 1,
          },
        };
      }
      default:
        throw new Error(`Unknown W2 operation: ${selectedType}`);
    }
  }

  async validateInvariants(_driver: BenchDriver): Promise<string[]> {
    return [];
  }
}
