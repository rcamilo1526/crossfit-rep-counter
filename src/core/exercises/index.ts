import { pushup } from './pushup';
import { squat } from './squat';
import type { ExerciseDef } from './types';

export const EXERCISES: ExerciseDef[] = [squat, pushup];

export function getExercise(id: string | null): ExerciseDef {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0];
}

export type { ExerciseDef, Measurement } from './types';
