import { EXERCISES, type ExerciseDef } from './exercises';
import type { Point3 } from './landmarks';
import { OneEuroFilter } from './oneEuro';
import { RepCounter } from './repCounter';

/**
 * Most specific first: a thruster also looks like a squat and a burpee contains a push-up,
 * so when several movements have counted, prefer the one that explains more of the motion.
 */
export const DEFAULT_PRIORITY = ['burpee', 'wallBall', 'lunge', 'pullup', 'kbSwing', 'jumpingJack', 'pushup', 'situp', 'squat'];

export interface Track {
  def: ExerciseDef;
  counter: RepCounter;
  filter: OneEuroFilter;
  repTimes: number[];
}

export interface AutoDetectOptions {
  repsToLock: number;
  /** Only reps this recent count toward detection (ignores stray reps while setting up). */
  windowMs: number;
  priority: string[];
}

/**
 * Runs every movement's measure() and a shadow RepCounter in parallel on the same pose.
 * Locks onto a movement once it has done `repsToLock` reps; the locked track keeps its
 * counter and filter so no reps are lost.
 */
export class AutoDetector {
  tracks: Track[];
  locked: Track | null = null;
  private opts: AutoDetectOptions;

  constructor(defs: ExerciseDef[] = EXERCISES, opts: Partial<AutoDetectOptions> = {}) {
    this.opts = { repsToLock: 2, windowMs: 10_000, priority: DEFAULT_PRIORITY, ...opts };
    this.tracks = defs.map((def) => ({ def, counter: new RepCounter(def.config), filter: new OneEuroFilter(1.0, 0.01), repTimes: [] }));
  }

  /** Feed one pose. Returns the track when it gets locked on this frame. */
  update(image: Point3[], world: Point3[], t: number): Track | null {
    if (this.locked) return null;
    for (const track of this.tracks) {
      const m = track.def.measure(image, world);
      if (!m.ok) {
        track.counter.update(null, t);
        track.filter.reset();
        continue;
      }
      const e = track.counter.update(track.filter.filter(m.value, t), t, m);
      if (e?.type === 'rep') track.repTimes.push(t);
    }
    return this.tryLock(t);
  }

  /** Candidate with the most recent reps, for "looks like…" feedback. */
  leader(t: number): { def: ExerciseDef; reps: number } | null {
    let best: { def: ExerciseDef; reps: number } | null = null;
    for (const track of this.tracks) {
      const reps = this.recent(track, t).length;
      if (reps > 0 && (!best || reps > best.reps || (reps === best.reps && this.rank(track) < this.rankOf(best.def)))) {
        best = { def: track.def, reps };
      }
    }
    return best;
  }

  get repsToLock(): number {
    return this.opts.repsToLock;
  }

  reset(): void {
    this.locked = null;
    for (const track of this.tracks) {
      track.counter.reset();
      track.filter.reset();
      track.repTimes = [];
    }
  }

  /** Recent reps of the locked track (the ones done while detecting). */
  lockedReps(t: number): number[] {
    return this.locked ? this.recent(this.locked, t) : [];
  }

  private tryLock(t: number): Track | null {
    if (!this.tracks.some((tr) => this.recent(tr, t).length >= this.opts.repsToLock)) return null;
    const candidates = this.tracks.filter((tr) => this.recent(tr, t).length >= 1);
    candidates.sort((a, b) => this.rank(a) - this.rank(b));
    this.locked = candidates[0];
    return this.locked;
  }

  private recent(track: Track, t: number): number[] {
    return track.repTimes.filter((rt) => t - rt <= this.opts.windowMs);
  }

  private rank(track: Track): number {
    return this.rankOf(track.def);
  }

  private rankOf(def: ExerciseDef): number {
    const i = this.opts.priority.indexOf(def.id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  }
}
