import { LM, type Point3 } from './landmarks';

export interface PoseSummary {
  /** Torso centre (mid-point of shoulders and hips), normalized image coords. */
  cx: number;
  cy: number;
  /** Torso length (shoulder mid → hip mid): bigger = closer to the camera. */
  size: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function summarize(lm: Point3[]): PoseSummary {
  const sx = (lm[LM.L_SHOULDER].x + lm[LM.R_SHOULDER].x) / 2;
  const sy = (lm[LM.L_SHOULDER].y + lm[LM.R_SHOULDER].y) / 2;
  const hx = (lm[LM.L_HIP].x + lm[LM.R_HIP].x) / 2;
  const hy = (lm[LM.L_HIP].y + lm[LM.R_HIP].y) / 2;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of lm) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { cx: (sx + hx) / 2, cy: (sy + hy) / 2, size: Math.hypot(sx - hx, sy - hy), minX, maxX, minY, maxY };
}

export interface TrackerOptions {
  /** Max centre movement between frames, as a multiple of torso length (min 0.1 of the frame). */
  maxJumpTorsos: number;
  /** Frames without a match before re-acquiring the largest person. */
  maxLostFrames: number;
}

/**
 * Keeps following the same person across frames when several are detected.
 * Starts with the largest (closest) person; a tap can pick someone else.
 */
export class SubjectTracker {
  private last: PoseSummary | null = null;
  private lostFrames = 0;
  private pendingPick: { x: number; y: number } | null = null;
  private opts: TrackerOptions;

  constructor(opts: Partial<TrackerOptions> = {}) {
    this.opts = { maxJumpTorsos: 1, maxLostFrames: 30, ...opts };
  }

  get isLocked(): boolean {
    return this.last !== null;
  }

  /** Lock onto the person at (x, y) (normalized image coords) on the next frame. */
  pickAt(x: number, y: number): void {
    this.pendingPick = { x, y };
  }

  reset(): void {
    this.last = null;
    this.lostFrames = 0;
    this.pendingPick = null;
  }

  /** Index of the tracked pose in `poses`, or null if the athlete isn't found this frame. */
  select(poses: Point3[][]): number | null {
    if (poses.length === 0) return this.lose();
    const summaries = poses.map(summarize);

    if (this.pendingPick) {
      const { x, y } = this.pendingPick;
      this.pendingPick = null;
      const inside = summaries.findIndex((s) => x >= s.minX && x <= s.maxX && y >= s.minY && y <= s.maxY);
      const idx = inside !== -1 ? inside : argMin(summaries, (s) => Math.hypot(s.cx - x, s.cy - y));
      return this.follow(summaries[idx], idx);
    }

    if (!this.last) {
      const largest = argMin(summaries, (s) => -s.size);
      return this.follow(summaries[largest], largest);
    }

    const last = this.last;
    const idx = argMin(summaries, (s) => Math.hypot(s.cx - last.cx, s.cy - last.cy));
    const jump = Math.hypot(summaries[idx].cx - last.cx, summaries[idx].cy - last.cy);
    if (jump > Math.max(0.1, this.opts.maxJumpTorsos * last.size)) return this.lose();
    return this.follow(summaries[idx], idx);
  }

  private follow(summary: PoseSummary, idx: number): number {
    this.last = summary;
    this.lostFrames = 0;
    return idx;
  }

  private lose(): null {
    if (++this.lostFrames > this.opts.maxLostFrames) this.last = null;
    return null;
  }
}

function argMin<T>(items: T[], score: (t: T) => number): number {
  let best = 0;
  for (let i = 1; i < items.length; i++) if (score(items[i]) < score(items[best])) best = i;
  return best;
}
