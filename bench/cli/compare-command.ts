// ============================================================================
// `bench compare` command — cross-platform comparison
// ============================================================================

import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type {
  RunMetadata,
  MetricsSummary,
  WorkloadId,
  Scale,
} from '../config/types.js';
import { loadPlatforms } from '../config/loader.js';
import { analyzeRepetitions } from '../harness/stats/repetition-analyzer.js';
import { estimateCost } from '../harness/report/cost-estimator.js';
import { renderComparison, type ComparisonEntry } from '../harness/report/comparison-renderer.js';
import { generateChartData } from '../harness/report/chart-data.js';

export interface CompareOptions {
  workload: WorkloadId;
  scale: Scale;
  inputDir: string;
}

/**
 * Reads all matching run artifacts and generates a comparison report.
 */
export async function compareCommand(options: CompareOptions): Promise<void> {
  const { workload, scale, inputDir } = options;
  const platforms = loadPlatforms();

  console.log(`Comparing results for ${workload} @ ${scale}`);
  console.log(`Reading from: ${inputDir}\n`);

  if (!existsSync(inputDir)) {
    console.error(`Input directory not found: ${inputDir}`);
    return;
  }

  // Scan all run directories
  const runDirs = readdirSync(inputDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  // Group runs by platform
  const runsByPlatform = new Map<string, { meta: RunMetadata; summary: MetricsSummary }[]>();

  for (const dir of runDirs) {
    const runPath = join(inputDir, dir);
    const metaFile = join(runPath, 'run.json');
    const summaryFile = join(runPath, 'metrics_summary.json');

    if (!existsSync(metaFile) || !existsSync(summaryFile)) continue;

    const meta: RunMetadata = JSON.parse(readFileSync(metaFile, 'utf-8'));
    const summary: MetricsSummary = JSON.parse(readFileSync(summaryFile, 'utf-8'));

    // Filter by workload and scale
    if (meta.workload !== workload || meta.scale !== scale) continue;

    const key = meta.platform;
    if (!runsByPlatform.has(key)) {
      runsByPlatform.set(key, []);
    }
    runsByPlatform.get(key)!.push({ meta, summary });
  }

  if (runsByPlatform.size === 0) {
    console.log('No matching runs found. Run benchmarks first.');
    return;
  }

  // Build comparison entries
  const entries: ComparisonEntry[] = [];

  for (const [provider, runs] of runsByPlatform) {
    const platform = platforms[provider];
    if (!platform) {
      console.warn(`Platform "${provider}" not found in platforms.json, skipping`);
      continue;
    }

    // Use the latest run's summary as representative
    const latestRun = runs[runs.length - 1];
    const summaries = runs.map((r) => r.summary);

    const analysis = summaries.length >= 2
      ? analyzeRepetitions(summaries, platform.declared_limits?.max_connections ? 0.1 : 0.1)
      : undefined;

    const cost = estimateCost(platform, latestRun.summary);

    entries.push({
      platform,
      summary: latestRun.summary,
      analysis,
      cost,
    });

    console.log(`  ${provider}: ${runs.length} run(s) found`);
  }

  // Render comparison
  const markdown = renderComparison(entries, workload, scale);
  console.log('\n' + markdown);

  // Export chart data
  const chartData = generateChartData(
    entries.map((e) => ({
      platform: e.platform.provider,
      summary: e.summary,
    }))
  );

  const outputPath = join(inputDir, `comparison_${workload}_${scale}.json`);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(outputPath, JSON.stringify(chartData, null, 2), 'utf-8');
  console.log(`\nChart data exported to: ${outputPath}`);

  const mdPath = join(inputDir, `comparison_${workload}_${scale}.md`);
  writeFileSync(mdPath, markdown, 'utf-8');
  console.log(`Comparison report: ${mdPath}`);
}
