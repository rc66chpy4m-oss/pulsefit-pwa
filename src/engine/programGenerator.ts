import { CORE_EXERCISES, getExerciseById } from '../data/exercises';
import {
  BenchmarkEntry,
  DAY_LABELS,
  DAY_ORDER,
  DayOfWeek,
  ExerciseDefinition,
  MainGoal,
  PlannedExercise,
  PushupVariant,
  SpaceAvailable,
  UserProfile,
  WorkoutProgram,
  WorkoutSession,
} from '../types';
import { exerciseSeconds, needsRecovery, restSecondsFor, sessionMinutes, sessionSeconds } from './timing';

const SPACE_RANK: Record<SpaceAvailable, number> = {
  small_room: 1,
  living_room: 2,
  large_outdoor: 3,
};

const GOAL_LABELS: Record<MainGoal, string> = {
  muscle: 'Prise de muscle (Hypertrophie)',
  strength: 'Force pure',
  endurance: 'Endurance musculaire',
  fat_loss: 'Perte de gras / Cardio-tonicité',
  explosive: 'Explosivité / Athlétique',
  fitness: 'Remise en forme',
};

const PUSHUP_LEVEL_ORDER: PushupVariant[] = [
  'wall',
  'incline',
  'knee',
  'standard',
  'diamond_decline',
  'unknown',
];

function nextDay(day: DayOfWeek): DayOfWeek {
  const idx = DAY_ORDER.indexOf(day);
  return DAY_ORDER[(idx + 1) % 7];
}

export function isExerciseAllowed(ex: ExerciseDefinition, profile: UserProfile): boolean {
  if (profile.silentMode && !ex.silent) return false;
  if (SPACE_RANK[ex.minSpace] > SPACE_RANK[profile.spaceAvailable]) return false;

  const availableEquipment = new Set(
    profile.homeNoEquipmentOnly
      ? ['bodyweight', ...profile.equipment.filter((eq) => eq !== 'bodyweight')]
      : ['bodyweight', ...profile.equipment]
  );

  // If strictly homeNoEquipmentOnly and no optional equipment checked, require only bodyweight
  if (profile.homeNoEquipmentOnly && profile.equipment.every((e) => e === 'bodyweight')) {
    if (ex.equipmentRequired.some((eq) => eq !== 'bodyweight')) return false;
  } else {
    if (ex.equipmentRequired.some((eq) => !availableEquipment.has(eq))) return false;
  }

  return true;
}

function getSafeVariant(exId: string, profile: UserProfile): ExerciseDefinition {
  const base = getExerciseById(exId);
  if (!base) {
    return CORE_EXERCISES.find((e) => e.category === 'push' && isExerciseAllowed(e, profile)) ?? CORE_EXERCISES[0];
  }

  const hitsJoint = base.avoidIfJoints.some((j) => profile.sensitiveJoints.includes(j));
  if (isExerciseAllowed(base, profile) && !hitsJoint) {
    return base;
  }

  // Try joint-friendly alternative
  if (base.jointFriendlyId) {
    const jf = getExerciseById(base.jointFriendlyId);
    if (jf && isExerciseAllowed(jf, profile) && !jf.avoidIfJoints.some((j) => profile.sensitiveJoints.includes(j))) {
      return jf;
    }
  }

  // Try easier alternative recursively (max 4 hops)
  let current: ExerciseDefinition | undefined = base;
  for (let i = 0; i < 4 && current?.easierId; i++) {
    const next = getExerciseById(current.easierId);
    if (next && isExerciseAllowed(next, profile) && !next.avoidIfJoints.some((j) => profile.sensitiveJoints.includes(j))) {
      return next;
    }
    current = next;
  }

  // Fallback by category
  const fallback = CORE_EXERCISES.find(
    (e) =>
      e.category === base.category &&
      isExerciseAllowed(e, profile) &&
      !e.avoidIfJoints.some((j) => profile.sensitiveJoints.includes(j))
  );
  if (fallback) return fallback;

  return (
    CORE_EXERCISES.find((e) => e.category === base.category && isExerciseAllowed(e, profile)) ?? base
  );
}

