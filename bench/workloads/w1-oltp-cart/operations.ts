// ============================================================================
// W1 operation definitions and parameter generators
// ============================================================================

import type { Operation } from '../../harness/drivers/base-driver.js';
import type { WorkloadContext } from '../base-workload.js';
import { ZipfSampler } from '../../scripts/seed/zipf.js';

export type W1OpType = 'getItem' | 'listInventory' | 'addToCart' | 'checkout';

/**
 * Generates W1 operations with proper distributions.
 */
export class W1OperationGenerator {
  private zipf: ZipfSampler;
  private context: WorkloadContext;

  constructor(context: WorkloadContext) {
    this.context = context;
    this.zipf = new ZipfSampler(context.itemCount, 1.07);
  }

  /**
   * Generate an operation of the given type using the random value for parameter selection.
   */
  generate(type: W1OpType, random: number): Operation {
    switch (type) {
      case 'getItem':
        return {
          type: 'getItem',
          params: {
            itemId: this.zipf.sample(random),
          },
        };

      case 'listInventory': {
        const maxPage = Math.ceil(this.context.itemCount / this.context.pageSize);
        const page = Math.floor(random * maxPage) + 1;
        return {
          type: 'listInventory',
          params: {
            page,
            pageSize: this.context.pageSize,
          },
        };
      }

      case 'addToCart': {
        const userId = Math.floor(random * this.context.userCount) + 1;
        const itemId = this.zipf.sample(Math.abs(Math.sin(random * 12345)));
        return {
          type: 'addToCart',
          params: {
            userId,
            itemId,
            quantity: 1,
          },
        };
      }

      case 'checkout': {
        const userId = Math.floor(random * this.context.userCount) + 1;
        return {
          type: 'checkout',
          params: { userId },
        };
      }

      default:
        throw new Error(`Unknown W1 operation: ${type}`);
    }
  }
}
