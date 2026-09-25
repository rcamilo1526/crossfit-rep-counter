import { angleDeg } from '../angles';
import { isAbove } from '../body';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Metric: elbow angle (~165° dead hang, small at the top). Bottom of the metric needs chin over the bar.
export const pullup: ExerciseDef = {
  id: 'pullup',
  name: 'Pull-up',
  metricLabel: 'Elbow angle',
  setupHint: 'Face the camera from 2–3 m away, framed so the bar, your hands and your head are all visible.',
  startLabel: 'DEAD HANG',
  config: {
    downThreshold: 100,
    upThreshold: 145,
    partialThreshold: 125,
    partialReason: 'Chin over the bar',
    dwellFrames: 2,
    minRepMs: 600,
  },
  measure(image, world) {
    const arm = pickSide(
      image,
      { shoulder: LM.L_SHOULDER, elbow: LM.L_ELBOW, wrist: LM.L_WRIST },
      { shoulder: LM.R_SHOULDER, elbow: LM.R_ELBOW, wrist: LM.R_WRIST },
    );
    if (!arm) return { ok: false, hint: 'Face the camera: shoulders, elbows and hands need to be visible' };
    const { shoulder, elbow, wrist } = arm.joints;
    // Only count while hanging (hands above shoulders), so other arm movements are ignored.
    if (!isAbove(image[wrist], image[shoulder])) return { ok: false, hint: 'Hang from the bar' };
    const value = angleDeg(world[shoulder], world[elbow], world[wrist]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    const bottomOk = isAbove(image[LM.NOSE], image[wrist]);
    return { ok: true, value, side: arm.side, bottomOk };
  },
};
