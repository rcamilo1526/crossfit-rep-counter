import { angleDeg } from '../angles';
import { isAbove } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Wall ball / thruster: a squat that only counts when it finishes with the arms overhead.
export const wallBall: ExerciseDef = {
  id: 'wallBall',
  name: 'Wall ball / Thruster',
  metricLabel: 'Knee angle',
  setupHint: 'Camera 2–3 m away at 45° to your side. Full body and arms overhead must be in frame.',
  startLabel: 'STAND TALL',
  config: {
    downThreshold: 100,
    upThreshold: 160,
    partialThreshold: 140,
    partialReason: 'Go deeper',
    topReason: 'Finish with arms overhead',
    dwellFrames: 2,
    minRepMs: 600,
  },
  measure(image, world) {
    const s = pickSide(
      image,
      { hip: LM.L_HIP, knee: LM.L_KNEE, ankle: LM.L_ANKLE, wrist: LM.L_WRIST },
      { hip: LM.R_HIP, knee: LM.R_KNEE, ankle: LM.R_ANKLE, wrist: LM.R_WRIST },
    );
    if (!s) return { ok: false, hint: 'Step back: legs and arms need to be visible' };
    const { hip, knee, ankle, wrist } = s.joints;
    const value = angleDeg(world[hip], world[knee], world[ankle]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    const topOk = isAbove(image[wrist], image[LM.NOSE]);
    return { ok: true, value, side: s.side, topOk };
  },
};
