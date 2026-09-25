import { describe, expect, it } from 'vitest';
import { AutoDetector } from '../src/core/autoDetect';
import type { ExerciseDef } from '../src/core/exercises';
import type { Point3 } from '../src/core/landmarks';
import { ramp } from './helpers';

// Fake movements that read their metric straight from landmark 0, so the test controls each signal.
const config = { downThreshold: 100, upThreshold: 160, partialThreshold: 140, partialReason: 'x', dwellFrames: 2, minRepMs: 300 };
const fake = (id: string, read: (p: Point3) => number): ExerciseDef => ({
  id,
  name: id,
  metricLabel: id,
  setupHint: '',
  startLabel: '',
  config,
  measure: (image) => ({ ok: true, value: read(image[0]), side: 'left' }),
});
const general = fake('general', (p) => p.x);
const specific = fake('specific', (p) => p.y);
const other = fake('other', (p) => p.z);

const rep = () => [170, 170, ...ramp(170, 80), 80, 80, ...ramp(80, 170), 170, 170];
const STILL = 170;

/** Drive the detector with per-frame values for (x, y, z). */
function run(det: AutoDetector, frames: Array<[number, number, number]>) {
  let locked = null;
  frames.forEach(([x, y, z], i) => {
    const pt = { x, y, z };
    locked = det.update([pt], [pt], i * 50) ?? locked;
  });
  return locked as ReturnType<AutoDetector['update']>;
}

describe('AutoDetector', () => {
  const opts = { priority: ['specific', 'general', 'other'] };

  it('does not lock after a single rep', () => {
    const det = new AutoDetector([general, specific, other], opts);
    expect(run(det, rep().map((v) => [v, STILL, STILL]))).toBeNull();
    expect(det.leader(10_000)?.def.id).toBe('general');
  });

  it('locks onto the movement that did 2 reps and keeps its reps', () => {
    const det = new AutoDetector([general, specific, other], opts);
    const seq = [...rep(), ...rep()];
    const locked = run(det, seq.map((v) => [STILL, STILL, v]));
    expect(locked?.def.id).toBe('other');
    expect(locked?.counter.count).toBe(2);
    expect(det.lockedReps(seq.length * 50)).toHaveLength(2);
  });

  it('prefers the more specific movement when both count', () => {
    const det = new AutoDetector([general, specific, other], opts);
    // Both follow the same motion (like squat vs thruster), "specific" finishing each rep one frame later.
    const g = [...rep(), ...rep(), STILL];
    const s = [STILL, ...rep(), ...rep()];
    const locked = run(det, g.map((v, i) => [v, s[i] ?? STILL, STILL]));
    expect(locked?.def.id).toBe('specific');
  });

  it('ignores stale reps outside the window', () => {
    const det = new AutoDetector([general, specific, other], { ...opts, windowMs: 1000 });
    const seq = [...rep(), ...Array(100).fill(STILL), ...rep()];
    expect(run(det, seq.map((v) => [v, STILL, STILL]))).toBeNull();
  });

  it('reset clears detection', () => {
    const det = new AutoDetector([general, specific, other], opts);
    run(det, [...rep(), ...rep()].map((v) => [v, STILL, STILL]));
    expect(det.locked).not.toBeNull();
    det.reset();
    expect(det.locked).toBeNull();
    expect(det.tracks.every((t) => t.repTimes.length === 0)).toBe(true);
  });
});
