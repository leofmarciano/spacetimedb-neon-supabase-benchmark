// ============================================================================
// Postgres driver — works with Neon and Supabase
// ============================================================================

import pg from 'pg';
import type { BenchDriver, Operation, DriverConfig } from '../base-driver.js';
import type { OperationResult, Profile } from '../../../config/types.js';
import { createPoolConfig } from './pool-config.js';
import { operationToSQL } from './operations.js';

const { Pool } = pg;

export class PostgresDriver implements BenchDriver {
  readonly name: string;
  private pool: InstanceType<typeof Pool> | null = null;
  private config: DriverConfig;
  private profile: Profile;

  constructor(name: string, config: DriverConfig, profile: Profile) {
    this.name = name;
    this.config = config;
    this.profile = profile;
  }

  async connect(): Promise<void> {
    if (!this.config.connectionString) {
      throw new Error('PostgresDriver requires a connectionString');
    }

    const poolConfig = createPoolConfig({
      connectionString: this.config.connectionString,
      profile: this.profile,
      maxConnections: this.config.poolSize,
    });

    this.pool = new Pool(poolConfig);

    // Warm up one connection to validate
    const client = await this.pool.connect();
    client.release();
  }

  async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  async setup(schemaSQL: string): Promise<void> {
    this.ensurePool();
    // Split by semicolons and execute each statement
    const statements = schemaSQL
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const client = await this.pool!.connect();
    try {
      for (const stmt of statements) {
        await client.query(stmt);
      }
    } finally {
      client.release();
    }
  }

  async healthCheck(): Promise<boolean> {
    this.ensurePool();
    try {
      const res = await this.pool!.query('SELECT 1 as ok');
      return res.rows[0]?.ok === 1;
    } catch {
      return false;
    }
  }

  async getRowCount(table: string): Promise<number> {
    this.ensurePool();
    // Use exact count for verification
    const res = await this.pool!.query(
      `SELECT COUNT(*) as count FROM ${table}`
    );
    return parseInt(res.rows[0].count, 10);
  }

  async execute(op: Operation): Promise<OperationResult> {
    this.ensurePool();
    const sql = operationToSQL(op);
    const startMs = performance.now();

    try {
      if (sql.isTransaction && sql.queries) {
        const client = await this.pool!.connect();
        try {
          await client.query('BEGIN');
          for (const q of sql.queries) {
            await client.query(q.text, q.values);
          }
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          throw err;
        } finally {
          client.release();
        }
      } else {
        await this.pool!.query(sql.text, sql.values);
      }

      const latencyMs = performance.now() - startMs;
      return {
        op: op.type,
        latency_ms: latencyMs,
        success: true,
        timestamp_ms: Date.now(),
      };
    } catch (err) {
      const latencyMs = performance.now() - startMs;
      const message = err instanceof Error ? err.message : String(err);
      return {
        op: op.type,
        latency_ms: latencyMs,
        success: false,
        error: message,
        timestamp_ms: Date.now(),
      };
    }
  }

  private ensurePool(): void {
    if (!this.pool) {
      throw new Error('PostgresDriver not connected. Call connect() first.');
    }
  }
}
