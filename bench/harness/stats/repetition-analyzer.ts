// ============================================================================
// Statistical analysis across repetitions
// ============================================================================

import type { MetricsSummary } from '../../config/types.js';

export interface RepetitionAnalysis {
  repetitions: number;
  throughput: StatSummary;
  p50: StatSummary;
  p95: StatSummary;
  p99: StatSummary;
  p999: StatSummary;
  error_rate: StatSummary;
  is_stable: boolean;
  instability_reasons: string[];
}

export interface StatSummary {
  mean: number;
  median: number;
  stddev: number;
  min: number;
  max: number;
  cv: number; // coefficient of variation (stddev / mean)
  values: number[];
}

/**
 * Analyzes results across multiple repetitions.
 * Flags instability if p95 variation > 10% or error rate exceeds SLO in >1 run.
 */
export function analyzeRepetitions(
  summaries: MetricsSummary[],
  sloErrorRatePct: number,
): RepetitionAnalysis {
  const n = summaries.length;
  if (n === 0) throw new Error('No summaries to analyze');

  const throughputs = summaries.map((s) => s.throughput_ops_per_sec);
  const p50s = summaries.map((s) => s.latency.p50_ms);
  const p95s = summaries.map((s) => s.latency.p95_ms);
  const p99s = summaries.map((s) => s.latency.p99_ms);
  const p999s = summaries.map((s) => s.latency.p999_ms);
  const errorRates = summaries.map((s) => s.error_rate_pct);

  const p95Stats = computeStats(p95s);
  const errorStats = computeStats(errorRates);

  const instabilityReasons: string[] = [];

  // Check p95 stability (CV > 10% = unstable)
  if (p95Stats.cv > 0.10) {
    instabilityReasons.push(
      `p95 variation too high: CV=${(p95Stats.cv * 100).toFixed(1)}% (threshold: 10%)`
    );
  }

  // Check error rate exceeds SLO in >1 run
  const runsExceedingSLO = errorRates.filter((r) => r > sloErrorRatePct).length;
  if (runsExceedingSLO > 1) {
    instabilityReasons.push(
      `Error rate exceeded SLO in ${runsExceedingSLO}/${n} runs (threshold: max 1)`
    );
  }

  return {
    repetitions: n,
    throughput: computeStats(throughputs),
    p50: computeStats(p50s),
    p95: p95Stats,
    p99: computeStats(p99s),
    p999: computeStats(p999s),
    error_rate: errorStats,
    is_stable: instabilityReasons.length === 0,
    instability_reasons: instabilityReasons,
  };
}

function computeStats(values: number[]): StatSummary {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;

  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 === 0
    ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
    : sorted[Math.floor(n / 2)];

  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / n;
  const stddev = Math.sqrt(variance);
  const cv = mean > 0 ? stddev / mean : 0;

  return {
    mean,
    median,
    stddev,
    min: sorted[0],
    max: sorted[n - 1],
    cv,
    values: sorted,
  };
}
