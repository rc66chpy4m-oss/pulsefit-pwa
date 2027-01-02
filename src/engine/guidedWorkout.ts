import { getExerciseById } from '../data/exercises';
import type { WorkingExercise } from '../services/activeWorkoutStore';
import { spokenResult, spokenTime } from './poseCoach';

/**
 * Order of a workout led by the camera: set, rest, next set, next exercise, end. Pure functions, used by
 * the workout screen and replayed by scripts/verify-coach.mjs.
 */

export function logSets(items: WorkingExercise[], index: number, value: number, count = 1): WorkingExercise[] {
  const timestamp = new Date().toISOString();
  return items.map((item, i) =>
    i === index
      ? {
          ...item,
          logs: [
            ...item.logs,
            ...Array.from({ length: count }, (_, n) => ({
              setNumber: item.logs.length + n + 1,
              value: Math.max(1, value),
              completed: true,
              timestamp,
            })),
          ],
        }
      : item
  );
}

/** Corrects the last set that was logged */
export function adjustLastSet(items: WorkingExercise[], index: number, delta: number): WorkingExercise[] {
  return items.map((item, i) =>
    i === index && item.logs.length > 0
      ? { ...item, logs: item.logs.map((log, n) => (n === item.logs.length - 1 ? { ...log, value: Math.max(1, log.value + delta) } : log)) }
      : item
  );
}

const isOpen = (item: WorkingExercise): boolean => item.logs.length < item.sets;

/** Exercise of the next set to do, from a position in the workout. null = the workout is over */
export function nextOpenExercise(items: WorkingExercise[], from: number): number | null {
  const index = items.findIndex((item, i) => i >= from && isOpen(item));
  return index === -1 ? null : index;
}

/** What the voice says once a set is saved */
export function setDoneText(items: WorkingExercise[], index: number, next: number | null): string {
  const item = items[index];
  const exercise = getExerciseById(item.exerciseId);
  const value = item.logs[item.logs.length - 1]?.value ?? 0;
  const done = `Série validée, ${spokenResult(value, Boolean(exercise?.isTimed))} !`;
  if (next === null) return `${done} Séance terminée, bravo !`;
  const rest = item.restSeconds > 0 ? ` Repos ${spokenTime(item.restSeconds)}.` : '';
  const change = next !== index ? ` Ensuite : ${getExerciseById(items[next].exerciseId)?.name ?? 'exercice suivant'}.` : '';
  return `${done}${rest}${change}`;
}

export const restEndText = (items: WorkingExercise[], next: number): string =>
  `Prêt pour la série suivante : ${getExerciseById(items[next].exerciseId)?.name ?? 'exercice suivant'}`;