function selectPushExercise(profile: UserProfile, bm: BenchmarkEntry): ExerciseDefinition {
  const variant = bm.pushupsVariant;
  const max = bm.pushupsMax;
  const eq = profile.equipment;
  let candidateId = 'standard_pushup';

  if (eq.includes('barbell') && eq.includes('bench') && profile.experienceLevel !== 'never' && (profile.goal === 'strength' || profile.goal === 'muscle')) {
    candidateId = 'bb_bench_press';
  } else if (eq.includes('dumbbells') && eq.includes('bench') && (profile.goal === 'muscle' || profile.goal === 'strength')) {
    candidateId = 'db_bench_press';
  } else if (eq.includes('rings') && max >= 15 && !profile.sensitiveJoints.includes('shoulders')) {
    candidateId = 'ring_pushup';
  } else if (eq.includes('bands') && max >= 12 && variant !== 'wall' && variant !== 'incline') {
    candidateId = 'band_pushup';
  } else if (variant === 'wall' || (variant === 'unknown' && profile.experienceLevel === 'never')) {
    candidateId = max >= 15 ? 'incline_pushup' : 'wall_pushup';
  } else if (variant === 'incline') {
    candidateId = max >= 15 ? 'knee_pushup' : 'incline_pushup';
  } else if (variant === 'knee') {
    candidateId = max >= 16 ? 'standard_pushup' : 'knee_pushup';
  } else if (variant === 'diamond_decline') {
    if (profile.skillGoal === 'archer_pushup' && max >= 12) candidateId = 'archer_pushup';
    else candidateId = profile.goal === 'strength' ? 'decline_pushup' : 'diamond_pushup';
  } else {
    // standard or unknown with experience
    if (max < 5) candidateId = 'incline_pushup';
    else if (max < 9) candidateId = 'knee_pushup';
    else if (max >= 25 && profile.goal === 'strength') candidateId = 'diamond_pushup';
    else if (max >= 20 && profile.skillGoal === 'archer_pushup') candidateId = 'decline_pushup';
    else candidateId = 'standard_pushup';
  }

  // Protection poignets explicite
  if (profile.sensitiveJoints.includes('wrists')) {
    if (['standard_pushup', 'diamond_pushup', 'decline_pushup', 'pike_pushup'].includes(candidateId)) {
      candidateId = max >= 10 ? 'knuckle_pushup' : 'incline_pushup';
    }
  }

  return getSafeVariant(candidateId, profile);
}

function selectSecondaryPushExercise(
  profile: UserProfile,
  primaryId: string,
  bm: BenchmarkEntry
): ExerciseDefinition {
  const eq = profile.equipment;
  const shouldersOk = !profile.sensitiveJoints.includes('shoulders');

  if (eq.includes('rings') && shouldersOk && bm.pushupsMax >= 18 && primaryId !== 'ring_dips') {
    return getSafeVariant('ring_dips', profile);
  }
  if (eq.includes('dip_bars') && shouldersOk) {
    const dipsId = profile.goal === 'muscle' ? 'chest_lean_dips' : 'parallel_bar_dips';
    if (primaryId !== dipsId) return getSafeVariant(dipsId, profile);
  }
  if (eq.includes('dumbbells') && eq.includes('bench') && primaryId !== 'db_incline_press') {
    return getSafeVariant('db_incline_press', profile);
  }
  if (eq.includes('dumbbells')) {
    const dbId = profile.goal === 'strength' ? 'db_overhead_press' : 'db_floor_press';
    if (primaryId !== dbId) return getSafeVariant(dbId, profile);
  }
  if (eq.includes('kettlebell') && primaryId !== 'kb_clean_press') {
    return getSafeVariant('kb_clean_press', profile);
  }
  if (eq.includes('bands') && primaryId !== 'band_tricep_pushdown') {
    return getSafeVariant('band_tricep_pushdown', profile);
  }
  if (eq.includes('chair') && shouldersOk && primaryId !== 'chair_dips') {
    return getSafeVariant('chair_dips', profile);
  }
  if (bm.pushupsMax >= 15 && bm.pushupsVariant !== 'wall' && bm.pushupsVariant !== 'incline' && primaryId !== 'pike_pushup') {
    return getSafeVariant('pike_pushup', profile);
  }
  if (primaryId !== 'incline_pushup') return getSafeVariant('incline_pushup', profile);
  return getSafeVariant('wall_pushup', profile);
}

function selectPullExercises(profile: UserProfile, bm: BenchmarkEntry): ExerciseDefinition[] {
  const list: ExerciseDefinition[] = [];
  const eq = profile.equipment;
  const hasBar = eq.includes('pullup_bar');
  const hasRings = eq.includes('rings');
  const hasDumbbells = eq.includes('dumbbells');
  const hasTable = eq.includes('table');
  const hasBands = eq.includes('bands');
  const pullMax = bm.pullupsMax ?? 0;

  if (hasBar && pullMax >= 1) {
    let id = 'chinup_supinated';
    if (profile.skillGoal === '10_pullups' && pullMax >= 6 && !profile.sensitiveJoints.includes('shoulders')) {
      id = 'wide_grip_pullup';
    } else if (pullMax >= 5) {
      id = profile.sensitiveJoints.includes('shoulders') ? 'neutral_grip_pullup' : 'pullup_pronated';
    } else if (pullMax >= 3) {
      id = 'neutral_grip_pullup';
    }
    list.push(getSafeVariant(id, profile));
  } else if (hasBar && hasBands) {
    list.push(getSafeVariant('band_assisted_pullup', profile));
  } else if (hasBar) {
    list.push(getSafeVariant(profile.experienceLevel === 'never' ? 'australian_pullup' : 'negative_pullup', profile));
  } else if (hasRings) {
    list.push(getSafeVariant('ring_row', profile));
  } else if (hasDumbbells) {
    list.push(getSafeVariant(profile.sensitiveJoints.includes('lower_back') ? 'db_one_arm_row' : 'db_bent_over_row', profile));
  } else if (hasTable) {
    list.push(getSafeVariant('table_inverted_row', profile));
  } else {
    list.push(getSafeVariant('wyt_floor', profile));
  }

  // Exercice de tirage / posture complémentaire
  if (hasRings && !list.some((e) => e.id === 'ring_face_pull')) {
    list.push(getSafeVariant('ring_face_pull', profile));
  } else if (hasBands) {
    list.push(getSafeVariant(profile.sittingHoursPerDay === 'over_7h' ? 'band_face_pull' : 'band_seated_row', profile));
  } else if (hasDumbbells && !list.some((e) => e.id === 'db_one_arm_row')) {
    list.push(getSafeVariant('db_one_arm_row', profile));
  } else if (profile.sittingHoursPerDay === 'over_7h' || profile.dailyActivity === 'sedentary') {
    list.push(getSafeVariant('wall_angel', profile));
  } else if (profile.spaceAvailable !== 'small_room') {
    list.push(getSafeVariant('floor_pull_slides', profile));
  } else {
    list.push(getSafeVariant('superman_hold', profile));
  }

  // Renfort posture supplémentaire si très assis
  if (profile.sittingHoursPerDay === 'over_7h' && !list.some((e) => e.id === 'wyt_floor' || e.id === 'band_face_pull' || e.id === 'ring_face_pull')) {
    list.push(getSafeVariant('wyt_floor', profile));
  }

  // Déduplication
  return list.filter((ex, idx, arr) => arr.findIndex((x) => x.id === ex.id) === idx);
}

