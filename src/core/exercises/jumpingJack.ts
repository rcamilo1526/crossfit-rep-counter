import { armRaiseDeg, horizontalDist } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { allVisible } from './visibility';

const REQUIRED = [LM.L_SHOULDER, LM.R_SHOULDER, LM.L_WRIST, LM.R_WRIST, LM.L_HIP, LM.R_HIP, LM.L_ANKLE, LM.R_ANKLE];

// Metric: 180° − average arm raise, so it is HIGH with arms down (start) and LOW with arms overhead.
export const jumpingJack: ExerciseDef = {
  id: 'jumpingJack',
  name: 'Jumping jack',
  metricLabel: '180° − arm raise',
  setupHint: 'Face the camera, 2–3 m away. Your whole body, arms overhead included, must be in frame.',
  startLabel: 'ARMS DOWN',
  config: {
    downThreshold: 50,
    upThreshold: 135,
    partialThreshold: 90,
    partialReason: 'Arms all the way up',
    dwellFrames: 2,
    minRepMs: 300,
  },
  measure(image, world) {
    if (!allVisible(image, REQUIRED)) return { ok: false, hint: 'Face the camera: your whole body needs to be visible' };
    const raiseL = armRaiseDeg(world[LM.L_HIP], world[LM.L_SHOULDER], world[LM.L_WRIST]);
    const raiseR = armRaiseDeg(world[LM.R_HIP], world[LM.R_SHOULDER], world[LM.R_WRIST]);
    const value = 180 - (raiseL + raiseR) / 2;
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    const shoulderWidth = horizontalDist(world[LM.L_SHOULDER], world[LM.R_SHOULDER]);
    const feetApart = horizontalDist(world[LM.L_ANKLE], world[LM.R_ANKLE]) > 1.2 * shoulderWidth;
    return { ok: true, value, side: 'both', bottomOk: feetApart };
  },
};
