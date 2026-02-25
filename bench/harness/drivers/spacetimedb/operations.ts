// ============================================================================
// SpacetimeDB operation mapping
// ============================================================================

import type { Operation } from '../base-driver.js';

export interface ReducerCall {
  reducerName: string;
  args: unknown[];
}

/**
 * Maps generic benchmark operations to SpacetimeDB reducer calls.
 */
export function operationToReducerCall(op: Operation): ReducerCall {
  switch (op.type) {
    case 'getItem':
      return {
        reducerName: 'get_item',
        args: [op.params.itemId],
      };

    case 'listInventory':
      return {
        reducerName: 'list_inventory',
        args: [op.params.page, op.params.pageSize ?? 20],
      };

    case 'addToCart':
      return {
        reducerName: 'add_to_cart',
        args: [op.params.userId, op.params.itemId, op.params.quantity ?? 1],
      };

    case 'checkout':
      return {
        reducerName: 'checkout',
        args: [op.params.userId],
      };

    case 'fetchFeedPage':
      return {
        reducerName: 'fetch_feed_page',
        args: [op.params.page, op.params.pageSize ?? 20],
      };

    case 'publishPost':
      return {
        reducerName: 'publish_post',
        args: [op.params.userId, op.params.content ?? 'Benchmark post'],
      };

    case 'likePost':
      return {
        reducerName: 'like_post',
        args: [op.params.postId, op.params.userId],
      };

    case 'unlikePost':
      return {
        reducerName: 'unlike_post',
        args: [op.params.postId, op.params.userId],
      };

    default:
      throw new Error(`Unknown operation type for SpacetimeDB: ${op.type}`);
  }
}
