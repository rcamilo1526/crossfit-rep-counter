import { describe, expect, it } from 'vitest';
import { LM } from '../src/core/landmarks';
import { burpee } from '../src/core/exercises/burpee';
import { jumpingJack } from '../src/core/exercises/jumpingJack';
import { kbSwing } from '../src/core/exercises/kbSwing';
import { lunge } from '../src/core/exercises/lunge';
import { pullup } from '../src/core/exercises/pullup';
import { situp } from '../src/core/exercises/situp';
import { wallBall } from '../src/core/exercises/wallBall';
import { EXERCISES } from '../src/core/exercises';
import type { Measurement } from '../src/core/exercises/types';
import { p, pose } from './helpers';

const measure = (def: { measure: (a: never, b: never) => Measurement }, lm: ReturnType<typeof pose>) =>
  def.measure(lm as never, lm as never);

// y points down. Standing: shoulder y=0, hip y=0.5, knee y=0.95, ankle y=1.4.

describe('exercise registry', () => {
  it('has unique ids and sane thresholds', () => {
    const ids = EXERCISES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of EXERCISES) {
      expect(e.config.downThreshold).toBeLessThan(e.config.partialThreshold);
      expect(e.config.partialThreshold).toBeLessThan(e.config.upThreshold);
    }
  });
});

describe('sit-up', () => {
  const lying = pose({ [LM.L_SHOULDER]: p(-0.5, 0), [LM.L_HIP]: p(0, 0), [LM.L_KNEE]: p(0.3, -0.3) });
  const sitting = pose({ [LM.L_SHOULDER]: p(-0.1, -0.5), [LM.L_HIP]: p(0, 0), [LM.L_KNEE]: p(0.3, -0.3) });

  it('lying back: open hip, torso on the floor (top ok)', () => {
    const m = measure(situp, lying);
    expect(m.ok && m.value).toBeGreaterThan(situp.config.upThreshold);
    expect(m.ok && m.topOk).toBe(true);
  });
  it('sitting up: closed hip', () => {
    const m = measure(situp, sitting);
    expect(m.ok && m.value).toBeLessThan(situp.config.downThreshold);
    expect(m.ok && m.topOk).toBe(false);
  });
});

describe('jumping jack', () => {
  const body = (wristY: number, ankleX: number) =>
    pose({
      [LM.L_SHOULDER]: p(-0.2, 0), [LM.R_SHOULDER]: p(0.2, 0),
      [LM.L_HIP]: p(-0.15, 0.5), [LM.R_HIP]: p(0.15, 0.5),
      [LM.L_WRIST]: p(wristY < 0 ? -0.3 : -0.25, wristY), [LM.R_WRIST]: p(wristY < 0 ? 0.3 : 0.25, wristY),
      [LM.L_ANKLE]: p(-ankleX, 1.4), [LM.R_ANKLE]: p(ankleX, 1.4),
    });

  it('arms down, feet together: high metric', () => {
    const m = measure(jumpingJack, body(0.55, 0.1));
    expect(m.ok && m.value).toBeGreaterThan(jumpingJack.config.upThreshold);
    expect(m.ok && m.bottomOk).toBe(false);
  });
  it('arms overhead, feet apart: low metric with the bottom gate open', () => {
    const m = measure(jumpingJack, body(-0.55, 0.5));
    expect(m.ok && m.value).toBeLessThan(jumpingJack.config.downThreshold);
    expect(m.ok && m.bottomOk).toBe(true);
  });
  it('needs both sides visible', () => {
    expect(measure(jumpingJack, pose({})).ok).toBe(false);
  });
});

describe('lunge', () => {
  const legs = (backAnkleX: number) =>
    pose({
      [LM.L_HIP]: p(0, 0.5), [LM.L_KNEE]: p(0.45, 0.55), [LM.L_ANKLE]: p(0.45, 1.0),
      [LM.R_ANKLE]: p(backAnkleX, 1.0, 0, 0.3),
    });
  it('split stance at the bottom opens the bottom gate', () => {
    const m = measure(lunge, legs(-0.5));
    expect(m.ok && m.value).toBeLessThan(lunge.config.downThreshold);
    expect(m.ok && m.bottomOk).toBe(true);
  });
  it('feet together (a squat) keeps the bottom gate closed', () => {
    const m = measure(lunge, legs(0.4));
    expect(m.ok && m.bottomOk).toBe(false);
  });
});

