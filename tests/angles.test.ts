import { describe, expect, it } from 'vitest';
import { angleDeg } from '../src/core/angles';

const p = (x: number, y: number, z = 0) => ({ x, y, z });

describe('angleDeg', () => {
  it('returns 90 for a right angle', () => {
    expect(angleDeg(p(1, 0), p(0, 0), p(0, 1))).toBeCloseTo(90);
  });
  it('returns 180 for a straight line', () => {
    expect(angleDeg(p(0, 1), p(0, 0), p(0, -1))).toBeCloseTo(180);
  });
  it('works in 3D', () => {
    expect(angleDeg(p(1, 0, 0), p(0, 0, 0), p(0, 0, 1))).toBeCloseTo(90);
  });
  it('returns NaN for degenerate input', () => {
    expect(angleDeg(p(0, 0), p(0, 0), p(1, 1))).toBeNaN();
  });
});
