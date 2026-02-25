// ============================================================================
// Cost estimator — computes cost per 1M ops from plan price and throughput
// ============================================================================

import type { PlatformConfig, MetricsSummary } from '../../config/types.js';

export interface CostEstimate {
  platform: string;
  plan_name: string;
  monthly_cost_usd: number;
  sustained_ops_per_sec: number;
  cost_per_1m_ops_usd: number;
  monthly_ops_at_sustained: number;
  note: string;
}

const SECONDS_PER_MONTH = 30 * 24 * 60 * 60; // ~2,592,000

/**
 * Estimates cost per 1M operations based on the platform's declared
 * monthly price and the measured sustained throughput.
 *
 * Formula: cost_per_1M = monthly_cost / (sustained_ops_per_sec * SECONDS_PER_MONTH / 1_000_000)
 */
export function estimateCost(
  platform: PlatformConfig,
  summary: MetricsSummary,
): CostEstimate {
  const monthlyCost = platform.monthly_cost_usd ?? 0;
  const opsPerSec = summary.throughput_ops_per_sec;
  const monthlyOps = opsPerSec * SECONDS_PER_MONTH;
  const costPer1M = monthlyOps > 0 ? monthlyCost / (monthlyOps / 1_000_000) : Infinity;

  return {
    platform: platform.provider,
    plan_name: platform.plan_name,
    monthly_cost_usd: monthlyCost,
    sustained_ops_per_sec: opsPerSec,
    cost_per_1m_ops_usd: costPer1M,
    monthly_ops_at_sustained: monthlyOps,
    note: 'Estimate based on nominal plan price and measured sustained throughput within SLO. Not a billing projection.',
  };
}
