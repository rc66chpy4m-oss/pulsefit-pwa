import { getExerciseById } from '../data/exercises';
import { ExerciseDefinition, PlannedExercise, UserProfile } from '../types';

/**
 * Single source for how long things take: one set, the rest after it, a whole session.
 * Everything depends on the exercise and on the person doing it.
 */

/* ---------- What the exercise is ---------- */

/** The target is done on one side, then again on the other. Alternated moves are not in this list. */
export const EACH_SIDE: ReadonlySet<string> = new Set([
  'side_plank', 'bulgarian_split_squat', 'db_bulgarian_squat', 'split_squat', 'single_leg_glute_bridge',
  'assisted_pistol_squat', 'pistol_squat', 'shrimp_squat', 'single_leg_deadlift', 'single_leg_calf_raise',
  'donkey_kick', 'chair_step_up', 'db_one_arm_row', 'db_concentration_curl', 'kb_clean_press', 'kb_snatch',
  'kb_turkish_getup', 'kb_suitcase_carry', 'band_pallof_press', 'band_woodchop', 'band_glute_kickback',
  'one_leg_l_sit', 'hip_flexor_stretch', 'hamstring_stretch', 'doorway_chest_stretch', 'ankle_wall_mobility',
  'open_book', 'pigeon_stretch', 'thread_the_needle', 'leg_swings', 'worlds_greatest_stretch',
]);

/** One joint does the work: recovers faster than a whole-body effort */
export const ISOLATION: ReadonlySet<string> = new Set([
  'standing_calf_raise', 'single_leg_calf_raise', 'db_calf_raise', 'donkey_kick', 'band_glute_kickback',
  'band_lateral_walk', 'machine_leg_curl', 'machine_leg_extension', 'db_lateral_raise', 'db_front_raise',
  'db_reverse_fly', 'band_lateral_raise', 'band_external_rotation', 'db_fly', 'db_incline_fly', 'cable_fly',
  'db_overhead_tricep', 'db_tricep_kickback', 'band_tricep_pushdown', 'cable_tricep_pushdown',
  'db_bicep_curl', 'db_hammer_curl', 'db_reverse_curl', 'bb_curl', 'db_incline_curl', 'db_concentration_curl',
  'band_curl', 'db_wrist_curl', 'db_shrug', 'band_pull_apart', 'band_face_pull', 'ring_face_pull',
  'band_straight_arm_pulldown', 'wall_angel', 'wyt_floor', 'scapular_pushup', 'scapular_pullup',
]);

/** Seconds per rep when the written tempo is a description rather than three durations */
export const DESCRIBED_TEMPO: Readonly<Record<string, number>> = {
  wyt_floor: 6, jump_squat: 3, jump_lunge: 3, slow_mountain_climber: 3, silent_burpee: 7, cat_cow: 7,
  worlds_greatest_stretch: 11, negative_pullup: 8, muscle_up_bar: 5, kb_swing: 2, kb_clean_press: 5,
  clap_pushup: 3, hindu_pushup: 5, wall_walk: 14, kb_halo: 5, bicycle_crunch: 2, russian_twist: 2,
  hamstring_walkout: 7, band_lateral_walk: 4, burpee_jump: 5, skater_hops: 2, inchworm: 9,
  kb_turkish_getup: 24, kb_snatch: 4, db_thruster: 4, hip_90_90: 4, leg_swings: 1.5, band_dislocates: 6,
};

/** Breath and reset between two reps */
const BETWEEN_REPS = 0.5;
const SWITCH_SIDES = 5;

const writtenSeconds = (tempo: string): number[] =>
  [...tempo.matchAll(/(\d+(?:[.,]\d+)?)\s*s/g)].map((match) => Number(match[1].replace(',', '.')));

export function repSeconds(exercise: ExerciseDefinition): number {
  const described = DESCRIBED_TEMPO[exercise.id];
  if (described) return described;
  const written = writtenSeconds(exercise.tempo);
  return written.length === 3 ? written.reduce((sum, s) => sum + s, BETWEEN_REPS) : 4;
}

const needs = (exercise: ExerciseDefinition, ...gear: ExerciseDefinition['equipmentRequired']): boolean =>
  exercise.equipmentRequired.some((item) => gear.includes(item));

type Demand = 'heavy' | 'compound' | 'light' | 'mobility';

export function demandOf(exercise: ExerciseDefinition): Demand {
  if (exercise.category === 'mobility') return 'mobility';
  if (ISOLATION.has(exercise.id)) return 'light';
  if (exercise.category === 'core') return exercise.difficulty >= 4 ? 'compound' : 'light';
  return exercise.difficulty >= 4 || needs(exercise, 'barbell', 'pullup_bar', 'dip_bars') ? 'heavy' : 'compound';
}

