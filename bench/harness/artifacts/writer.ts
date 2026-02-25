// ============================================================================
// Artifact writer — persists run results to disk
// ============================================================================

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  RunMetadata,
  MetricsSummary,
  ConfigSnapshot,
  RTTBaseline,
  WorkloadSLO,
} from '../../config/types.js';
import { redact } from '../../config/redact.js';
import type { LatencyHistogram } from '../metrics/histogram.js';
import type { TimeseriesRecorder } from '../metrics/timeseries.js';
import { errorsToCSV } from './csv.js';
import { renderSummary } from './summary-renderer.js';

/**
 * Writes all artifacts for a single benchmark run to disk.
 * All config data is redacted before writing.
 */
export class ArtifactWriter {
  private runDir: string;

  constructor(outputDir: string, runId: string) {
    this.runDir = join(outputDir, runId);
    mkdirSync(this.runDir, { recursive: true });
  }

  /** Write run metadata (run.json). */
  writeRunMeta(meta: RunMetadata): void {
    this.writeJSON('run.json', meta);
  }

  /** Write redacted config snapshot (config_snapshot.json). */
  writeConfigSnapshot(snapshot: ConfigSnapshot): void {
    this.writeJSON('config_snapshot.json', redact(snapshot));
  }

  /** Write RTT baseline (rtt_baseline.json). */
  writeRTTBaseline(baseline: RTTBaseline): void {
    this.writeJSON('rtt_baseline.json', baseline);
  }

  /** Write latency histogram CSV. */
  writeLatencyHistogram(histogram: LatencyHistogram): void {
    this.writeFile('latency_histogram.csv', histogram.toCSV());
  }

  /** Write timeseries CSV. */
  writeTimeseries(timeseries: TimeseriesRecorder): void {
    this.writeFile('timeseries_ops.csv', timeseries.toCSV());
  }

  /** Write errors CSV. */
  writeErrors(errors: Array<{ timestamp_ms: number; op: string; error: string }>): void {
    this.writeFile('errors.csv', errorsToCSV(errors));
  }

  /** Write summary markdown. */
  writeSummary(meta: RunMetadata, summary: MetricsSummary, slo: WorkloadSLO): void {
    this.writeFile('summary.md', renderSummary(meta, summary, slo));
  }

  /** Write the full metrics summary as JSON (for programmatic consumption). */
  writeMetricsSummary(summary: MetricsSummary): void {
    this.writeJSON('metrics_summary.json', summary);
  }

  /** Write system metrics (system_metrics.json). */
  writeSystemMetrics(metrics: Record<string, unknown>): void {
    this.writeJSON('system_metrics.json', metrics);
  }

  /** Get the output directory path. */
  getRunDir(): string {
    return this.runDir;
  }

  private writeJSON(filename: string, data: unknown): void {
    writeFileSync(join(this.runDir, filename), JSON.stringify(data, null, 2), 'utf-8');
  }

  private writeFile(filename: string, content: string): void {
    writeFileSync(join(this.runDir, filename), content, 'utf-8');
  }
}
