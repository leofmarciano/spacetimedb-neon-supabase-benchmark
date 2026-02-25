// ============================================================================
// Summary markdown renderer
// ============================================================================

import type { MetricsSummary, RunMetadata, WorkloadSLO } from '../../config/types.js';

/**
 * Renders a human-readable summary.md from run results.
 */
export function renderSummary(meta: RunMetadata, summary: MetricsSummary, slo: WorkloadSLO): string {
  const sloStatus = summary.slo_pass ? 'PASS' : 'FAIL';
  const lines: string[] = [];

  lines.push(`# Benchmark Run: ${meta.run_id}`);
  lines.push('');
  lines.push('## Run Metadata');
  lines.push('');
  lines.push(`| Field | Value |`);
  lines.push(`|-------|-------|`);
  lines.push(`| Platform | ${meta.platform} |`);
  lines.push(`| Track | ${meta.track} |`);
  lines.push(`| Profile | ${meta.profile} |`);
  lines.push(`| Workload | ${meta.workload} |`);
  lines.push(`| Scale | ${meta.scale} |`);
  lines.push(`| Repetition | ${meta.repetition}/${meta.total_repetitions} |`);
  lines.push(`| Timestamp | ${meta.timestamp} |`);
  if (meta.parity_mode) {
    lines.push(`| Parity Mode | ${meta.parity_mode} |`);
  }
  lines.push('');

  lines.push('## SLO Evaluation');
  lines.push('');
  lines.push(`**Overall: ${sloStatus}**`);
  lines.push('');
  lines.push(`| SLO | Target | Actual | Status |`);
  lines.push(`|-----|--------|--------|--------|`);
  lines.push(`| p95 latency | <= ${slo.p95_ms}ms | ${summary.slo_details.p95_actual_ms.toFixed(2)}ms | ${summary.slo_details.p95_pass ? 'PASS' : 'FAIL'} |`);
  lines.push(`| Error rate | <= ${slo.error_rate_pct}% | ${summary.slo_details.error_actual_pct.toFixed(4)}% | ${summary.slo_details.error_pass ? 'PASS' : 'FAIL'} |`);
  if (slo.p99_ms) {
    const p99Pass = summary.latency.p99_ms <= slo.p99_ms;
    lines.push(`| p99 latency | <= ${slo.p99_ms}ms | ${summary.latency.p99_ms.toFixed(2)}ms | ${p99Pass ? 'PASS' : 'FAIL'} |`);
  }
  lines.push('');

  lines.push('## Throughput');
  lines.push('');
  lines.push(`| Metric | Value |`);
  lines.push(`|--------|-------|`);
  lines.push(`| Total operations | ${summary.total_ops.toLocaleString()} |`);
  lines.push(`| Successful | ${summary.successful_ops.toLocaleString()} |`);
  lines.push(`| Failed | ${summary.failed_ops.toLocaleString()} |`);
  lines.push(`| Timed out | ${summary.timed_out_ops.toLocaleString()} |`);
  lines.push(`| Duration | ${summary.duration_sec.toFixed(1)}s |`);
  lines.push(`| Throughput | ${summary.throughput_ops_per_sec.toFixed(1)} ops/s |`);
  lines.push(`| Error rate | ${summary.error_rate_pct.toFixed(4)}% |`);
  lines.push(`| Timeout rate | ${summary.timeout_rate_pct.toFixed(4)}% |`);
  lines.push('');

  lines.push('## Latency Distribution');
  lines.push('');
  lines.push(`| Percentile | Latency (ms) |`);
  lines.push(`|------------|-------------|`);
  lines.push(`| p50 | ${summary.latency.p50_ms.toFixed(3)} |`);
  lines.push(`| p95 | ${summary.latency.p95_ms.toFixed(3)} |`);
  lines.push(`| p99 | ${summary.latency.p99_ms.toFixed(3)} |`);
  lines.push(`| p99.9 | ${summary.latency.p999_ms.toFixed(3)} |`);
  lines.push(`| min | ${summary.latency.min_ms.toFixed(3)} |`);
  lines.push(`| max | ${summary.latency.max_ms.toFixed(3)} |`);
  lines.push(`| mean | ${summary.latency.mean_ms.toFixed(3)} |`);
  lines.push(`| stddev | ${summary.latency.stddev_ms.toFixed(3)} |`);
  lines.push('');

  // Per-operation breakdown
  const ops = Object.entries(summary.per_operation);
  if (ops.length > 0) {
    lines.push('## Per-Operation Breakdown');
    lines.push('');
    lines.push(`| Operation | Count | p50 (ms) | p95 (ms) | p99 (ms) | Error % |`);
    lines.push(`|-----------|-------|----------|----------|----------|---------|`);
    for (const [op, data] of ops) {
      lines.push(
        `| ${op} | ${data.count.toLocaleString()} | ${data.p50_ms.toFixed(3)} | ${data.p95_ms.toFixed(3)} | ${data.p99_ms.toFixed(3)} | ${data.error_rate_pct.toFixed(4)} |`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}
