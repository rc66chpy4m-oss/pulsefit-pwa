import type { ExerciseDefinition } from '../../types';
import { buildMovement } from '../movement';
import type { MoveSpec, Movement } from '../types';
import { PRESS } from './press';

export const SPECS: Record<string, MoveSpec> = { ...PRESS };

const built = new Map<string, Movement>();

/** Movement of an exercise, prepared on first use */
export function getMovement(exercise: ExerciseDefinition): Movement | undefined {
  const spec = SPECS[exercise.id];
  if (!spec) return undefined;
  let movement = built.get(exercise.id);
  if (!movement) built.set(exercise.id, (movement = buildMovement(exercise, spec)));
  return movement;
}
