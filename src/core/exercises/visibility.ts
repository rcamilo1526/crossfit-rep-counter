import type { Point3 } from '../landmarks';
import type { Side } from './types';

export const MIN_VISIBILITY = 0.5;

const vis = (p: Point3) => p.visibility ?? 1;

/**
 * Pick the body side the camera sees best (side views often occlude the far limb).
 * Returns null when neither side has all required joints visible.
 */
export function pickSide<T extends Record<string, number>>(
  image: Point3[],
  left: T,
  right: T,
): { side: Side; joints: T } | null {
  const score = (joints: T) => Math.min(...Object.values(joints).map((i) => vis(image[i])));
  const l = score(left);
  const r = score(right);
  const best = l >= r ? { side: 'left' as const, joints: left, score: l } : { side: 'right' as const, joints: right, score: r };
  return best.score >= MIN_VISIBILITY ? { side: best.side, joints: best.joints } : null;
}

/** True when every listed landmark is visible enough. */
export function allVisible(image: Point3[], indices: number[]): boolean {
  return indices.every((i) => vis(image[i]) >= MIN_VISIBILITY);
}
