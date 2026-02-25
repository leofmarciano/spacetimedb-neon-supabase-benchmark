// ============================================================================
// Abstract driver interface — all platform drivers implement this
// ============================================================================

import type { OperationResult } from '../../config/types.js';

export interface Operation {
  type: string;
  params: Record<string, unknown>;
}

export interface DriverConfig {
  connectionString?: string;
  uri?: string;
  moduleName?: string;
  poolSize?: number;
  statementTimeout?: number;
  usePreparedStatements?: boolean;
}

/**
 * BenchDriver is the contract every platform driver must fulfill.
 * Workload code only interacts with this interface, never with
 * platform-specific APIs directly.
 */
export interface BenchDriver {
  readonly name: string;

  /** Establish connection(s) to the target platform. */
  connect(): Promise<void>;

  /** Gracefully close all connections. */
  disconnect(): Promise<void>;

  /** Apply schema (DDL). Called once before seeding. */
  setup(schemaSQL: string): Promise<void>;

  /** Verify connectivity and basic health. */
  healthCheck(): Promise<boolean>;

  /** Get current row count for a table (for preflight validation). */
  getRowCount(table: string): Promise<number>;

  /**
   * Execute a single benchmark operation.
   * Returns the result with measured latency.
   * The driver is responsible for timing the operation accurately.
   */
  execute(op: Operation): Promise<OperationResult>;
}
