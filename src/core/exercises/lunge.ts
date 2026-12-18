import { angleDeg } from '../angles';
import { horizontalDist } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Metric: knee angle of the best-visible leg (both knees bend in a lunge). Each leg counts as a rep.
export const lunge: ExerciseDef = {
  id: 'lunge',
  name: 'Lunge',
  metricLabel: 'Knee angle',
  setupHint: '2–3 m away, hip height, side-on. Hips to ankles in view.',
  startLabel: 'STAND TALL',
  config: {
    downThreshold: 100,
    upThreshold: 150,
    partialThreshold: 130,
    partialReason: 'Back knee down',
    dwellFrames: 2,
    minRepMs: 500,
  },
  measure(image, world) {
    const leg = pickSide(
      image,
      { hip: LM.L_HIP, knee: LM.L_KNEE, ankle: LM.L_ANKLE },
      { hip: LM.R_HIP, knee: LM.R_KNEE, ankle: LM.R_ANKLE },
    );
    if (!leg) return { ok: false, hint: 'Step back. Show your legs.' };
    const { hip, knee, ankle } = leg.joints;
    const value = angleDeg(world[hip], world[knee], world[ankle]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still.' };
    // A lunge bottom needs a split stance: feet far apart front-to-back relative to leg length.
    const legLength = Math.hypot(world[hip].x - world[ankle].x, world[hip].y - world[ankle].y, world[hip].z - world[ankle].z);
    const split = horizontalDist(world[LM.L_ANKLE], world[LM.R_ANKLE]) > 0.6 * legLength;
    return { ok: true, value, side: leg.side, bottomOk: split };
  },
};
