import { hipAngleDeg, torsoTiltDeg } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Metric: hip angle (shoulder-hip-knee). ~135° lying back (butterfly / knees up), < 70° sitting up.
export const situp: ExerciseDef = {
  id: 'situp',
  name: 'Sit-up',
  metricLabel: 'Hip angle',
  setupHint: 'Camera on the floor 2 m away, pointing at your side. Shoulders, hips and knees must be visible.',
  startLabel: 'LIE BACK',
  config: {
    downThreshold: 70,
    upThreshold: 115,
    partialThreshold: 95,
    partialReason: 'Sit all the way up',
    topReason: 'Shoulders to the floor',
    dwellFrames: 2,
    minRepMs: 600,
  },
  measure(image, world) {
    const s = pickSide(
      image,
      { shoulder: LM.L_SHOULDER, hip: LM.L_HIP, knee: LM.L_KNEE },
      { shoulder: LM.R_SHOULDER, hip: LM.R_HIP, knee: LM.R_KNEE },
    );
    if (!s) return { ok: false, hint: 'Turn sideways: shoulders, hips and knees need to be visible' };
    const { shoulder, hip, knee } = s.joints;
    const value = hipAngleDeg(world[shoulder], world[hip], world[knee]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    // The rep only finishes with the torso back on the floor.
    const topOk = torsoTiltDeg(world[shoulder], world[hip]) < 35;
    return { ok: true, value, side: s.side, topOk };
  },
};
