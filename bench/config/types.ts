// ============================================================================
// Core types for the benchmark harness
// ============================================================================

export type Provider = 'neon' | 'supabase' | 'spacetimedb';
export type Track = 'db_only' | 'integrated';
export type Profile = 'default' | 'tuned';
export type WorkloadId = 'W1' | 'W2' | 'W3' | 'W4';
export type Scale = '100k' | '1M' | '10M';
export type ParityMode = 'cost' | 'capacity';
export type RampPattern = 'linear' | 'step' | 'exponential';

// --- Platform ---

export interface PlatformDeclaredLimits {
  max_connections?: number;
  storage_gb?: number;
  compute_class?: string;
  vcpu?: number;
  ram_gb?: number;
  [key: string]: unknown;
}

export interface PlatformConnection {
  pooled_env_var?: string;
  direct_env_var?: string;
  uri_env_var?: string;
  module_name_env_var?: string;
  [key: string]: unknown;
}

export interface PlatformConfig {
  provider: Provider;
  region: string;
  plan_name: string;
  monthly_cost_usd?: number;
  declared_limits: PlatformDeclaredLimits;
  connection: PlatformConnection;
  supported_tracks: Track[];
  notes?: string;
}

export type PlatformsConfig = Record<string, PlatformConfig>;

// --- Workload ---

export interface WorkloadMix {
  [operation: string]: number;
}

export interface WorkloadDistribution {
  type: 'zipf' | 'uniform' | 'normal';
  skew?: number;
}

export interface WorkloadConcurrency {
  connections: number;
  target_ops_per_sec: number;
}

export interface WorkloadDuration {
  warmup_sec: number;
  ramp_up_sec: number;
  steady_state_sec: number;
  ramp_down_sec: number;
  cooldown_sec: number;
  // W4-specific
  idle_sec?: number;
  burst_ramp_sec?: number;
  burst_steady_sec?: number;
}

export interface WorkloadSLO {
  p95_ms: number;
  p99_ms?: number;
  error_rate_pct: number;
  timeout_ms: number;
}

export interface WorkloadConfig {
  name: string;
  description: string;
  mix: WorkloadMix;
  distribution?: WorkloadDistribution;
  concurrency: WorkloadConcurrency;
  duration: WorkloadDuration;
  slo: WorkloadSLO;
  payload?: Record<string, unknown>;
  ramp_pattern?: RampPattern;
}

export type WorkloadsConfig = Record<WorkloadId, WorkloadConfig>;

// --- Run ---

export interface BenchmarkOptions {
  platform: Provider;
  track: Track;
  profile: Profile;
  workload: WorkloadId;
  scale: Scale;
  repeat: number;
  workers: number;
  outputDir: string;
  parityMode?: ParityMode;
}

export interface RunMetadata {
  run_id: string;
  timestamp: string;
  platform: Provider;
  track: Track;
  profile: Profile;
  workload: WorkloadId;
  scale: Scale;
  repetition: number;
  total_repetitions: number;
  parity_mode?: ParityMode;
  git_sha?: string;
}

// --- Metrics ---

export interface OperationResult {
  op: string;
  latency_ms: number;
  success: boolean;
  error?: string;
  timestamp_ms: number;
}

export interface MetricsSummary {
  total_ops: number;
  successful_ops: number;
  failed_ops: number;
  timed_out_ops: number;
  duration_sec: number;
  throughput_ops_per_sec: number;
  latency: {
    p50_ms: number;
    p95_ms: number;
    p99_ms: number;
    p999_ms: number;
    min_ms: number;
    max_ms: number;
    mean_ms: number;
    stddev_ms: number;
  };
  error_rate_pct: number;
  timeout_rate_pct: number;
  slo_pass: boolean;
  slo_details: {
    p95_target_ms: number;
    p95_actual_ms: number;
    p95_pass: boolean;
    error_target_pct: number;
    error_actual_pct: number;
    error_pass: boolean;
  };
  per_operation: Record<string, {
    count: number;
    p50_ms: number;
    p95_ms: number;
    p99_ms: number;
    error_rate_pct: number;
  }>;
}

export interface TimeseriesPoint {
  timestamp_ms: number;
  ops: number;
  errors: number;
  p50_ms: number;
  p95_ms: number;
  p99_ms: number;
}

// --- Artifacts ---

export interface RTTBaseline {
  platform: string;
  endpoint: string;
  samples: number[];
  median_ms: number;
  p99_ms: number;
  measured_at: string;
}

export interface ConfigSnapshot {
  platform: PlatformConfig;
  workload: WorkloadConfig;
  profile: Profile;
  track: Track;
  scale: Scale;
  env_vars_present: string[];
  // All sensitive values replaced with [REDACTED]
}
