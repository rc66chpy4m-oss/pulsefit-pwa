import { ExerciseCoachingGuide } from '../types';
import { PRESS_GUIDES } from './coachingPlusPress';
import { PULL_GUIDES } from './coachingPlusPull';
import { CORE_GUIDES, SHOULDER_GUIDES } from './coachingPlusCore';
import { FULL_GUIDES } from './coachingPlusFull';
import { LEG_GUIDES } from './coachingPlusLegs';
import { EQUIPMENT_COACHING } from './exerciseCoachingEquipment';
import { COACHING_PART_A } from './exerciseCoachingPartA';
import { COACHING_PART_B } from './exerciseCoachingPartB';

export const EXERCISE_COACHING: Record<string, ExerciseCoachingGuide> = {
  ...COACHING_PART_A,
  ...COACHING_PART_B,
  ...EQUIPMENT_COACHING,
  ...PRESS_GUIDES,
  ...PULL_GUIDES,
  ...SHOULDER_GUIDES,
  ...CORE_GUIDES,
  ...LEG_GUIDES,
  ...FULL_GUIDES,
};

export function getExerciseCoaching(exerciseId: string): ExerciseCoachingGuide {
  return EXERCISE_COACHING[exerciseId] ?? EXERCISE_COACHING.standard_pushup;
}
