import { describe, expect, it } from 'vitest';
import { LM, type Point3 } from '../src/core/landmarks';
import { pushup, torsoTiltDeg } from '../src/core/exercises/pushup';
import { squat } from '../src/core/exercises/squat';
import { getExercise } from '../src/core/exercises';
import { RepCounter } from '../src/core/repCounter';

const p = (x: number, y: number, z = 0, visibility = 1): Point3 => ({ x, y, z, visibility });

/** 33 landmarks, all visible at the origin, with overrides. */
function pose(overrides: Record<number, Point3>, visibility = 1): Point3[] {
  return Array.from({ length: 33 }, (_, i) => overrides[i] ?? p(0, 0, 0, visibility));
}

// World coords: y is vertical (down), x/z horizontal. Left side only; right side hidden.
function plank(elbowBend: 'straight' | 'bent', tiltUp = 0): Point3[] {
  const elbow = elbowBend === 'straight' ? p(0, 0.28) : p(-0.25, 0.1);
  const wrist = elbowBend === 'straight' ? p(0, 0.56) : p(0, 0.35);
  return pose(
    {
      [LM.L_SHOULDER]: p(0, 0),
      [LM.L_ELBOW]: elbow,
      [LM.L_WRIST]: wrist,
      [LM.L_HIP]: p(0.5, tiltUp),
      [LM.R_SHOULDER]: p(0, 0, 0, 0.1),
      [LM.R_ELBOW]: p(0, 0, 0, 0.1),
      [LM.R_WRIST]: p(0, 0, 0, 0.1),
      [LM.R_HIP]: p(0, 0, 0, 0.1),
    },
    1,
  );
}

describe('exercise registry', () => {
  it('falls back to the first exercise for unknown ids', () => {
    expect(getExercise('nope').id).toBe('squat');
    expect(getExercise(null).id).toBe('squat');
    expect(getExercise('pushup').id).toBe('pushup');
  });
});

describe('torsoTiltDeg', () => {
  it('is ~0 for a horizontal torso and ~90 for an upright one', () => {
    expect(torsoTiltDeg(p(0, 0), p(0.5, 0))).toBeCloseTo(0);
    expect(torsoTiltDeg(p(0, -0.5), p(0, 0))).toBeCloseTo(90);
  });
});

describe('pushup.measure', () => {
  it('measures a straight arm at lockout', () => {
    const lm = plank('straight');
    const m = pushup.measure(lm, lm);
    expect(m.ok && m.value).toBeCloseTo(180);
    expect(m.ok && m.side).toBe('left');
  });

  it('measures a bent arm at the bottom', () => {
    const lm = plank('bent');
    const m = pushup.measure(lm, lm);
    expect(m.ok).toBe(true);
    expect(m.ok && m.value).toBeLessThan(90);
  });

  it('rejects an upright torso (standing, not in push-up position)', () => {
    const lm = plank('straight', 0.8);
    const m = pushup.measure(lm, lm);
    expect(m).toEqual({ ok: false, hint: 'Get into push-up position' });
  });

  it('asks to turn sideways when arm joints are not visible', () => {
    const lm = pose({}, 0.2);
    expect(pushup.measure(lm, lm).ok).toBe(false);
  });
});

describe('squat.measure', () => {
  it('measures a straight leg as ~180°', () => {
    const lm = pose({ [LM.L_HIP]: p(0, 0), [LM.L_KNEE]: p(0, 0.45), [LM.L_ANKLE]: p(0, 0.9) });
    const m = squat.measure(lm, lm);
    expect(m.ok && m.value).toBeCloseTo(180);
  });
});

describe('RepCounter with push-up config', () => {
  it('counts full push-ups and flags shallow ones', () => {
    const c = new RepCounter(pushup.config);
    const rep = (bottom: number) => {
      const down = Array.from({ length: 10 }, (_, i) => 170 - ((170 - bottom) * i) / 9);
      return [170, 170, ...down, bottom, ...[...down].reverse(), 170, 170];
    };
    const events: unknown[] = [];
    [...rep(80), ...rep(115), ...rep(80)].forEach((a, i) => {
      const e = c.update(a, i * 50);
      if (e) events.push(e);
    });
    expect(c.count).toBe(2);
    expect(events).toContainEqual({ type: 'no-rep', reason: 'Chest lower' });
  });
});
