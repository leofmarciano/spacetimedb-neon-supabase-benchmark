// ============================================================================
// Workload factory
// ============================================================================

import type { Workload } from './base-workload.js';
import type { WorkloadId } from '../config/types.js';
import { W1OltpCartWorkload } from './w1-oltp-cart/index.js';
import { W2FeedWorkload } from './w2-feed/index.js';
import { W3RealtimeWorkload } from './w3-realtime/index.js';
import { W4ColdstartWorkload } from './w4-coldstart/index.js';

/**
 * Creates a workload instance for the given workload ID.
 */
export function createWorkload(id: WorkloadId): Workload {
  switch (id) {
    case 'W1':
      return new W1OltpCartWorkload();
    case 'W2':
      return new W2FeedWorkload();
    case 'W3':
      return new W3RealtimeWorkload();
    case 'W4':
      return new W4ColdstartWorkload();
    default:
      throw new Error(`Unknown workload: ${id}`);
  }
}
