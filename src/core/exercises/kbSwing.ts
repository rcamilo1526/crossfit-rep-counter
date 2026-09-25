import { armRaiseDeg, hipAngleDeg } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// American swing. Metric: 180° − arm raise, HIGH with the bell between the legs, LOW overhead.
export const kbSwing: ExerciseDef = {
  id: 'kbSwing',
  name: 'KB swing',
  metricLabel: '180° − arm raise',
  setupHint: 'Camera 2–3 m away at hip height, pointing at your side. Keep the bell overhead in frame.',
  startLabel: 'HINGE',
  config: {
    downThreshold: 30,
    upThreshold: 120,
    partialThreshold: 80,
    partialReason: 'Bell all the way overhead',
    topReason: 'Hinge at the hips',
    dwellFrames: 2,
    minRepMs: 700,
  },
  measure(image, world) {
    const s = pickSide(
      image,
      { shoulder: LM.L_SHOULDER, wrist: LM.L_WRIST, hip: LM.L_HIP, knee: LM.L_KNEE },
      { shoulder: LM.R_SHOULDER, wrist: LM.R_WRIST, hip: LM.R_HIP, knee: LM.R_KNEE },
    );
    if (!s) return { ok: false, hint: 'Turn sideways: shoulders, wrists, hips and knees need to be visible' };
    const { shoulder, wrist, hip, knee } = s.joints;
    const value = 180 - armRaiseDeg(world[hip], world[shoulder], world[wrist]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    // Bell back between the legs only finishes a rep with a real hip hinge.
    const topOk = hipAngleDeg(world[shoulder], world[hip], world[knee]) < 140;
    return { ok: true, value, side: s.side, topOk };
  },
};
