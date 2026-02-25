// ============================================================================
// Ramp controller — manages the target rate over time
// ============================================================================

import type { WorkloadDuration, RampPattern } from '../../config/types.js';

export interface RampPhase {
  name: 'warmup' | 'ramp_up' | 'steady' | 'ramp_down' | 'cooldown';
  startSec: number;
  endSec: number;
}

/**
 * Controls the target ops/sec rate through the run lifecycle phases:
 * warmup -> ramp_up -> steady_state -> ramp_down -> cooldown
 */
export class RampController {
  private targetOps: number;
  private phases: RampPhase[];
  private pattern: RampPattern;
  private totalDurationSec: number;

  constructor(
    targetOpsPerSec: number,
    duration: WorkloadDuration,
    pattern: RampPattern = 'linear',
  ) {
    this.targetOps = targetOpsPerSec;
    this.pattern = pattern;

    // Build phase timeline
    let offset = 0;
    this.phases = [];

    if (duration.warmup_sec > 0) {
      this.phases.push({ name: 'warmup', startSec: offset, endSec: offset + duration.warmup_sec });
      offset += duration.warmup_sec;
    }
    if (duration.ramp_up_sec > 0) {
      this.phases.push({ name: 'ramp_up', startSec: offset, endSec: offset + duration.ramp_up_sec });
      offset += duration.ramp_up_sec;
    }
    this.phases.push({ name: 'steady', startSec: offset, endSec: offset + duration.steady_state_sec });
    offset += duration.steady_state_sec;
    if (duration.ramp_down_sec > 0) {
      this.phases.push({ name: 'ramp_down', startSec: offset, endSec: offset + duration.ramp_down_sec });
      offset += duration.ramp_down_sec;
    }
    if (duration.cooldown_sec > 0) {
      this.phases.push({ name: 'cooldown', startSec: offset, endSec: offset + duration.cooldown_sec });
      offset += duration.cooldown_sec;
    }

    this.totalDurationSec = offset;
  }

  /**
   * Get the target ops/sec at a given elapsed time (in seconds from run start).
   */
  getTargetRate(elapsedSec: number): number {
    const phase = this.getCurrentPhase(elapsedSec);
    if (!phase) return 0;

    switch (phase.name) {
      case 'warmup':
        // Low rate during warmup (10% of target)
        return this.targetOps * 0.1;

      case 'ramp_up': {
        const progress = (elapsedSec - phase.startSec) / (phase.endSec - phase.startSec);
        return this.interpolate(this.targetOps * 0.1, this.targetOps, progress);
      }

      case 'steady':
        return this.targetOps;

      case 'ramp_down': {
        const progress = (elapsedSec - phase.startSec) / (phase.endSec - phase.startSec);
        return this.interpolate(this.targetOps, this.targetOps * 0.1, progress);
      }

      case 'cooldown':
        return this.targetOps * 0.1;

      default:
        return 0;
    }
  }

  /** Get the current phase name. */
  getCurrentPhase(elapsedSec: number): RampPhase | null {
    for (const phase of this.phases) {
      if (elapsedSec >= phase.startSec && elapsedSec < phase.endSec) {
        return phase;
      }
    }
    return null;
  }

  /** Is the given elapsed time within the measured (non-warmup) window? */
  isMeasured(elapsedSec: number): boolean {
    const phase = this.getCurrentPhase(elapsedSec);
    return phase !== null && phase.name !== 'warmup' && phase.name !== 'cooldown';
  }

  /** Total duration of all phases in seconds. */
  getTotalDurationSec(): number {
    return this.totalDurationSec;
  }

  /** Start time of the measured window (after warmup). */
  getMeasuredStartSec(): number {
    const warmup = this.phases.find((p) => p.name === 'warmup');
    return warmup ? warmup.endSec : 0;
  }

  /** End time of the measured window (before cooldown). */
  getMeasuredEndSec(): number {
    const cooldown = this.phases.find((p) => p.name === 'cooldown');
    const rampDown = this.phases.find((p) => p.name === 'ramp_down');
    if (cooldown) return cooldown.startSec;
    if (rampDown) return rampDown.endSec;
    return this.totalDurationSec;
  }

  private interpolate(from: number, to: number, progress: number): number {
    const clamped = Math.max(0, Math.min(1, progress));
    switch (this.pattern) {
      case 'linear':
        return from + (to - from) * clamped;
      case 'step':
        return clamped < 1 ? from : to;
      case 'exponential':
        return from * Math.pow(to / from, clamped);
      default:
        return from + (to - from) * clamped;
    }
  }
}
