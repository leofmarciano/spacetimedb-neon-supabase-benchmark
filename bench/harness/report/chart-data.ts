// ============================================================================
// Chart data exporter — JSON for D3/Vega-Lite visualization
// ============================================================================

import type { MetricsSummary, TimeseriesPoint } from '../../config/types.js';

export interface ChartDataset {
  latency_comparison: LatencyComparisonChart;
  throughput_timeseries: ThroughputTimeseriesChart;
  percentile_distribution: PercentileDistributionChart;
}

interface LatencyComparisonChart {
  type: 'bar';
  data: Array<{
    platform: string;
    percentile: string;
    value_ms: number;
  }>;
}

interface ThroughputTimeseriesChart {
  type: 'line';
  data: Array<{
    platform: string;
    timestamp_ms: number;
    ops: number;
  }>;
}

interface PercentileDistributionChart {
  type: 'line';
  data: Array<{
    platform: string;
    percentile: number;
    value_ms: number;
  }>;
}

/**
 * Generates chart-ready datasets from benchmark results.
 * Output is JSON consumable by D3, Vega-Lite, or similar.
 */
export function generateChartData(
  results: Array<{ platform: string; summary: MetricsSummary; timeseries?: TimeseriesPoint[] }>,
): ChartDataset {
  // Latency comparison bars
  const latencyData: LatencyComparisonChart['data'] = [];
  for (const r of results) {
    for (const [pName, pValue] of [
      ['p50', r.summary.latency.p50_ms],
      ['p95', r.summary.latency.p95_ms],
      ['p99', r.summary.latency.p99_ms],
      ['p99.9', r.summary.latency.p999_ms],
    ] as const) {
      latencyData.push({ platform: r.platform, percentile: pName, value_ms: pValue });
    }
  }

  // Throughput timeseries
  const throughputData: ThroughputTimeseriesChart['data'] = [];
  for (const r of results) {
    if (r.timeseries) {
      for (const point of r.timeseries) {
        throughputData.push({
          platform: r.platform,
          timestamp_ms: point.timestamp_ms,
          ops: point.ops,
        });
      }
    }
  }

  // Percentile distribution
  const percentileData: PercentileDistributionChart['data'] = [];
  for (const r of results) {
    const percentiles = [
      { p: 50, v: r.summary.latency.p50_ms },
      { p: 75, v: (r.summary.latency.p50_ms + r.summary.latency.p95_ms) / 2 },
      { p: 90, v: (r.summary.latency.p95_ms + r.summary.latency.p99_ms) / 2 },
      { p: 95, v: r.summary.latency.p95_ms },
      { p: 99, v: r.summary.latency.p99_ms },
      { p: 99.9, v: r.summary.latency.p999_ms },
    ];
    for (const { p, v } of percentiles) {
      percentileData.push({ platform: r.platform, percentile: p, value_ms: v });
    }
  }

  return {
    latency_comparison: { type: 'bar', data: latencyData },
    throughput_timeseries: { type: 'line', data: throughputData },
    percentile_distribution: { type: 'line', data: percentileData },
  };
}
