// ============================================================================
// System metrics monitor — loadgen resource tracking
// ============================================================================

import { cpus, freemem, totalmem } from 'node:os';
import { monitorEventLoopDelay } from 'node:perf_hooks';

export interface SystemSnapshot {
  timestamp_ms: number;
  cpu_usage_pct: number;
  memory_used_mb: number;
  memory_total_mb: number;
  memory_pct: number;
  event_loop_delay_ms: number;
  event_loop_p99_ms: number;
}

/**
 * Monitors local system resources (CPU, memory, event loop delay)
 * on the loadgen machine. Samples every 1 second.
 */
export class SystemMonitor {
  private snapshots: SystemSnapshot[] = [];
  private interval: ReturnType<typeof setInterval> | null = null;
  private eld: ReturnType<typeof monitorEventLoopDelay> | null = null;
  private previousCpuUsage = process.cpuUsage();
  private previousTimestamp = Date.now();

  /** Start monitoring. */
  start(): void {
    this.eld = monitorEventLoopDelay({ resolution: 20 });
    this.eld.enable();
    this.previousCpuUsage = process.cpuUsage();
    this.previousTimestamp = Date.now();

    this.interval = setInterval(() => {
      this.sample();
    }, 1000);
  }

  /** Stop monitoring. */
  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    if (this.eld) {
      this.eld.disable();
    }
  }

  /** Get all collected snapshots. */
  getSnapshots(): SystemSnapshot[] {
    return [...this.snapshots];
  }

  /** Get summary as JSON artifact. */
  toJSON(): Record<string, unknown> {
    if (this.snapshots.length === 0) return {};

    const cpuValues = this.snapshots.map((s) => s.cpu_usage_pct);
    const memValues = this.snapshots.map((s) => s.memory_pct);
    const eldValues = this.snapshots.map((s) => s.event_loop_delay_ms);

    return {
      samples: this.snapshots.length,
      cpu: {
        mean_pct: avg(cpuValues),
        max_pct: Math.max(...cpuValues),
        min_pct: Math.min(...cpuValues),
      },
      memory: {
        mean_pct: avg(memValues),
        max_pct: Math.max(...memValues),
        total_mb: this.snapshots[0].memory_total_mb,
      },
      event_loop: {
        mean_delay_ms: avg(eldValues),
        max_delay_ms: Math.max(...eldValues),
      },
      snapshots: this.snapshots,
    };
  }

  private sample(): void {
    const now = Date.now();
    const elapsed = (now - this.previousTimestamp) / 1000;
    const cpuUsage = process.cpuUsage(this.previousCpuUsage);
    this.previousCpuUsage = process.cpuUsage();
    this.previousTimestamp = now;

    // CPU usage as percentage (user + system time vs wall time)
    const cpuPct = elapsed > 0
      ? ((cpuUsage.user + cpuUsage.system) / 1000 / (elapsed * 1000)) * 100 / cpus().length
      : 0;

    const memUsed = totalmem() - freemem();

    const snapshot: SystemSnapshot = {
      timestamp_ms: now,
      cpu_usage_pct: Math.min(100, cpuPct),
      memory_used_mb: memUsed / 1024 / 1024,
      memory_total_mb: totalmem() / 1024 / 1024,
      memory_pct: (memUsed / totalmem()) * 100,
      event_loop_delay_ms: this.eld ? this.eld.mean / 1e6 : 0,
      event_loop_p99_ms: this.eld ? this.eld.percentile(99) / 1e6 : 0,
    };

    this.snapshots.push(snapshot);
  }
}

function avg(values: number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}
