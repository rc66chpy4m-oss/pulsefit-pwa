import { getExerciseById } from '../data/exercises';
import { AppData, BenchmarkEntry, PushupVariant, getTodayDateString } from '../types';

/** Max tests done with the camera, and the daily challenge counted with it */

type BenchmarkField = 'pushupsMax' | 'squatsMax' | 'plankMaxSec' | 'pullupsMax';

export interface MaxTest {
  id: 'pushups' | 'pullups' | 'squats' | 'dips' | 'plank';
  label: string;
  exerciseId: string;
  /** Value of the monthly check-up it can improve */
  field?: BenchmarkField;
}

/** The test is done with the push-up the last check-up was done with, so both can be compared */
const PUSHUP_OF: Record<PushupVariant, string> = {
  wall: 'wall_pushup',
  incline: 'incline_pushup',
  knee: 'knee_pushup',
  standard: 'standard_pushup',
  diamond_decline: 'diamond_pushup',
  unknown: 'standard_pushup',
};

const lastBenchmark = (data: AppData): BenchmarkEntry | undefined => data.benchmarksHistory[data.benchmarksHistory.length - 1];

export function maxTests(data: AppData): MaxTest[] {
  return [
    { id: 'pushups', label: 'Pompes', exerciseId: PUSHUP_OF[lastBenchmark(data)?.pushupsVariant ?? 'standard'] ?? 'standard_pushup', field: 'pushupsMax' },
    { id: 'pullups', label: 'Tractions', exerciseId: 'pullup_pronated', field: 'pullupsMax' },
    { id: 'squats', label: 'Squats', exerciseId: 'bodyweight_squat', field: 'squatsMax' },
    { id: 'dips', label: 'Dips', exerciseId: data.profile.equipment.includes('dip_bars') ? 'parallel_bar_dips' : 'chair_dips' },
    { id: 'plank', label: 'Gainage', exerciseId: 'forearm_plank', field: 'plankMaxSec' },
  ];
}

/** Best result known so far, 0 when there is none */
export function bestSoFar(data: AppData, test: MaxTest): number {
  const benchmark = test.field ? lastBenchmark(data)?.[test.field] ?? 0 : 0;
  return Math.max(benchmark, data.personalRecords[test.exerciseId]?.bestValue ?? 0);
}

/** Saves a beaten max: personal record, and a new check-up with the other values unchanged */
export function saveMaxTest(data: AppData, test: MaxTest, value: number): AppData {
  const exercise = getExerciseById(test.exerciseId);
  if (!exercise || value < 1) return data;
  const next = { ...data };

  if (value > (data.personalRecords[test.exerciseId]?.bestValue ?? 0)) {
    next.personalRecords = {
      ...data.personalRecords,
      [test.exerciseId]: {
        exerciseId: test.exerciseId,
        exerciseName: exercise.name,
        bestValue: value,
        isTimed: exercise.isTimed,
        achievedAt: new Date().toISOString(),
      },
    };
  }

  const last = lastBenchmark(data);
  if (test.field && last && value > (last[test.field] ?? 0)) {
    const entry: BenchmarkEntry = { ...last, date: getTodayDateString(), [test.field]: value };
    // Several tests on the same day make one check-up. The very first one stays as the starting point.
    const sameDay = last.date === entry.date && data.benchmarksHistory.length > 1;
    next.benchmarksHistory = [...(sameDay ? data.benchmarksHistory.slice(0, -1) : data.benchmarksHistory), entry];
  }
  return next;
}

/** Exercise the camera should watch for the daily challenge, if it can */
export function challengeExerciseId(data: AppData): string | null {
  const name = data.dailyGoals.challengeExercise.toLowerCase();
  const found = (
    [
      [/pompe/, maxTests(data)[0].exerciseId],
      [/traction/, 'pullup_pronated'],
      [/squat/, 'bodyweight_squat'],
      [/dip/, maxTests(data)[3].exerciseId],
      [/fente/, 'reverse_lunge'],
    ] as const
  ).find(([pattern]) => pattern.test(name));
  return found ? found[1] : null;
}
