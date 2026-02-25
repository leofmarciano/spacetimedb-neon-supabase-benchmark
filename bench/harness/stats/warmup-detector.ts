// ============================================================================
// Warmup detector — identifies when steady state begins
// ============================================================================

import type { TimeseriesPoint } from '../../config/types.js';

/**
 * Analyzes timeseries data to detect when the warmup period ends
 * and throughput stabilizes.
 *
 * Uses a sliding window approach: throughput is "stable" when
 * the coefficient of variation within a window stays below 5%
 * for at least 30 consecutive seconds.
 */
export function detectWarmupEnd(
  points: TimeseriesPoint[],
  windowSizeSec: number = 30,
  stabilityThreshold: number = 0.05,
): { warmupEndIndex: number; warmupEndTimestamp: number } | null {
  if (points.length < windowSizeSec) {
    return null; // Not enough data
  }

  for (let i = windowSizeSec; i <= points.length; i++) {
    const window = points.slice(i - windowSizeSec, i);
    const ops = window.map((p) => p.ops);
    const mean = ops.reduce((a, b) => a + b, 0) / ops.length;

    if (mean === 0) continue;

    const variance = ops.reduce((acc, v) => acc + (v - mean) ** 2, 0) / ops.length;
    const cv = Math.sqrt(variance) / mean;

    if (cv <= stabilityThreshold) {
      return {
        warmupEndIndex: i - windowSizeSec,
        warmupEndTimestamp: points[i - windowSizeSec].timestamp_ms,
      };
    }
  }

  return null; // Never stabilized
}
