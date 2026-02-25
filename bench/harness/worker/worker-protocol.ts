// ============================================================================
// Worker communication protocol — messages between main thread and workers
// ============================================================================

import type { OperationResult } from '../../config/types.js';

export interface WorkerConfig {
  type: 'config';
  workerId: number;
  seed: string;
  platformProvider: string;
  connectionString?: string;
  uri?: string;
  moduleName?: string;
  track: string;
  profile: string;
  workloadId: string;
  workloadConfig: string; // JSON-serialized WorkloadConfig
  scale: string;
  targetOpsPerSec: number;
}

export interface WorkerStartSignal {
  type: 'start';
}

export interface WorkerStopSignal {
  type: 'stop';
}

export interface WorkerMetricsBatch {
  type: 'metrics_batch';
  workerId: number;
  results: OperationResult[];
}

export interface WorkerStatusMessage {
  type: 'status';
  workerId: number;
  opsCompleted: number;
  elapsedSec: number;
  currentRate: number;
}

export interface WorkerErrorMessage {
  type: 'error';
  workerId: number;
  error: string;
}

export interface WorkerDoneMessage {
  type: 'done';
  workerId: number;
  totalOps: number;
}

export type MainToWorkerMessage = WorkerConfig | WorkerStartSignal | WorkerStopSignal;
export type WorkerToMainMessage = WorkerMetricsBatch | WorkerStatusMessage | WorkerErrorMessage | WorkerDoneMessage;
