import { angleDeg } from './angles';
import { LM, type Point3 } from './landmarks';
import type { RepCounterConfig } from './repCounter';

export const SQUAT_CONFIG: RepCounterConfig = {
  downThreshold: 100, // knee angle at (roughly) parallel
  upThreshold: 160, // hips and knees open
  partialThreshold: 140,
  dwellFrames: 2,
  minRepMs: 500,
};

const MIN_VISIBILITY = 0.5;

export interface SquatFeatures {
  kneeAngle: number;
  side: 'left' | 'right';
}

const vis = (p: Point3) => p.visibility ?? 1;

/**
 * Compute the knee angle from the leg the camera sees best.
 * `image` = normalized landmarks (carry visibility), `world` = metric 3D landmarks (used for angles).
 * Returns null when the legs aren't visible enough.
 */
export function squatFeatures(image: Point3[], world: Point3[]): SquatFeatures | null {
  const legs = [
    { side: 'left' as const, hip: LM.L_HIP, knee: LM.L_KNEE, ankle: LM.L_ANKLE },
    { side: 'right' as const, hip: LM.R_HIP, knee: LM.R_KNEE, ankle: LM.R_ANKLE },
  ].map((leg) => ({
    ...leg,
    score: Math.min(vis(image[leg.hip]), vis(image[leg.knee]), vis(image[leg.ankle])),
  }));

  const best = legs[0].score >= legs[1].score ? legs[0] : legs[1];
  if (best.score < MIN_VISIBILITY) return null;

  const kneeAngle = angleDeg(world[best.hip], world[best.knee], world[best.ankle]);
  return Number.isNaN(kneeAngle) ? null : { kneeAngle, side: best.side };
}
