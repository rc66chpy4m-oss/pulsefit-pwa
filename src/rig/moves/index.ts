import type { Movement } from '../types';
import { dumbbellCurl } from './arms';
import { standardPushup } from './press';
import { pronatedPullup } from './pull';

export const MOVEMENTS: readonly Movement[] = [standardPushup, pronatedPullup, dumbbellCurl];

const byId = new Map(MOVEMENTS.map((movement) => [movement.id, movement]));

/** Exercises without a movement yet still use the previous diagram. */
export function getMovement(exerciseId: string): Movement | undefined {
  return byId.get(exerciseId);
}