describe('KB swing', () => {
  const body = (wrist: [number, number], shoulderX: number) =>
    pose({
      [LM.L_SHOULDER]: p(shoulderX, 0.1), [LM.L_HIP]: p(0, 0.5), [LM.L_KNEE]: p(0.05, 0.95),
      [LM.L_WRIST]: p(...wrist),
    });
  it('hinged with the bell low: high metric, top gate open', () => {
    const m = measure(kbSwing, body([0.35, 0.6], 0.35));
    expect(m.ok && m.value).toBeGreaterThan(kbSwing.config.upThreshold);
    expect(m.ok && m.topOk).toBe(true);
  });
  it('standing with the bell overhead: low metric', () => {
    const m = measure(kbSwing, body([0, -0.55], 0));
    expect(m.ok && m.value).toBeLessThan(kbSwing.config.downThreshold);
  });
  it('standing upright with arms down: top gate closed (no hinge)', () => {
    const m = measure(kbSwing, body([0, 0.6], 0));
    expect(m.ok && m.topOk).toBe(false);
  });
});

describe('wall ball / thruster', () => {
  const body = (wristY: number) =>
    pose({
      [LM.NOSE]: p(0, -0.2), [LM.L_HIP]: p(0, 0.5), [LM.L_KNEE]: p(0, 0.95), [LM.L_ANKLE]: p(0, 1.4),
      [LM.L_WRIST]: p(0, wristY),
    });
  it('arms overhead opens the top gate', () => {
    const m = measure(wallBall, body(-0.6));
    expect(m.ok && m.topOk).toBe(true);
  });
  it('front-rack arms keep it closed', () => {
    const m = measure(wallBall, body(0.05));
    expect(m.ok && m.topOk).toBe(false);
  });
});

describe('pull-up', () => {
  it('dead hang: straight arms, chin below the bar', () => {
    const lm = pose({
      [LM.NOSE]: p(0, -0.1),
      [LM.L_SHOULDER]: p(-0.2, 0), [LM.L_ELBOW]: p(-0.22, -0.28), [LM.L_WRIST]: p(-0.25, -0.56),
    });
    const m = measure(pullup, lm);
    expect(m.ok && m.value).toBeGreaterThan(pullup.config.upThreshold);
    expect(m.ok && m.bottomOk).toBe(false);
  });
  it('top: bent arms, nose above the hands', () => {
    const lm = pose({
      [LM.NOSE]: p(0, -0.2),
      [LM.L_SHOULDER]: p(-0.2, 0), [LM.L_ELBOW]: p(-0.4, 0.05), [LM.L_WRIST]: p(-0.25, -0.1),
    });
    const m = measure(pullup, lm);
    expect(m.ok && m.value).toBeLessThan(pullup.config.downThreshold);
    expect(m.ok && m.bottomOk).toBe(true);
  });
  it('hands below shoulders: not hanging', () => {
    const lm = pose({ [LM.L_SHOULDER]: p(0, 0), [LM.L_ELBOW]: p(0, 0.3), [LM.L_WRIST]: p(0, 0.6) });
    expect(measure(pullup, lm)).toEqual({ ok: false, hint: 'Hang from the bar' });
  });
});

describe('burpee', () => {
  it('chest on the floor: torso horizontal', () => {
    const lm = pose({ [LM.L_SHOULDER]: p(-0.5, 0.9), [LM.L_HIP]: p(0, 0.92), [LM.L_KNEE]: p(0.45, 0.93), [LM.L_WRIST]: p(-0.5, 0.95) });
    const m = measure(burpee, lm);
    expect(m.ok && m.value).toBeLessThan(burpee.config.downThreshold);
  });
  it('jump with hands overhead: upright and top gate open', () => {
    const lm = pose({ [LM.L_SHOULDER]: p(0, 0), [LM.L_HIP]: p(0, 0.5), [LM.L_KNEE]: p(0, 0.95), [LM.L_WRIST]: p(0, -0.5) });
    const m = measure(burpee, lm);
    expect(m.ok && m.value).toBeGreaterThan(burpee.config.upThreshold);
    expect(m.ok && m.topOk).toBe(true);
  });
  it('standing with hands down: top gate closed', () => {
    const lm = pose({ [LM.L_SHOULDER]: p(0, 0), [LM.L_HIP]: p(0, 0.5), [LM.L_KNEE]: p(0, 0.95), [LM.L_WRIST]: p(0, 0.5) });
    const m = measure(burpee, lm);
    expect(m.ok && m.topOk).toBe(false);
  });
});
