import { angleDeg } from '../angles';
import { LM } from '../landmarks';
import type { ExerciseDef } from './types';
import { pickSide } from './visibility';

// Metric: knee angle (hip-knee-ankle). ~175° standing, < 100° at/below parallel.
export const squat: ExerciseDef = {
  id: 'squat',
  name: 'Air squat',
  metricLabel: 'Knee angle',
  setupHint: 'Camera 2–3 m away at hip height, to your side or at 45°. Hips, knees and ankles must be visible.',
  startLabel: 'STAND TALL',
  config: {
    downThreshold: 100,
    upThreshold: 160,
    partialThreshold: 140,
    partialReason: 'Go deeper',
    dwellFrames: 2,
    minRepMs: 500,
  },
  measure(image, world) {
    const leg = pickSide(
      image,
      { hip: LM.L_HIP, knee: LM.L_KNEE, ankle: LM.L_ANKLE },
      { hip: LM.R_HIP, knee: LM.R_KNEE, ankle: LM.R_ANKLE },
    );
    if (!leg) return { ok: false, hint: 'Step back: your hips, knees and ankles need to be visible' };
    const { hip, knee, ankle } = leg.joints;
    const value = angleDeg(world[hip], world[knee], world[ankle]);
    if (Number.isNaN(value)) return { ok: false, hint: 'Hold still, re-detecting…' };
    return { ok: true, value, side: leg.side };
  },
};