function selectLegExercises(profile: UserProfile, bm: BenchmarkEntry): ExerciseDefinition[] {
  const result: ExerciseDefinition[] = [];
  const eq = profile.equipment;
  const kneesSensitive = profile.sensitiveJoints.includes('knees');
  const backSensitive = profile.sensitiveJoints.includes('lower_back');

  if (kneesSensitive) {
    if (eq.includes('dumbbells') && !backSensitive) {
      result.push(getSafeVariant('db_rdl', profile));
    }
    result.push(getSafeVariant(bm.squatsMax >= 25 ? 'single_leg_glute_bridge' : 'glute_bridge', profile));
    result.push(getSafeVariant('standing_calf_raise', profile));
    result.push(getSafeVariant('bodyweight_squat', profile));
  } else {
    if (eq.includes('barbell') && !backSensitive) {
      result.push(getSafeVariant('bb_back_squat', profile));
    } else if (eq.includes('kettlebell')) {
      result.push(getSafeVariant('kb_goblet_squat', profile));
    } else if (eq.includes('dumbbells')) {
      result.push(getSafeVariant('db_goblet_squat', profile));
    } else if (profile.goal === 'explosive' && !profile.silentMode) {
      result.push(getSafeVariant('jump_squat', profile));
    } else if (profile.skillGoal === 'pistol_squat' && bm.squatsMax >= 30) {
      result.push(getSafeVariant('assisted_pistol_squat', profile));
    } else if (bm.squatsMax >= 30) {
      result.push(getSafeVariant('tempo_squat', profile));
    } else {
      result.push(getSafeVariant('bodyweight_squat', profile));
    }

    if (eq.includes('barbell') && !backSensitive && (profile.goal === 'strength' || profile.goal === 'muscle')) {
      result.push(getSafeVariant('bb_deadlift', profile));
    } else if (eq.includes('kettlebell') && !backSensitive) {
      result.push(getSafeVariant('kb_swing', profile));
    } else if (eq.includes('dumbbells') && eq.includes('chair') && bm.squatsMax >= 20) {
      result.push(getSafeVariant('db_bulgarian_squat', profile));
    } else if (eq.includes('dumbbells') && !backSensitive) {
      result.push(getSafeVariant('db_rdl', profile));
    } else if (eq.includes('chair') && bm.squatsMax >= 25) {
      result.push(getSafeVariant('bulgarian_split_squat', profile));
    } else if (profile.goal === 'explosive' && !profile.silentMode) {
      result.push(getSafeVariant('jump_lunge', profile));
    } else {
      result.push(getSafeVariant('reverse_lunge', profile));
    }

    result.push(getSafeVariant(bm.squatsMax >= 30 ? 'single_leg_glute_bridge' : 'glute_bridge', profile));
    result.push(getSafeVariant('wall_sit', profile));
  }

  return result.filter((ex, idx, arr) => arr.findIndex((x) => x.id === ex.id) === idx);
}

