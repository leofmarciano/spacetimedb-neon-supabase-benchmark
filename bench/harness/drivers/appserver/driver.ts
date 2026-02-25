// ============================================================================
// App Server driver — makes HTTP requests to the db_only track app server
// ============================================================================

import type { BenchDriver, Operation } from '../base-driver.js';
import type { OperationResult } from '../../../config/types.js';
import { HttpClient } from './http-client.js';

/**
 * Drives load through the app server HTTP API instead of hitting
 * the database directly. Used for the db_only track to simulate
 * a realistic app server → database architecture.
 */
export class AppServerDriver implements BenchDriver {
  readonly name = 'appserver';
  private client: HttpClient;

  constructor(baseUrl: string) {
    this.client = new HttpClient(baseUrl);
  }

  async connect(): Promise<void> {
    const healthy = await this.client.isHealthy();
    if (!healthy) {
      throw new Error('App server is not responding. Start it before running the benchmark.');
    }
  }

  async disconnect(): Promise<void> {
    // HTTP client has no persistent state to clean up
  }

  async setup(_schemaSQL: string): Promise<void> {
    // Schema is managed by the app server's database connection
    console.log('AppServerDriver: Schema setup is managed by the app server.');
  }

  async healthCheck(): Promise<boolean> {
    return this.client.isHealthy();
  }

  async getRowCount(_table: string): Promise<number> {
    // Would need a dedicated admin endpoint
    console.warn('AppServerDriver: getRowCount not available via HTTP API');
    return 0;
  }

  async execute(op: Operation): Promise<OperationResult> {
    const startMs = performance.now();

    try {
      let res: { status: number; body: unknown };

      switch (op.type) {
        case 'getItem':
          res = await this.client.get(`/items/${op.params.itemId}`);
          break;

        case 'listInventory':
          res = await this.client.get(
            `/items?page=${op.params.page}&size=${op.params.pageSize ?? 20}`
          );
          break;

        case 'addToCart':
          res = await this.client.post('/cart/add', {
            userId: op.params.userId,
            itemId: op.params.itemId,
            quantity: op.params.quantity ?? 1,
          });
          break;

        case 'checkout':
          res = await this.client.post('/cart/checkout', {
            userId: op.params.userId,
          });
          break;

        default:
          throw new Error(`AppServerDriver: unknown operation ${op.type}`);
      }

      const latencyMs = performance.now() - startMs;
      const success = res.status >= 200 && res.status < 400;

      return {
        op: op.type,
        latency_ms: latencyMs,
        success,
        error: success ? undefined : JSON.stringify(res.body),
        timestamp_ms: Date.now(),
      };
    } catch (err) {
      const latencyMs = performance.now() - startMs;
      return {
        op: op.type,
        latency_ms: latencyMs,
        success: false,
        error: err instanceof Error ? err.message : String(err),
        timestamp_ms: Date.now(),
      };
    }
  }
}
