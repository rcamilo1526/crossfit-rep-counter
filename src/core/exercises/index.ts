import { burpee } from './burpee';
import { jumpingJack } from './jumpingJack';
import { kbSwing } from './kbSwing';
import { lunge } from './lunge';
import { pullup } from './pullup';
import { pushup } from './pushup';
import { situp } from './situp';
import { squat } from './squat';
import type { ExerciseDef } from './types';
import { wallBall } from './wallBall';

/** Picker order. */
export const EXERCISES: ExerciseDef[] = [squat, pushup, situp, pullup, lunge, jumpingJack, kbSwing, wallBall, burpee];

export function getExercise(id: string | null): ExerciseDef {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];
}

export type { ExerciseDef, Measurement } from './types';
