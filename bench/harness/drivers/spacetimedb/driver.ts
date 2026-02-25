// ============================================================================
// SpacetimeDB driver — WebSocket-based, for integrated track
// ============================================================================

import type { BenchDriver, Operation, DriverConfig } from '../base-driver.js';
import type { OperationResult } from '../../../config/types.js';
import { SpacetimeConnectionManager } from './connection-manager.js';
import { operationToReducerCall } from './operations.js';

/**
 * SpacetimeDB driver for the integrated track.
 * Connects via WebSocket and invokes reducers for benchmark operations.
 *
 * NOTE: This is a structural implementation. The actual SpacetimeDB SDK
 * integration requires the `spacetimedb` npm package and generated bindings
 * from the published module. The `execute()` method will need to be updated
 * once the SDK client is properly integrated.
 */
export class SpacetimeDbDriver implements BenchDriver {
  readonly name = 'spacetimedb';
  private connectionManager: SpacetimeConnectionManager;
  private config: DriverConfig;

  constructor(config: DriverConfig) {
    this.config = config;
    if (!config.uri || !config.moduleName) {
      throw new Error('SpacetimeDbDriver requires uri and moduleName');
    }
    this.connectionManager = new SpacetimeConnectionManager(
      config.uri,
      config.moduleName,
    );
  }

  async connect(): Promise<void> {
    await this.connectionManager.connect();
  }

  async disconnect(): Promise<void> {
    await this.connectionManager.disconnectAll();
  }

  async setup(_schemaSQL: string): Promise<void> {
    // SpacetimeDB schema is defined in the module, no SQL setup needed.
    // Module should be published before running the benchmark.
    console.log('SpacetimeDB: Schema defined in module. Ensure module is published.');
  }

  async healthCheck(): Promise<boolean> {
    return this.connectionManager.isHealthy();
  }

  async getRowCount(_table: string): Promise<number> {
    // Would need to query via subscription or special reducer
    // For now, return 0 — preflight validation for SpacetimeDB
    // will use a different mechanism
    console.warn('SpacetimeDB getRowCount: not yet implemented via SDK');
    return 0;
  }

  async execute(op: Operation): Promise<OperationResult> {
    const reducerCall = operationToReducerCall(op);
    const startMs = performance.now();

    try {
      // TODO: Replace with actual SDK reducer call:
      // await connection.reducers[reducerCall.reducerName](...reducerCall.args);
      //
      // For now, this is a placeholder that simulates the call structure.
      // The actual implementation requires:
      // 1. Publishing the module to get generated TypeScript bindings
      // 2. Using those bindings to make type-safe reducer calls
      // 3. Awaiting the reducer acknowledgment via WebSocket

      const _conn = this.connectionManager.getConnection();

      // Placeholder: In real implementation, this would be an actual reducer call
      await new Promise((resolve) => setTimeout(resolve, 1));

      const latencyMs = performance.now() - startMs;
      return {
        op: op.type,
        latency_ms: latencyMs,
        success: true,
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