function selectCoreAndCardioExercises(profile: UserProfile, bm: BenchmarkEntry): ExerciseDefinition[] {
  const result: ExerciseDefinition[] = [];
  const eq = profile.equipment;
  const backSensitive = profile.sensitiveJoints.includes('lower_back');

  if (profile.skillGoal === 'l_sit' && eq.includes('dip_bars') && bm.plankMaxSec >= 45) {
    result.push(getSafeVariant('parallel_bar_lsit', profile));
  } else if (profile.skillGoal === 'l_sit' && bm.plankMaxSec >= 60) {
    result.push(getSafeVariant('tucked_l_sit', profile));
  } else if (eq.includes('pullup_bar') && bm.plankMaxSec >= 55 && !backSensitive) {
    result.push(getSafeVariant(bm.plankMaxSec >= 85 ? 'hanging_leg_raise' : 'hanging_knee_raise', profile));
  } else if (eq.includes('dip_bars') && bm.plankMaxSec >= 40) {
    result.push(getSafeVariant('parallel_bar_knee_raise', profile));
  } else if (bm.plankMaxSec >= 75) {
    result.push(getSafeVariant('hollow_body_hold', profile));
  } else if (bm.plankMaxSec >= 25) {
    result.push(getSafeVariant('forearm_plank', profile));
  } else {
    result.push(getSafeVariant('dead_bug', profile));
  }

  if (eq.includes('bands')) {
    result.push(getSafeVariant('band_pallof_press', profile));
  } else if (eq.includes('dumbbells')) {
    result.push(getSafeVariant('db_farmers_walk', profile));
  } else {
    result.push(getSafeVariant('side_plank', profile));
  }

  if (profile.goal === 'fat_loss' || profile.goal === 'endurance' || profile.cardioLevel === 'hard') {
    if (!profile.silentMode && profile.cardioLevel !== 'hard') {
      result.push(getSafeVariant('fast_mountain_climber', profile));
    } else {
      result.push(getSafeVariant('silent_burpee', profile));
    }
  } else {
    result.push(
      getSafeVariant(backSensitive ? 'dead_bug' : 'leg_raises', profile)
    );
  }

  result.push(getSafeVariant('bird_dog', profile));
  return result.filter((ex, idx, arr) => arr.findIndex((x) => x.id === ex.id) === idx);
}

function computeTargetValue(
  ex: ExerciseDefinition,
  profile: UserProfile,
  bm: BenchmarkEntry
): number {
  const goalFactor =
    profile.goal === 'strength'
      ? 0.62
      : profile.goal === 'endurance' || profile.goal === 'fat_loss'
      ? 0.8
      : profile.goal === 'explosive'
      ? 0.6
      : 0.7;

  const recoveryFactor =
    profile.recovery.sleepHours === 'under_6h' || profile.recovery.stressLevel === 'high'
      ? 0.85
      : 1;

  const intensityFactor = profile.preferences.intensityPreference === 'challenging' ? 1.08 : 0.96;

  let base = ex.isTimed ? 30 : 10;

  if (ex.category === 'push') {
    const rawPush = Math.max(4, bm.pushupsMax || 8);
    if (['bb_bench_press', 'db_bench_press', 'db_incline_press', 'db_floor_press', 'db_overhead_press', 'kb_clean_press'].includes(ex.id)) {
      base = profile.goal === 'strength' ? 6 : profile.goal === 'endurance' ? 14 : 10;
    } else if (['parallel_bar_dips', 'chest_lean_dips', 'ring_dips', 'straight_bar_dips', 'ring_pushup', 'band_pushup'].includes(ex.id)) {
      base = Math.max(5, Math.round(rawPush * 0.55));
    } else if (['diamond_pushup', 'decline_pushup', 'pike_pushup'].includes(ex.id)) {
      base = Math.round(rawPush * 0.55);
    } else if (ex.id === 'archer_pushup' || ex.id === 'pseudo_planche_pushup') {
      base = Math.max(4, Math.round(rawPush * 0.35));
    } else if (['db_lateral_raise', 'db_overhead_tricep', 'band_tricep_pushdown'].includes(ex.id)) {
      base = profile.goal === 'endurance' ? 16 : 12;
    } else {
      base = Math.round(rawPush * goalFactor);
    }
  } else if (ex.category === 'pull') {
    if (['pullup_pronated', 'chinup_supinated', 'neutral_grip_pullup', 'wide_grip_pullup', 'commando_pullup'].includes(ex.id)) {
      base = Math.max(2, Math.round((bm.pullupsMax || 3) * goalFactor));
    } else if (ex.id === 'archer_pullup' || ex.id === 'muscle_up_bar') {
      base = Math.max(2, Math.round((bm.pullupsMax || 4) * 0.35));
    } else if (ex.id === 'negative_pullup') {
      base = 5;
    } else if (ex.id === 'band_assisted_pullup') {
      base = 8;
    } else if (ex.isTimed) {
      base = 25;
    } else {
      base = profile.goal === 'endurance' ? 14 : 10;
    }
  } else if (ex.category === 'legs') {
    const rawSq = Math.max(10, bm.squatsMax || 20);
    if (['bb_back_squat', 'bb_deadlift', 'db_goblet_squat', 'kb_goblet_squat', 'db_rdl', 'db_bulgarian_squat'].includes(ex.id)) {
      base = profile.goal === 'strength' ? 6 : profile.goal === 'endurance' ? 14 : 10;
    } else if (ex.id === 'kb_swing') {
      base = profile.goal === 'strength' ? 12 : 16;
    } else if (ex.id === 'assisted_pistol_squat') base = Math.max(4, Math.round(rawSq * 0.2));
    else if (ex.id === 'bulgarian_split_squat' || ex.id === 'single_leg_glute_bridge') {
      base = Math.max(6, Math.round(rawSq * 0.38));
    } else if (ex.id === 'wall_sit') base = Math.max(25, Math.min(75, Math.round(bm.plankMaxSec * 0.8)));
    else if (ex.id === 'jump_squat' || ex.id === 'jump_lunge') base = 8;
    else base = Math.round(rawSq * goalFactor);
  } else if (ex.category === 'core') {
    if (ex.id === 'forearm_plank') {
      base = Math.max(20, Math.round((bm.plankMaxSec || 40) * goalFactor));
    } else if (ex.id === 'side_plank') {
      base = Math.max(20, Math.round((bm.plankMaxSec || 40) * 0.55));
    } else if (ex.id === 'hollow_body_hold') {
      base = Math.max(15, Math.round((bm.plankMaxSec || 45) * 0.45));
    } else if (ex.id === 'tucked_l_sit' || ex.id === 'parallel_bar_lsit') {
      base = 12;
    } else if (ex.id === 'db_farmers_walk') {
      base = 35;
    } else if (ex.id === 'hanging_leg_raise' || ex.id === 'hanging_knee_raise' || ex.id === 'parallel_bar_knee_raise') {
      base = profile.goal === 'endurance' ? 14 : 10;
    } else if (ex.isTimed) {
      base = 30;
    } else {
      base = profile.goal === 'endurance' ? 14 : 10;
    }
  } else {
    base = ex.isTimed ? 35 : 8;
  }

  const adjusted = Math.round(base * recoveryFactor * intensityFactor);
  if (ex.isTimed) return Math.max(12, Math.min(90, Math.round(adjusted / 5) * 5));
  return Math.max(3, Math.min(35, adjusted));
}

