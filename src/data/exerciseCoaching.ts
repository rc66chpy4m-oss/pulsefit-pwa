import { ExerciseCoachingGuide } from '../types';
import { COACHING_PART_A } from './exerciseCoachingPartA';
import { COACHING_PART_B } from './exerciseCoachingPartB';
import { EQUIPMENT_COACHING } from './exerciseCoachingEquipment';

export const EXERCISE_COACHING: Record<string, ExerciseCoachingGuide> = {
  ...COACHING_PART_A,
  ...COACHING_PART_B,
  ...EQUIPMENT_COACHING,
};

export function getExerciseCoaching(exerciseId: string): ExerciseCoachingGuide {
  return EXERCISE_COACHING[exerciseId] ?? EXERCISE_COACHING.standard_pushup;
}
