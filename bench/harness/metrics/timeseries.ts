// ============================================================================
// Timeseries recorder — 1-second interval metrics
// ============================================================================

import type { TimeseriesPoint } from './types.js';
import { LatencyHistogram } from './histogram.js';

/**
 * Records per-second metrics during a benchmark run.
 * Each second, a snapshot of ops, errors, and latency percentiles is captured.
 */
export class TimeseriesRecorder {
  private points: TimeseriesPoint[] = [];
  private currentSecond: number = 0;
  private currentOps: number = 0;
  private currentErrors: number = 0;
  private currentHistogram: LatencyHistogram = new LatencyHistogram();
  private started: boolean = false;

  /** Start recording. Call this when the measured phase begins. */
  start(): void {
    this.currentSecond = Date.now();
    this.started = true;
  }

  /** Record an operation result. */
  record(latencyMs: number, success: boolean): void {
    if (!this.started) return;

    this.maybeFlushSecond();
    this.currentOps++;
    if (!success) this.currentErrors++;
    if (success) {
      this.currentHistogram.recordValue(latencyMs);
    }
  }

  /** Force-flush the current second bucket if we've crossed a second boundary. */
  private maybeFlushSecond(): void {
    const now = Date.now();
    const elapsed = now - this.currentSecond;

    if (elapsed >= 1000) {
      this.flushCurrentSecond();
      this.currentSecond = now;
    }
  }

  private flushCurrentSecond(): void {
    const point: TimeseriesPoint = {
      timestamp_ms: this.currentSecond,
      ops: this.currentOps,
      errors: this.currentErrors,
      p50_ms: this.currentHistogram.totalCount > 0 ? this.currentHistogram.p50 : 0,
      p95_ms: this.currentHistogram.totalCount > 0 ? this.currentHistogram.p95 : 0,
      p99_ms: this.currentHistogram.totalCount > 0 ? this.currentHistogram.p99 : 0,
    };
    this.points.push(point);
    this.currentOps = 0;
    this.currentErrors = 0;
    this.currentHistogram.reset();
  }

  /** Stop recording and flush remaining data. */
  stop(): void {
    if (this.started && this.currentOps > 0) {
      this.flushCurrentSecond();
    }
    this.started = false;
  }

  /** Get all recorded points. */
  getPoints(): TimeseriesPoint[] {
    return [...this.points];
  }

  /** Export as CSV. */
  toCSV(): string {
    const lines = ['timestamp_ms,ops,errors,p50_ms,p95_ms,p99_ms'];
    for (const p of this.points) {
      lines.push(
        `${p.timestamp_ms},${p.ops},${p.errors},${p.p50_ms.toFixed(3)},${p.p95_ms.toFixed(3)},${p.p99_ms.toFixed(3)}`
      );
    }
    return lines.join('\n');
  }

  /** Reset all data. */
  reset(): void {
    this.points = [];
    this.currentOps = 0;
    this.currentErrors = 0;
    this.currentHistogram.reset();
    this.started = false;
  }
}