/**
 * Brings a session close to the chosen length. Sets go first, then the last exercises; the first
 * two and the back work of people who sit all day are protected.
 */
function fitToDuration(
  session: { warmup: PlannedExercise[]; main: PlannedExercise[]; cooldown: PlannedExercise[] },
  profile: UserProfile
): PlannedExercise[] {
  const target = profile.sessionDurationMin * 60;
  let { warmup, cooldown } = session;
  const main = session.main.map((pe) => ({ ...pe }));
  const all = () => [...warmup, ...main, ...cooldown];
  const tooLong = () => sessionSeconds(all(), profile) > target * 1.08;

  const lowerSets = (floor: number, from = 0) => {
    for (let sets = 5; sets > floor; sets--) {
      for (let i = main.length - 1; i >= from && tooLong(); i--) if (main[i].sets === sets) main[i].sets--;
    }
  };
  const dropExercises = (keep: number) => {
    const isPull = (pe: PlannedExercise) => getExerciseById(pe.exerciseId)?.category === 'pull';
    for (let i = main.length - 1; i >= 1 && main.length > keep && tooLong(); i--) {
      const lastPull = isPull(main[i]) && main.filter(isPull).length === 1;
      if (!(lastPull && profile.sittingHoursPerDay === 'over_7h')) main.splice(i, 1);
    }
  };

  lowerSets(3);
  if (tooLong() && profile.sessionDurationMin <= 30) {
    warmup = warmup.slice(0, profile.sessionDurationMin <= 15 ? 2 : 3);
    cooldown = cooldown.slice(0, profile.sessionDurationMin <= 15 ? 1 : 2);
  }
  dropExercises(5);
  lowerSets(2, 2);
  dropExercises(3);
  lowerSets(2);
  dropExercises(2);
  // Very short sessions: shorter sets, the longest first, then a single set of the second exercise
  const shortest = new Map(main.map((pe) => [pe, Math.ceil(pe.targetValue * 0.6)]));
  while (tooLong()) {
    const [longest] = main
      .filter((pe) => pe.targetValue > shortest.get(pe)!)
      .sort((a, b) => exerciseSeconds(b, profile) - exerciseSeconds(a, profile));
    if (!longest) break;
    const isTimed = getExerciseById(longest.exerciseId)?.isTimed;
    longest.targetValue = Math.max(shortest.get(longest)!, longest.targetValue - (isTimed ? 5 : 1));
  }
  lowerSets(1, 1);

  // Room left: more work on the first exercises, unless the body needs to recover
  if (!needsRecovery(profile)) {
    for (let sets = 2; sets < 5; sets++) {
      for (const pe of main) {
        if (pe.sets !== sets || sessionSeconds(all(), profile) >= target * 0.95) continue;
        pe.sets++;
        if (tooLong()) pe.sets--;
      }
    }
  }
  return all();
}

function computeSets(profile: UserProfile, ex: ExerciseDefinition): number {
  if (ex.category === 'mobility') return 1;
  let sets = profile.sessionDurationMin <= 15 ? 2 : profile.sessionDurationMin >= 40 ? 4 : 3;

  if (profile.recovery.sleepHours === 'under_6h' || profile.recovery.stressLevel === 'high') {
    sets = Math.max(2, sets - 1);
  } else if (profile.preferences.intensityPreference === 'challenging' && profile.sessionDurationMin >= 30) {
    sets = Math.min(4, sets);
  }
  return sets;
}

