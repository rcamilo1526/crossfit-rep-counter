import { describe, expect, it } from 'vitest';
import { LM, type Point3 } from '../src/core/landmarks';
import { SubjectTracker } from '../src/core/subjectTracker';
import { clientToVideo } from '../src/ui/coords';

/** A person centred at (cx, cy) with a torso of length `size` (normalized image coords). */
function person(cx: number, cy: number, size: number): Point3[] {
  const lm: Point3[] = Array.from({ length: 33 }, () => ({ x: cx, y: cy, z: 0 }));
  const w = size / 3;
  lm[LM.L_SHOULDER] = { x: cx - w, y: cy - size / 2, z: 0 };
  lm[LM.R_SHOULDER] = { x: cx + w, y: cy - size / 2, z: 0 };
  lm[LM.L_HIP] = { x: cx - w, y: cy + size / 2, z: 0 };
  lm[LM.R_HIP] = { x: cx + w, y: cy + size / 2, z: 0 };
  lm[LM.NOSE] = { x: cx, y: cy - size, z: 0 };
  lm[LM.L_ANKLE] = { x: cx - w, y: cy + 1.6 * size, z: 0 };
  return lm;
}

describe('SubjectTracker', () => {
  it('starts with the largest (closest) person', () => {
    const t = new SubjectTracker();
    expect(t.select([person(0.2, 0.5, 0.1), person(0.7, 0.5, 0.25)])).toBe(1);
  });

  it('keeps following the same athlete when detection order changes', () => {
    const t = new SubjectTracker();
    const athlete = person(0.3, 0.5, 0.2);
    const other = person(0.75, 0.5, 0.22);
    expect(t.select([athlete, person(0.8, 0.5, 0.1)])).toBe(0);
    // Someone bigger walks in and MediaPipe lists them first: still the athlete.
    expect(t.select([other, person(0.32, 0.52, 0.2)])).toBe(1);
  });

  it('does not jump to another person when the athlete disappears', () => {
    const t = new SubjectTracker({ maxLostFrames: 3 });
    t.select([person(0.3, 0.5, 0.2)]);
    expect(t.select([person(0.8, 0.5, 0.2)])).toBeNull();
    expect(t.select([])).toBeNull();
  });

  it('re-acquires after being lost for too long', () => {
    const t = new SubjectTracker({ maxLostFrames: 2 });
    t.select([person(0.3, 0.5, 0.2)]);
    for (let i = 0; i < 3; i++) t.select([person(0.8, 0.5, 0.2)]);
    expect(t.select([person(0.8, 0.5, 0.2)])).toBe(0);
  });

  it('switches to a tapped person', () => {
    const t = new SubjectTracker();
    t.select([person(0.3, 0.5, 0.2), person(0.75, 0.5, 0.1)]);
    t.pickAt(0.75, 0.5);
    expect(t.select([person(0.3, 0.5, 0.2), person(0.75, 0.5, 0.1)])).toBe(1);
    expect(t.select([person(0.3, 0.5, 0.2), person(0.76, 0.5, 0.1)])).toBe(1);
  });
});

describe('clientToVideo', () => {
  const rect = { left: 0, top: 0, width: 800, height: 400 }; // 4:3 video letterboxed left/right
  it('maps the centre to the centre', () => {
    expect(clientToVideo(400, 200, rect, 640, 480, false)).toEqual({ x: 0.5, y: 0.5 });
  });
  it('undoes the letterbox and the mirror', () => {
    // shown width 533.3, offset 133.3: the left edge of the picture is x=133.3
    const p = clientToVideo(133.34, 0, rect, 640, 480, true)!;
    expect(p.x).toBeCloseTo(1, 3);
    expect(p.y).toBeCloseTo(0);
  });
  it('ignores clicks on the bars', () => {
    expect(clientToVideo(50, 200, rect, 640, 480, false)).toBeNull();
  });
});
