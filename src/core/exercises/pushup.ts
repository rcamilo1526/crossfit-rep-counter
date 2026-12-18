import { angleDeg } from '../angles';
import { LM } from '../landmarks';
import { torsoTiltDeg } from '../body';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Gates push-up counting so arm movements while standing don't count as reps.
/** Max torso tilt from horizontal (degrees) to count as being in push-up position. */
const MAX_TORSO_TILT = 45;

// Metric: elbow angle (shoulder-elbow-wrist). ~170° at lockout, < 90° with chest near the floor.
export const pushup: ExerciseDef = {
  id: 'pushup',
  name: 'Push-up',
  metricLabel: 'Elbow angle',
  setupHint: 'Camera on the floor, 2 m away, side-on. Shoulders to hips in view.',
  startLabel: 'PLANK UP',
  config: {
    downThreshold: 90,
    upThreshold: 155,
    partialThreshold: 130,
    partialReason: 'Chest lower',
    dwellFrames: 2,
    minRepMs: 400,
  },
  measure(image, world) {
    const arm = pickSide(
      image,
      { shoulder: LM.L_SHOULDER, elbow: LM.L_ELBOW, wrist: LM.L_WRIST, hip: LM.L_HIP },
      { shoulder: LM.R_SHOULDER, elbow: LM.R_ELBOW, wrist: LM.R_WRIST, hip: LM.R_HIP },
    );
    if (!arm) return { ok: false, hint: 'Turn sideways. Show arms and hips.' };
    const { shoulder, elbow, wrist, hip } = arm.joints;
    if (torsoTiltDeg(world[shoulder], world[hip]) > MAX_TORSO_TILT) {
      return { ok: false, hint: 'Get in plank' };
    }
    const value = angleDeg(world[shoulder], world[elbow], world[wrist]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still.' };
    return { ok: true, value, side: arm.side };
  },
};

export { torsoTiltDeg };
