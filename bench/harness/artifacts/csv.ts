// ============================================================================
// CSV serialization utilities
// ============================================================================

import type { TimeseriesPoint } from '../../config/types.js';

/**
 * Converts error records to CSV format.
 */
export function errorsToCSV(errors: Array<{ timestamp_ms: number; op: string; error: string }>): string {
  const lines = ['timestamp_ms,operation,error'];
  for (const e of errors) {
    // Escape commas and quotes in error messages
    const safeError = e.error.replace(/"/g, '""');
    lines.push(`${e.timestamp_ms},${e.op},"${safeError}"`);
  }
  return lines.join('\n');
}

/**
 * Converts timeseries points to CSV format.
 */
export function timeseriesToCSV(points: TimeseriesPoint[]): string {
  const lines = ['timestamp_ms,ops,errors,p50_ms,p95_ms,p99_ms'];
  for (const p of points) {
    lines.push(
      `${p.timestamp_ms},${p.ops},${p.errors},${p.p50_ms.toFixed(3)},${p.p95_ms.toFixed(3)},${p.p99_ms.toFixed(3)}`
    );
  }
  return lines.join('\n');
}