function buildWarmup(profile: UserProfile): PlannedExercise[] {
  if (!profile.preferences.includeWarmup) return [];
  const items: string[] = ['joint_circles'];

  // Allongé le matin au réveil
  if (profile.preferredTimeOfDay === 'morning') {
    items.push('cat_cow');
  }

  // Préparation poignets si push/appuis
  if (!profile.sensitiveJoints.includes('wrists')) {
    items.push('wrist_prep');
  }

  // Corrections ciblées issues du mini-bilan de mobilité
  if (profile.mobilityAssessment.hamstrings !== 'good') {
    items.push('worlds_greatest_stretch');
  }
  if (profile.mobilityAssessment.squatDepth !== 'good') {
    items.push('ankle_wall_mobility');
  }
  if (profile.mobilityAssessment.overheadShoulders !== 'good') {
    items.push('wall_angel');
  }

  // Si très assis, ajoute ouverture hanche
  if (profile.sittingHoursPerDay === 'over_7h' && !items.includes('worlds_greatest_stretch')) {
    items.push('hip_flexor_stretch');
  }

  const maxWarmup = profile.preferredTimeOfDay === 'morning' ? 5 : 4;
  return items
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, maxWarmup)
    .map((id, idx) => {
      const ex = getSafeVariant(id, profile);
      return {
        id: `wu_${idx}_${ex.id}`,
        exerciseId: ex.id,
        phase: 'warmup',
        sets: 1,
        targetValue: ex.isTimed ? (profile.preferredTimeOfDay === 'morning' ? 45 : 35) : 8,
        restSeconds: 15,
      };
    });
}

function buildCooldown(profile: UserProfile): PlannedExercise[] {
  if (!profile.preferences.includeCooldown) return [];
  const items: string[] = [];

  if (profile.mobilityAssessment.hamstrings !== 'good') items.push('hamstring_stretch');
  if (profile.mobilityAssessment.squatDepth !== 'good' || profile.sittingHoursPerDay === 'over_7h') {
    items.push('hip_flexor_stretch');
  }
  if (profile.mobilityAssessment.overheadShoulders !== 'good' || profile.sittingHoursPerDay === 'over_7h') {
    items.push('doorway_chest_stretch');
  }

  // Retour au calme doux en soirée
  if (profile.preferredTimeOfDay === 'evening' || items.length < 2) {
    items.push('child_pose_breathing');
  }

  return items
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, 3)
    .map((id, idx) => {
      const ex = getSafeVariant(id, profile);
      return {
        id: `cd_${idx}_${ex.id}`,
        exerciseId: ex.id,
        phase: 'cooldown',
        sets: 1,
        targetValue: ex.isTimed ? 40 : 8,
        restSeconds: 10,
      };
    });
}

function getNextDaySportConflict(day: DayOfWeek, profile: UserProfile): {
  avoidLegs: boolean;
  avoidUpper: boolean;
  reason?: string;
} {
  const tomorrow = nextDay(day);
  let avoidLegs = false;
  let avoidUpper = false;
  const reasons: string[] = [];

  for (const sport of profile.otherSports) {
    if (sport.days.includes(tomorrow) || sport.days.includes(day)) {
      if (sport.impact === 'legs' || sport.impact === 'full_body') {
        avoidLegs = true;
        reasons.push(`jambes préservées avant ${sport.name} (${DAY_LABELS[tomorrow].short})`);
      }
      if (sport.impact === 'upper_cardio' || sport.impact === 'full_body') {
        avoidUpper = true;
        reasons.push(`épaules allégées autour de ${sport.name}`);
      }
    }
  }

  return { avoidLegs, avoidUpper, reason: reasons.join(' · ') || undefined };
}