/* ---------- Who is doing it ---------- */

const PACE: Record<UserProfile['experienceLevel'], number> = { never: 1.15, beginner: 1.05, intermediate: 1, advanced: 0.95 };

const REST_BY_GOAL: Record<UserProfile['goal'], number> = {
  strength: 120,
  explosive: 105,
  muscle: 80,
  fitness: 65,
  endurance: 45,
  fat_loss: 45,
};
const REST_BY_DEMAND: Record<Demand, number> = { heavy: 1.2, compound: 1, light: 0.75, mobility: 0 };
const REST_BY_LEVEL: Record<UserProfile['experienceLevel'], number> = { never: 1.2, beginner: 1.1, intermediate: 1, advanced: 0.9 };
/** How hard 45 seconds of cardio felt */
const REST_BY_CARDIO: Record<UserProfile['cardioLevel'], number> = { easy: 0.92, moderate: 1, hard: 1.12 };

export const needsRecovery = (profile: UserProfile): boolean =>
  profile.recovery.sleepHours === 'under_6h' || profile.recovery.stressLevel === 'high';

/** Effort of one set, both sides included */
export function setSeconds(exercise: ExerciseDefinition, target: number, profile: UserProfile): number {
  const pace = PACE[profile.experienceLevel] * (profile.age >= 60 ? 1.05 : 1);
  const side = exercise.isTimed ? target : target * repSeconds(exercise) * pace;
  return EACH_SIDE.has(exercise.id) ? side * 2 + SWITCH_SIDES : side;
}

/** Recommended rest between two sets */
export function restSecondsFor(exercise: ExerciseDefinition, target: number, profile: UserProfile): number {
  const demand = demandOf(exercise);
  if (demand === 'mobility') return 15;

  let rest =
    REST_BY_GOAL[profile.goal] *
    REST_BY_DEMAND[demand] *
    REST_BY_LEVEL[profile.experienceLevel] *
    REST_BY_CARDIO[profile.cardioLevel];
  if (profile.preferences.intensityPreference === 'challenging') rest *= 0.92;
  if (profile.age >= 50) rest *= 1.1;
  // One side recovers while the other works
  if (EACH_SIDE.has(exercise.id)) rest *= 0.85;

  const effort = setSeconds(exercise, target, profile);
  if (effort > 75) rest *= 1.1;
  else if (effort < 20) rest *= 0.9;

  if (profile.preferences.trainingStyle === 'circuit') rest -= 30;
  else if (profile.preferences.trainingStyle === 'micro') rest = Math.min(rest, 60);
  if (needsRecovery(profile)) rest += 15;

  return Math.max(20, Math.min(180, Math.round(rest / 5) * 5));
}

/** Getting in place for an exercise: find the position, pick up or load the equipment */
function setupSeconds(exercise: ExerciseDefinition, profile: UserProfile): number {
  const base = needs(exercise, 'barbell')
    ? 50
    : exercise.equipmentRequired.some((item) => item !== 'bodyweight')
      ? 30
      : 15;
  return profile.experienceLevel === 'never' ? base * 1.4 : base;
}

/* ---------- Whole exercise, whole session ---------- */

type Plan = Pick<PlannedExercise, 'exerciseId' | 'sets' | 'targetValue' | 'restSeconds'>;

/** From the first set to the end of the last one. The rest that follows belongs to the changeover. */
export function exerciseSeconds(plan: Plan, profile: UserProfile): number {
  const exercise = getExerciseById(plan.exerciseId);
  if (!exercise) return 0;
  return plan.sets * setSeconds(exercise, plan.targetValue, profile) + Math.max(0, plan.sets - 1) * plan.restSeconds;
}

export function sessionSeconds(exercises: readonly Plan[], profile: UserProfile): number {
  let total = 0;
  let previous: Plan | undefined;
  for (const plan of exercises) {
    const exercise = getExerciseById(plan.exerciseId);
    if (!exercise) continue;
    // You rest while moving on to the next exercise, whichever takes longer
    total += Math.max(previous?.restSeconds ?? 0, setupSeconds(exercise, profile));
    total += exerciseSeconds(plan, profile);
    previous = plan;
  }
  return total;
}

export const sessionMinutes = (exercises: readonly Plan[], profile: UserProfile): number =>
  Math.max(1, Math.round(sessionSeconds(exercises, profile) / 60));
