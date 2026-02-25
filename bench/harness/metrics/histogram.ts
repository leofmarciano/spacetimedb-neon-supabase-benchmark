// ============================================================================
// HDR Histogram wrapper for latency recording
// ============================================================================

import hdr from 'hdr-histogram-js';

const { build: buildHistogram } = hdr;

/**
 * Thin wrapper around hdr-histogram-js for latency measurement.
 * Records values in milliseconds with microsecond precision.
 * Range: 0.001ms (1μs) to 60,000ms (60s).
 */
export class LatencyHistogram {
  private histogram: ReturnType<typeof buildHistogram>;

  constructor() {
    this.histogram = buildHistogram({
      lowestDiscernibleValue: 1,        // 1μs in internal units
      highestTrackableValue: 60_000_000, // 60s in μs
      numberOfSignificantValueDigits: 3,
    });
  }

  /** Record a latency value in milliseconds. */
  recordValue(latencyMs: number): void {
    // Convert ms to μs for internal storage
    const us = Math.max(1, Math.round(latencyMs * 1000));
    this.histogram.recordValue(us);
  }

  /** Get a percentile value in milliseconds. */
  getPercentile(percentile: number): number {
    return this.histogram.getValueAtPercentile(percentile) / 1000;
  }

  get p50(): number { return this.getPercentile(50); }
  get p95(): number { return this.getPercentile(95); }
  get p99(): number { return this.getPercentile(99); }
  get p999(): number { return this.getPercentile(99.9); }
  get min(): number { return this.histogram.minNonZeroValue / 1000; }
  get max(): number { return this.histogram.maxValue / 1000; }
  get mean(): number { return this.histogram.mean / 1000; }
  get stddev(): number { return this.histogram.stdDeviation / 1000; }
  get totalCount(): number { return this.histogram.totalCount; }

  /** Reset histogram to empty state. */
  reset(): void {
    this.histogram.reset();
  }

  /** Export as CSV: percentile,value_ms */
  toCSV(): string {
    const lines = ['percentile,value_ms'];
    const percentiles = [0, 10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 95, 99, 99.9, 99.99, 100];
    for (const p of percentiles) {
      lines.push(`${p},${this.getPercentile(p).toFixed(3)}`);
    }
    return lines.join('\n');
  }

  /**
   * Export detailed percentile data as CSV for fine-grained analysis.
   */
  toDetailedCSV(): string {
    const lines = ['percentile,value_ms'];
    for (let p = 0; p <= 100; p += 0.1) {
      const value = this.getPercentile(Math.min(p, 100));
      lines.push(`${p.toFixed(1)},${value.toFixed(3)}`);
    }
    return lines.join('\n');
  }
}
