// ============================================================================
// W3: Realtime State (WebSocket Rooms) Workload
// ============================================================================

import type { Workload, WorkloadContext } from '../base-workload.js';
import type { WorkloadConfig } from '../../config/types.js';
import type { Operation } from '../../harness/drivers/base-driver.js';
import type { BenchDriver } from '../../harness/drivers/base-driver.js';

type W3OpType = 'joinRoom' | 'leaveRoom' | 'updateState' | 'readState';

interface WeightedOp {
  type: W3OpType;
  cumulativeWeight: number;
}

/**
 * W3 workload: Realtime state with rooms.
 * - WebSocket connections to rooms
 * - State updates at tick rate
 * - Fan-out to room members
 *
 * NOTE: Full WebSocket testing requires the ws-client-pool (Phase 5+).
 * This workload currently generates operations that can be executed
 * via HTTP as a baseline, with WS fan-out measurement to be added.
 */
export class W3RealtimeWorkload implements Workload {
  readonly name = 'W3_realtime_state';
  private weightedOps: WeightedOp[] = [];
  private context!: WorkloadContext;
  private roomCount = 10;

  configure(config: WorkloadConfig, context: WorkloadContext): void {
    this.context = context;

    const roomSizes = (config.payload as Record<string, unknown>)?.room_sizes as number[] ?? [50];
    this.roomCount = roomSizes.length * 10; // 10 rooms per size tier

    let cumulative = 0;
    this.weightedOps = [];
    for (const [opType, weight] of Object.entries(config.mix)) {
      cumulative += weight;
      this.weightedOps.push({
        type: opType as W3OpType,
        cumulativeWeight: cumulative,
      });
    }
    for (const op of this.weightedOps) {
      op.cumulativeWeight /= cumulative;
    }
  }

  generateOperation(random: number): Operation {
    const paramRandom = Math.abs(Math.sin(random * 54321 + 0.1)) % 1;

    let selectedType: W3OpType = 'updateState';
    for (const op of this.weightedOps) {
      if (random < op.cumulativeWeight) {
        selectedType = op.type;
        break;
      }
    }

    const roomId = Math.floor(paramRandom * this.roomCount) + 1;
    const userId = Math.floor(Math.abs(Math.sin(paramRandom * 98765)) * this.context.userCount) + 1;

    switch (selectedType) {
      case 'joinRoom':
        return { type: 'joinRoom', params: { roomId, userId } };
      case 'leaveRoom':
        return { type: 'leaveRoom', params: { roomId, userId } };
      case 'updateState':
        return {
          type: 'updateState',
          params: {
            roomId,
            state: JSON.stringify({ x: paramRandom * 100, y: paramRandom * 200, t: Date.now() }),
          },
        };
      case 'readState':
        return { type: 'readState', params: { roomId } };
      default:
        throw new Error(`Unknown W3 operation: ${selectedType}`);
    }
  }

  async validateInvariants(_driver: BenchDriver): Promise<string[]> {
    return [];
  }
}
