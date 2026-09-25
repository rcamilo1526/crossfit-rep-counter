// Generic hysteresis state machine for movements whose metric is HIGH at the top
// (lockout) and LOW at the bottom, e.g. knee angle in a squat.

export type Phase = 'waiting' | 'up' | 'down';

export interface RepCounterConfig {
  /** Metric must drop below this to reach the bottom of the rep. */
  downThreshold: number;
  /** Metric must rise above this to reach lockout (a rep is counted here). */
  upThreshold: number;
  /** Going below this without reaching downThreshold and returning up = partial rep. */
  partialThreshold: number;
  /** Feedback shown for a partial rep. */
  partialReason: string;
  /** Consecutive frames required to confirm a threshold crossing. */
  dwellFrames: number;
  /** Reps faster than this are treated as noise. */
  minRepMs: number;
}

export type RepEvent =
  | { type: 'rep'; count: number; durationMs: number }
  | { type: 'no-rep'; reason: string };

export class RepCounter {
  count = 0;
  phase: Phase = 'waiting';

  private belowDown = 0;
  private aboveUp = 0;
  private lastTopTime = 0;
  private minSinceTop = Infinity;

  private cfg: RepCounterConfig;

  constructor(cfg: RepCounterConfig) {
    this.cfg = cfg;
  }

  /**
   * Feed one sample. Pass `null` when the body isn't visible; the current phase is held.
   * @param t timestamp in milliseconds
   */
  update(value: number | null, t: number): RepEvent | null {
    if (value === null || Number.isNaN(value)) {
      this.belowDown = 0;
      this.aboveUp = 0;
      return null;
    }
    const { downThreshold, upThreshold, partialThreshold, dwellFrames, minRepMs } = this.cfg;

    this.belowDown = value < downThreshold ? this.belowDown + 1 : 0;
    this.aboveUp = value > upThreshold ? this.aboveUp + 1 : 0;

    switch (this.phase) {
      case 'waiting':
        if (this.aboveUp >= dwellFrames) this.enterTop(t);
        return null;

      case 'up':
        if (value > upThreshold) {
          // Came back to lockout: was it an attempted but too-shallow rep?
          const wasPartial = this.minSinceTop < partialThreshold;
          this.enterTop(t);
          return wasPartial ? { type: 'no-rep', reason: this.cfg.partialReason } : null;
        }
        this.minSinceTop = Math.min(this.minSinceTop, value);
        if (this.belowDown >= dwellFrames) this.phase = 'down';
        return null;

      case 'down':
        if (this.aboveUp >= dwellFrames) {
          const durationMs = t - this.lastTopTime;
          this.enterTop(t);
          if (durationMs < minRepMs) return null;
          this.count++;
          return { type: 'rep', count: this.count, durationMs };
        }
        return null;
    }
  }

  reset(): void {
    this.count = 0;
    this.phase = 'waiting';
    this.belowDown = 0;
    this.aboveUp = 0;
    this.minSinceTop = Infinity;
  }

  private enterTop(t: number): void {
    this.phase = 'up';
    this.lastTopTime = t;
    this.minSinceTop = Infinity;
  }
}
