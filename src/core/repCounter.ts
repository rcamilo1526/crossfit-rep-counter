// Generic hysteresis state machine for movements whose metric is HIGH at the top
// (lockout) and LOW at the bottom, e.g. knee angle in a squat.

export type Phase = 'waiting' | 'up' | 'down';

export interface RepCounterConfig {
  /** Metric must drop below this to reach the bottom of the rep. */
  downThreshold: number;
  /** Metric must rise above this to reach lockout (a rep is counted here). */
  upThreshold: number;
  /** Going below this without reaching the (gated) bottom and returning up = partial rep. */
  partialThreshold: number;
  /** Feedback shown for a partial rep. */
  partialReason: string;
  /** Feedback when the athlete reached the top with `topOk` false and went down again. */
  topReason?: string;
  /** Consecutive frames required to confirm a threshold crossing. */
  dwellFrames: number;
  /** Reps faster than this are treated as noise. */
  minRepMs: number;
}

/**
 * Optional per-frame conditions from the exercise's `measure()`.
 * Omitted (undefined) means "no extra condition".
 */
export interface RepGates {
  /** The bottom only counts while this holds (e.g. chin over bar, feet apart). */
  bottomOk?: boolean;
  /** The rep is only counted at the top while this holds (e.g. arms overhead). */
  topOk?: boolean;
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
  private reachedTopWithoutLockout = false;

  private cfg: RepCounterConfig;

  constructor(cfg: RepCounterConfig) {
    this.cfg = cfg;
  }

  /**
   * Feed one sample. Pass `null` when the body isn't visible; the current phase is held.
   * @param t timestamp in milliseconds
   */
  update(value: number | null, t: number, gates: RepGates = {}): RepEvent | null {
    if (value === null || Number.isNaN(value)) {
      this.belowDown = 0;
      this.aboveUp = 0;
      return null;
    }
    const { downThreshold, upThreshold, partialThreshold, dwellFrames, minRepMs } = this.cfg;
    const bottomOk = gates.bottomOk !== false;
    const topOk = gates.topOk !== false;

    this.belowDown = value < downThreshold && bottomOk ? this.belowDown + 1 : 0;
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
          if (!topOk) {
            // At the top but the finish isn't there yet (e.g. arms not overhead): wait for it.
            this.reachedTopWithoutLockout = true;
            return null;
          }
          const durationMs = t - this.lastTopTime;
          this.enterTop(t);
          if (durationMs < minRepMs) return null;
          this.count++;
          return { type: 'rep', count: this.count, durationMs };
        }
        if (this.reachedTopWithoutLockout && this.belowDown >= dwellFrames) {
          // Went back down without ever finishing the previous rep.
          this.reachedTopWithoutLockout = false;
          return this.cfg.topReason ? { type: 'no-rep', reason: this.cfg.topReason } : null;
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
    this.reachedTopWithoutLockout = false;
  }

  private enterTop(t: number): void {
    this.phase = 'up';
    this.lastTopTime = t;
    this.minSinceTop = Infinity;
    this.reachedTopWithoutLockout = false;
  }
}
