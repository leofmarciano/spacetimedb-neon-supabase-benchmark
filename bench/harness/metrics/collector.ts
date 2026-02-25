// ============================================================================
// Central metrics collector — aggregates latency, throughput, and errors
// ============================================================================

import type { OperationResult, MetricsSummary, WorkloadSLO } from '../../config/types.js';
import { LatencyHistogram } from './histogram.js';
import { TimeseriesRecorder } from './timeseries.js';

/**
 * Collects all operational metrics for a single benchmark run phase.
 * Records every operation result and produces a summary with SLO evaluation.
 */
export class MetricsCollector {
  private globalHistogram = new LatencyHistogram();
  private perOpHistograms = new Map<string, LatencyHistogram>();
  private perOpCounts = new Map<string, { success: number; error: number }>();
  private timeseries = new TimeseriesRecorder();
  private errors: Array<{ timestamp_ms: number; op: string; error: string }> = [];

  private totalOps = 0;
  private successOps = 0;
  private failedOps = 0;
  private timedOutOps = 0;
  private startTime = 0;
  private endTime = 0;

  /** Start collecting metrics. */
  start(): void {
    this.startTime = Date.now();
    this.timeseries.start();
  }

  /** Record a single operation result. */
  record(result: OperationResult): void {
    this.totalOps++;

    if (result.success) {
      this.successOps++;
      this.globalHistogram.recordValue(result.latency_ms);
    } else {
      this.failedOps++;
      if (result.error?.includes('timeout')) {
        this.timedOutOps++;
      }
      this.errors.push({
        timestamp_ms: result.timestamp_ms,
        op: result.op,
        error: result.error || 'unknown',
      });
    }

    // Per-operation tracking
    if (!this.perOpHistograms.has(result.op)) {
      this.perOpHistograms.set(result.op, new LatencyHistogram());
      this.perOpCounts.set(result.op, { success: 0, error: 0 });
    }
    if (result.success) {
      this.perOpHistograms.get(result.op)!.recordValue(result.latency_ms);
      this.perOpCounts.get(result.op)!.success++;
    } else {
      this.perOpCounts.get(result.op)!.error++;
    }

    this.timeseries.record(result.latency_ms, result.success);
  }

  /** Stop collecting and finalize. */
  stop(): void {
    this.endTime = Date.now();
    this.timeseries.stop();
  }

  /** Produce a metrics summary with SLO evaluation. */
  summarize(slo: WorkloadSLO): MetricsSummary {
    const durationSec = (this.endTime - this.startTime) / 1000;
    const errorRatePct = this.totalOps > 0 ? (this.failedOps / this.totalOps) * 100 : 0;
    const timeoutRatePct = this.totalOps > 0 ? (this.timedOutOps / this.totalOps) * 100 : 0;

    const p95Actual = this.globalHistogram.p95;
    const p95Pass = p95Actual <= slo.p95_ms;
    const errorPass = errorRatePct <= slo.error_rate_pct;

    const perOperation: MetricsSummary['per_operation'] = {};
    for (const [op, hist] of this.perOpHistograms) {
      const counts = this.perOpCounts.get(op)!;
      const total = counts.success + counts.error;
      perOperation[op] = {
        count: total,
        p50_ms: hist.p50,
        p95_ms: hist.p95,
        p99_ms: hist.p99,
        error_rate_pct: total > 0 ? (counts.error / total) * 100 : 0,
      };
    }

    return {
      total_ops: this.totalOps,
      successful_ops: this.successOps,
      failed_ops: this.failedOps,
      timed_out_ops: this.timedOutOps,
      duration_sec: durationSec,
      throughput_ops_per_sec: durationSec > 0 ? this.successOps / durationSec : 0,
      latency: {
        p50_ms: this.globalHistogram.p50,
        p95_ms: this.globalHistogram.p95,
        p99_ms: this.globalHistogram.p99,
        p999_ms: this.globalHistogram.p999,
        min_ms: this.globalHistogram.min,
        max_ms: this.globalHistogram.max,
        mean_ms: this.globalHistogram.mean,
        stddev_ms: this.globalHistogram.stddev,
      },
      error_rate_pct: errorRatePct,
      timeout_rate_pct: timeoutRatePct,
      slo_pass: p95Pass && errorPass,
      slo_details: {
        p95_target_ms: slo.p95_ms,
        p95_actual_ms: p95Actual,
        p95_pass: p95Pass,
        error_target_pct: slo.error_rate_pct,
        error_actual_pct: errorRatePct,
        error_pass: errorPass,
      },
      per_operation: perOperation,
    };
  }

  /** Get the timeseries recorder (for CSV export). */
  getTimeseries(): TimeseriesRecorder {
    return this.timeseries;
  }

  /** Get the global histogram (for CSV export). */
  getHistogram(): LatencyHistogram {
    return this.globalHistogram;
  }

  /** Get recorded errors. */
  getErrors(): Array<{ timestamp_ms: number; op: string; error: string }> {
    return [...this.errors];
  }
}
