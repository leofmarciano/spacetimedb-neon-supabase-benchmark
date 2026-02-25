// ============================================================================
// Comparison renderer — side-by-side markdown comparison
// ============================================================================

import type { MetricsSummary, PlatformConfig } from '../../config/types.js';
import type { CostEstimate } from './cost-estimator.js';
import type { RepetitionAnalysis } from '../stats/repetition-analyzer.js';

export interface ComparisonEntry {
  platform: PlatformConfig;
  summary: MetricsSummary;
  analysis?: RepetitionAnalysis;
  cost?: CostEstimate;
}

/**
 * Renders a multi-platform comparison as markdown.
 */
export function renderComparison(
  entries: ComparisonEntry[],
  workloadName: string,
  scale: string,
): string {
  const lines: string[] = [];

  lines.push(`# Benchmark Comparison: ${workloadName} @ ${scale}`);
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');

  // Throughput comparison
  lines.push('## Throughput');
  lines.push('');
  lines.push('| Platform | ops/s | Total Ops | Error % | SLO |');
  lines.push('|----------|-------|-----------|---------|-----|');
  for (const e of entries) {
    const best = e.summary.throughput_ops_per_sec === Math.max(...entries.map((x) => x.summary.throughput_ops_per_sec));
    const marker = best ? ' **' : '';
    lines.push(
      `| ${e.platform.provider} | ${marker}${e.summary.throughput_ops_per_sec.toFixed(1)}${marker} | ${e.summary.total_ops.toLocaleString()} | ${e.summary.error_rate_pct.toFixed(4)}% | ${e.summary.slo_pass ? 'PASS' : 'FAIL'} |`
    );
  }
  lines.push('');

  // Latency comparison
  lines.push('## Latency (ms)');
  lines.push('');
  lines.push('| Platform | p50 | p95 | p99 | p99.9 | mean | stddev |');
  lines.push('|----------|-----|-----|-----|-------|------|--------|');
  for (const e of entries) {
    const l = e.summary.latency;
    lines.push(
      `| ${e.platform.provider} | ${l.p50_ms.toFixed(2)} | ${l.p95_ms.toFixed(2)} | ${l.p99_ms.toFixed(2)} | ${l.p999_ms.toFixed(2)} | ${l.mean_ms.toFixed(2)} | ${l.stddev_ms.toFixed(2)} |`
    );
  }
  lines.push('');

  // Per-operation breakdown
  const allOps = new Set<string>();
  for (const e of entries) {
    for (const op of Object.keys(e.summary.per_operation)) {
      allOps.add(op);
    }
  }

  if (allOps.size > 0) {
    lines.push('## Per-Operation p95 (ms)');
    lines.push('');
    const opList = [...allOps].sort();
    lines.push(`| Platform | ${opList.join(' | ')} |`);
    lines.push(`|----------| ${opList.map(() => '---').join(' | ')} |`);
    for (const e of entries) {
      const values = opList.map((op) => {
        const data = e.summary.per_operation[op];
        return data ? data.p95_ms.toFixed(2) : 'N/A';
      });
      lines.push(`| ${e.platform.provider} | ${values.join(' | ')} |`);
    }
    lines.push('');
  }

  // Stability (if multi-run analysis available)
  const hasAnalysis = entries.some((e) => e.analysis);
  if (hasAnalysis) {
    lines.push('## Stability (across repetitions)');
    lines.push('');
    lines.push('| Platform | Reps | p95 CV | Stable | Issues |');
    lines.push('|----------|------|--------|--------|--------|');
    for (const e of entries) {
      if (e.analysis) {
        lines.push(
          `| ${e.platform.provider} | ${e.analysis.repetitions} | ${(e.analysis.p95.cv * 100).toFixed(1)}% | ${e.analysis.is_stable ? 'YES' : 'NO'} | ${e.analysis.instability_reasons.join('; ') || 'none'} |`
        );
      }
    }
    lines.push('');
  }

  // Cost comparison
  const hasCost = entries.some((e) => e.cost);
  if (hasCost) {
    lines.push('## Cost Estimate');
    lines.push('');
    lines.push('| Platform | Plan | $/month | ops/s | $/1M ops |');
    lines.push('|----------|------|---------|-------|----------|');
    for (const e of entries) {
      if (e.cost) {
        lines.push(
          `| ${e.platform.provider} | ${e.cost.plan_name} | $${e.cost.monthly_cost_usd} | ${e.cost.sustained_ops_per_sec.toFixed(0)} | $${e.cost.cost_per_1m_ops_usd.toFixed(4)} |`
        );
      }
    }
    lines.push('');
    lines.push('> Cost estimates based on nominal plan price and measured sustained throughput. Not a billing projection.');
    lines.push('');
  }

  return lines.join('\n');
}