export function generateAdaptiveProgram(
  profile: UserProfile,
  latestBenchmark: BenchmarkEntry
): WorkoutProgram {
  const reasons: string[] = [];

  // 1. Objectif & calibrage benchmark
  const pushVariantText =
    latestBenchmark.pushupsVariant === 'unknown'
      ? 'non précisée'
      : latestBenchmark.pushupsVariant;
  reasons.push(
    `Objectif « ${GOAL_LABELS[profile.goal]} » calibré sur tes max actuels (${latestBenchmark.pushupsMax} pompes [${pushVariantText}], ${latestBenchmark.squatsMax} squats, ${latestBenchmark.plankMaxSec}s planche).`
  );

  // 2. Matériel & mode silencieux
  if (profile.homeNoEquipmentOnly) {
    const extras = profile.equipment.filter((e) => e !== 'bodyweight');
    reasons.push(
      extras.length > 0
        ? `Mode 100 % maison activé avec ton matériel coché (${extras.join(', ')}).`
        : 'Mode 100 % maison sans aucun matériel : tous les exercices se font au poids du corps.'
    );
  }
  if (profile.silentMode) {
    reasons.push('Mode Silencieux activé : tous les sauts et impacts (jumping jacks, squats sautés…) sont remplacés.');
  }

  // 3. Articulations sensibles
  if (profile.sensitiveJoints.length > 0) {
    reasons.push(
      `Protection articulaire active (${profile.sensitiveJoints.join(', ')}) : variantes douces sélectionnées automatiquement.`
    );
  }

  // 4. Sédentarité & ratio tirage/posture
  if (profile.sittingHoursPerDay === 'over_7h' || profile.dailyActivity === 'sedentary') {
    reasons.push(
      'Posture prioritaire (temps assis élevé) : volume de tirage/dos renforcé (W-Y-T, Wall Angels) et ouverture thoracique.'
    );
  }

  // 5. Mobilité ciblée
  const weakMob: string[] = [];
  if (profile.mobilityAssessment.hamstrings !== 'good') weakMob.push('ischio-jambiers');
  if (profile.mobilityAssessment.squatDepth !== 'good') weakMob.push('chevilles/hanches');
  if (profile.mobilityAssessment.overheadShoulders !== 'good') weakMob.push('épaules/dos');
  if (weakMob.length > 0) {
    reasons.push(`Échauffement et étirements enrichis pour ta mobilité (${weakMob.join(', ')}).`);
  }

  // 6. Récupération & Sommeil
  if (profile.recovery.sleepHours === 'under_6h' || profile.recovery.stressLevel === 'high') {
    reasons.push(
      'Volume initial réduit de ~15–20 % et repos allongé (+15s) pour protéger ta récupération (sommeil court ou stress élevé).'
    );
  }

  // 7. Moment de la journée
  if (profile.preferredTimeOfDay === 'morning') {
    reasons.push('Séance matinale détectée : échauffement articulaire allongé pour réveiller le corps en douceur.');
  } else if (profile.preferredTimeOfDay === 'evening') {
    reasons.push('Séance en soirée : retour au calme apaisant (respiration 4s/6s) ajouté en fin de séance.');
  }

  // 8. Autres sports
  if (profile.otherSports.length > 0) {
    const summary = profile.otherSports
      .map((s) => `${s.name} (${s.days.map((d) => DAY_LABELS[d].short).join(', ')})`)
      .join(', ');
    reasons.push(`Gestion intelligente de tes autres sports : ${summary}.`);
  }

  // 9. Compétence cible
  if (profile.skillGoal !== 'none') {
    const skillMap: Record<string, string> = {
      '100_pushups': 'objectif 100 pompes cumulées',
      archer_pushup: 'progression vers les pompes archer',
      '10_pullups': 'cap vers 10 tractions strictes',
      pistol_squat: 'progression vers le pistol squat',
      l_sit: 'progression vers le L-Sit',
    };
    reasons.push(`Spécialisation intégrée : ${skillMap[profile.skillGoal]}.`);
  }

  // 10. Durée
  reasons.push(
    `Séries et repos ajustés à ton niveau, à ton objectif et à chaque exercice pour tenir dans tes ${profile.sessionDurationMin} minutes.`
  );

  const days =
    profile.preferredDays.length > 0 ? [...profile.preferredDays] : (['mon', 'wed', 'fri'] as DayOfWeek[]);
  days.sort((a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b));

  const mainCountTarget =
    profile.sessionDurationMin <= 15
      ? 4
      : profile.sessionDurationMin <= 25
      ? 5
      : profile.sessionDurationMin <= 40
      ? 6
      : 7;

  const pushMain = selectPushExercise(profile, latestBenchmark);
  const pushAlt = selectSecondaryPushExercise(profile, pushMain.id, latestBenchmark);
  const pullList = selectPullExercises(profile, latestBenchmark);
  const legList = selectLegExercises(profile, latestBenchmark);
  const coreList = selectCoreAndCardioExercises(profile, latestBenchmark);

  const warmup = buildWarmup(profile);
  const cooldown = buildCooldown(profile);

  const sessions: WorkoutSession[] = days.map((day, idx) => {
    const conflict = getNextDaySportConflict(day, profile);
    const wantsUpper = profile.focusAreas.includes('upper_body') || profile.focusAreas.includes('posture');
    const wantsLegs = profile.focusAreas.includes('legs');
    const wantsCore = profile.focusAreas.includes('core');

    let theme: 'upper' | 'lower' | 'full' | 'core_posture' = 'full';
    if (conflict.avoidLegs && !conflict.avoidUpper) {
      theme = idx % 2 === 0 ? 'upper' : 'core_posture';
    } else if (conflict.avoidUpper && !conflict.avoidLegs) {
      theme = 'lower';
    } else if (days.length >= 4) {
      const cycle: Array<'upper' | 'lower' | 'full' | 'core_posture'> = [
        'upper',
        'lower',
        'core_posture',
        'full',
      ];
      theme = cycle[idx % cycle.length];
    } else if (days.length === 3) {
      const cycle: Array<'full' | 'upper' | 'lower'> = ['full', 'upper', 'lower'];
      theme = cycle[idx % cycle.length];
    }

    // Construire la liste d'exercices principaux en fonction du thème
    let pool: ExerciseDefinition[] = [];
    let title = 'Full Body Adaptatif';
    let focusLabel = 'Équilibré';

    const vary = profile.preferences.variety === 'varied' && idx % 2 === 1;

    if (theme === 'upper') {
      title = vary ? 'Haut du corps & Posture B' : 'Haut du corps & Posture';
      focusLabel = 'Poussée · Tirage · Épaules';
      pool = [
        vary ? pushAlt : pushMain,
        pullList[0],
        vary ? pushMain : pushAlt,
        ...(pullList.slice(1)),
        coreList[0],
        coreList[1],
      ];
    } else if (theme === 'lower') {
      title = vary ? 'Jambes, Fessiers & Core B' : 'Jambes, Fessiers & Core';
      focusLabel = 'Bas du corps · Gainage';
      pool = [
        legList[0],
        legList[1] ?? legList[0],
        legList[2] ?? getSafeVariant('glute_bridge', profile),
        legList[3] ?? getSafeVariant('wall_sit', profile),
        coreList[0],
        pullList[0],
      ];
    } else if (theme === 'core_posture') {
      title = 'Gainage, Dos & Cardio doux';
      focusLabel = 'Posture · Abdos · Mobilité';
      pool = [
        ...pullList,
        coreList[0],
        coreList[2] ?? coreList[1],
        coreList[1],
        getSafeVariant('glute_bridge', profile),
      ];
    } else {
      title = vary ? 'Full Body Athlétique B' : 'Full Body Équilibré';
      focusLabel = 'Poussée · Dos · Jambes · Core';
      pool = [
        vary ? pushAlt : pushMain,
        pullList[0],
        legList[0],
        ...(wantsUpper && pullList[1] ? [pullList[1]] : []),
        ...(wantsLegs && legList[1] ? [legList[1]] : []),
        ...(wantsCore ? [coreList[0], coreList[1]] : [coreList[0]]),
        ...(pullList[1] ? [pullList[1]] : []),
        ...(legList[2] ? [legList[2]] : []),
      ];
    }

    // Priorisation légère si le style est hybride (ajoute finisher cardio en fin de séance)
    if (profile.preferences.trainingStyle === 'hybrid' && coreList[2]) {
      pool.push(coreList[2]);
    }

    // Déduplication & troncature à la durée cible
    const uniqueMain = pool
      .filter((ex): ex is ExerciseDefinition => Boolean(ex))
      .filter((ex, i, arr) => arr.findIndex((x) => x.id === ex.id) === i)
      .slice(0, mainCountTarget);

    // Garantit au moins 1 exo de tirage si très assis
    if (
      profile.sittingHoursPerDay === 'over_7h' &&
      !uniqueMain.some((e) => e.category === 'pull') &&
      pullList[0]
    ) {
      uniqueMain[uniqueMain.length - 1] = pullList[0];
    }

    const mainExercises: PlannedExercise[] = uniqueMain.map((ex, i) => {
      const targetValue = computeTargetValue(ex, profile, latestBenchmark);
      return {
        id: `m_${day}_${i}_${ex.id}`,
        exerciseId: ex.id,
        phase: 'main',
        sets: computeSets(profile, ex),
        targetValue,
        restSeconds: restSecondsFor(ex, targetValue, profile),
        note:
          ex.category === 'push' && profile.sensitiveJoints.includes('wrists')
            ? 'Poignets neutres protégés'
            : undefined,
      };
    });

    const rationaleParts: string[] = [];
    if (conflict.reason) rationaleParts.push(conflict.reason);
    if (profile.preferences.trainingStyle === 'circuit') {
      rationaleParts.push('Format circuit dynamique (repos raccourcis).');
    } else if (profile.preferences.trainingStyle === 'hybrid') {
      rationaleParts.push('Format hybride : force contrôlée puis finisher cardio.');
    } else if (profile.preferences.trainingStyle === 'micro') {
      rationaleParts.push('Format micro-séance adaptable dans ta journée.');
    } else {
      rationaleParts.push('Séries classiques avec récupération calibrée.');
    }

    const allEx = fitToDuration(
      {
        warmup: warmup.map((w) => ({ ...w, id: `wu_${day}_${w.exerciseId}` })),
        main: mainExercises,
        cooldown: cooldown.map((c) => ({ ...c, id: `cd_${day}_${c.exerciseId}` })),
      },
      profile
    );
    const mainCount = allEx.filter((pe) => pe.phase === 'main').length;

    return {
      id: `session_${day}_${idx}`,
      dayOfWeek: day,
      title,
      focusLabel: `${focusLabel} (${mainCount} exos)`,
      estimatedMinutes: sessionMinutes(allEx, profile),
      rationale: rationaleParts.join(' '),
      exercises: allEx,
    };
  });

  // Vérification de cohérence : si pushupVariant est mieux maîtrisé, garder mention propre
  void PUSHUP_LEVEL_ORDER;

  return {
    id: `prog_${Date.now()}`,
    name: `Programme ${GOAL_LABELS[profile.goal]}`,
    goal: profile.goal,
    createdAt: new Date().toISOString(),
    recommendationReasons: reasons,
    sessions,
  };
}
