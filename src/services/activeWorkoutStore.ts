import { CompletedWorkout, EnergyCheckIn, PlannedExercise, RpeFeedback, SetLog, WorkoutSession } from '../types';

export interface WorkingExercise extends PlannedExercise {
  logs: SetLog[];
  rpe?: RpeFeedback;
}

/** Everything needed to put the user back exactly where the workout stopped. */
export interface ActiveWorkoutSnapshot {
  version: 1;
  programId: string;
  session: WorkoutSession;
  energy: EnergyCheckIn;
  /** Training time so far. Time spent with the app closed is not counted. */
  elapsedMs: number;
  savedAt: number;
  items: WorkingExercise[];
  currentIndex: number;
  restEndTime: number | null;
  /** Set once the workout is finished but not saved to the history yet. */
  completed: CompletedWorkout | null;
}

/** Separate key: saved data, backups and the Drive file are untouched. */
const KEY = 'pulsefit_active_workout_v1';
const MAX_AGE_MS = 36 * 60 * 60 * 1000;

export function loadActiveWorkout(): ActiveWorkoutSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as ActiveWorkoutSnapshot;
    const usable =
      snapshot?.version === 1 &&
      Array.isArray(snapshot.items) &&
      snapshot.items.length > 0 &&
      Date.now() - snapshot.savedAt < MAX_AGE_MS;
    if (!usable) {
      localStorage.removeItem(KEY);
      return null;
    }
    return {
      ...snapshot,
      currentIndex: Math.min(Math.max(0, snapshot.currentIndex), snapshot.items.length - 1),
    };
  } catch {
    return null;
  }
}

export function saveActiveWorkout(snapshot: ActiveWorkoutSnapshot): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    // Storage full: the workout continues, it just cannot be resumed
  }
}

export function clearActiveWorkout(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
