import { hipAngleDeg, isAbove, torsoTiltDeg } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Metric: torso tilt from horizontal (~90° standing, ~0° chest on the floor).
// The rep finishes standing tall with the hands above the shoulders (jump + clap).
export const burpee: ExerciseDef = {
  id: 'burpee',
  name: 'Burpee',
  metricLabel: 'Torso tilt',
  setupHint: 'Camera 3 m away at hip height, pointing at your side, so you stay in frame lying down and jumping.',
  startLabel: 'STAND',
  config: {
    downThreshold: 30,
    upThreshold: 60,
    partialThreshold: 45,
    partialReason: 'Chest to the floor',
    topReason: 'Jump and clap overhead',
    dwellFrames: 2,
    minRepMs: 1200,
  },
  measure(image, world) {
    const s = pickSide(
      image,
      { shoulder: LM.L_SHOULDER, hip: LM.L_HIP, knee: LM.L_KNEE, wrist: LM.L_WRIST },
      { shoulder: LM.R_SHOULDER, hip: LM.R_HIP, knee: LM.R_KNEE, wrist: LM.R_WRIST },
    );
    if (!s) return { ok: false, hint: 'Step back: your whole body needs to be visible' };
    const { shoulder, hip, knee, wrist } = s.joints;
    const value = torsoTiltDeg(world[shoulder], world[hip]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    const topOk = hipAngleDeg(world[shoulder], world[hip], world[knee]) > 150 && isAbove(image[wrist], image[shoulder]);
    return { ok: true, value, side: s.side, topOk };
  },
};
