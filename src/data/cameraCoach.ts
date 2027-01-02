import type { Metric } from '../engine/poseMeasures';
import { EACH_SIDE } from '../engine/timing';

/**
 * What the camera coach watches for each exercise: all 196 have a profile (checked by verify-coach).
 *
 * Reps are read in a few measures. Each number is the change from the start position to the full movement,
 * in meters or degrees, signed. It is set a little under what a complete rep gives from the least favorable
 * angle, so that what the detector loses does not cost a rep. Heights come first: they hardly depend on
 * where the phone is, and the upper body is enough for most of them.
 */

export interface Signal {
  of: Metric;
  by: number;
}

/** What has to be in the picture: head and shoulders / down to the knees / lying on the floor */
export type Zone = 'upper' | 'legs' | 'floor';
/** Where the phone can be */
export type From = 'any' | 'front' | 'side';
export type Move = 'push' | 'dip' | 'pull' | 'squat' | 'hinge' | 'other';
/**
 * plank and wallsit: checked and corrected. flat: trunk horizontal. hang: hands above the shoulders.
 * still: any position, kept.
 */
export type HoldPose = 'plank' | 'wallsit' | 'flat' | 'hang' | 'still';

interface Common {
  zone: Zone;
  from: From;
  /** Done on one side, then again on the other */
  eachSide?: boolean;
}

export interface RepProfile extends Common {
  kind: 'reps';
  move: Move;
  signals: readonly Signal[];
  /** both = the two sides together, one = the side that works, turns = each side counts its own rep */
  limbs: 'both' | 'one' | 'turns';
  /** Times the measures go back and forth for one rep */
  cycles: 1 | 2;
  /** Shortest time between two reps, when longer than usual */
  minGapMs?: number;
  /** Long pauses belong to the movement: they do not mean that the set is over */
  slow?: boolean;
  /** Shoulders, hips and ankles (or knees) should stay on one line: advice only */
  straight?: 'ankle' | 'knee';
}

export interface HoldProfile extends Common {
  kind: 'hold';
  pose: HoldPose;
}

/** Timed moves: the clock starts after the countdown and runs on its own */
export interface ClockProfile extends Common {
  kind: 'clock';
  /** Walking: leaving the picture does not stop the clock */
  walks: boolean;
}

export type CoachProfile = RepProfile | HoldProfile | ClockProfile;

const PROFILES: Record<string, CoachProfile> = {};

type Extra = Partial<Pick<RepProfile, 'limbs' | 'cycles' | 'minGapMs' | 'straight' | 'slow'>>;
type Row = readonly [id: string, signals: Partial<Record<Metric, number>>, extra?: Extra];

function reps(move: Move, zone: Zone, from: From, rows: readonly Row[]): void {
  for (const [id, signals, extra] of rows) {
    PROFILES[id] = {
      kind: 'reps',
      move,
      zone,
      from,
      limbs: 'both',
      cycles: 1,
      signals: Object.entries(signals).map(([of, by]) => ({ of: of as Metric, by })),
      ...extra,
    };
  }
}

const hold = (pose: HoldPose, zone: Zone, ...ids: string[]) => {
  for (const id of ids) PROFILES[id] = { kind: 'hold', pose, zone, from: 'any' };
};
const clock = (walks: boolean, ...ids: string[]) => {
  for (const id of ids) PROFILES[id] = { kind: 'clock', walks, zone: 'upper', from: 'any' };
};

/* ---------- Pushing with the body: shoulders go down, whatever the legs do ---------- */

const ALIGNED: Extra = { straight: 'ankle' };
reps('push', 'upper', 'any', [
  ['standard_pushup', { body: -0.24, hands: 0.24, elbow: -100 }, ALIGNED],
  ['incline_pushup', { body: -0.23, hands: 0.23, elbow: -106 }, ALIGNED],
  ['knee_pushup', { body: -0.22, hands: 0.22, elbow: -100 }, { straight: 'knee' }],
  ['knuckle_pushup', { body: -0.23, hands: 0.23, elbow: -100 }, ALIGNED],
  ['diamond_pushup', { body: -0.2, hands: 0.2, elbow: -88 }, ALIGNED],
  ['decline_pushup', { body: -0.19, hands: 0.19, elbow: -90 }, ALIGNED],
  ['pseudo_planche_pushup', { body: -0.18, hands: 0.18, elbow: -69 }, ALIGNED],
  ['archer_pushup', { body: -0.16, hands: 0.17 }, ALIGNED],
  ['wide_pushup', { body: -0.18, hands: 0.18, elbow: -73 }, ALIGNED],
  ['ring_pushup', { body: -0.25, hands: 0.25, elbow: -113 }, ALIGNED],
  ['band_pushup', { body: -0.23, hands: 0.23, elbow: -100 }, ALIGNED],
  ['clap_pushup', { body: -0.24, hands: 0.22, elbow: -94 }],
  ['spiderman_pushup', { body: -0.23, hands: 0.24, elbow: -94 }],
  ['pike_pushup', { body: -0.14, hands: 0.13, elbow: -78 }],
  ['handstand_pushup_wall', { body: -0.17, hands: 0.17, elbow: -75 }],
  ['floor_tricep_extension', { body: -0.14, hands: 0.14, elbow: -71 }],
  ['scapular_pushup', { head: -0.075, body: -0.05 }],
]);
reps('push', 'upper', 'side', [['wall_pushup', { elbow: -80, arm: -28 }]]);
reps('push', 'legs', 'any', [['hindu_pushup', { hips: -0.34, shoulder: -110 }]]);

reps('dip', 'upper', 'any', [
  ['chair_dips', { body: -0.16, hands: 0.16 }],
  ['parallel_bar_dips', { body: -0.14, hands: 0.14 }],
  ['chest_lean_dips', { body: -0.17, hands: 0.17, elbow: -67 }],
  ['straight_bar_dips', { body: -0.22, hands: 0.21, elbow: -76 }],
  ['ring_dips', { body: -0.15, hands: 0.15, elbow: -56 }],
]);

/* ---------- Pulling the body ---------- */

reps('pull', 'upper', 'any', [
  ['pullup_pronated', { body: 0.3, hands: -0.3, elbow: -95 }],
  ['chinup_supinated', { body: 0.3, hands: -0.3, elbow: -95 }],
  ['neutral_grip_pullup', { body: 0.3, hands: -0.3, elbow: -95 }],
  ['band_assisted_pullup', { body: 0.3, hands: -0.3, elbow: -95 }],
  ['wide_grip_pullup', { body: 0.23, hands: -0.23, elbow: -64 }],
  ['commando_pullup', { body: 0.3, hands: -0.3, arm: -90 }],
  ['archer_pullup', { body: 0.22, hands: -0.2, arm: -42 }],
  ['negative_pullup', { hands: -0.24, elbow: -92, arm: -92 }],
  ['muscle_up_bar', { body: 0.75, hands: -0.45 }],
  ['scapular_pullup', { body: 0.05, head: 0.07 }],
  ['table_inverted_row', { body: 0.23, hands: -0.23, elbow: -74 }],
  ['australian_pullup', { body: 0.23, hands: -0.22, elbow: -74 }],
  ['ring_row', { body: 0.4, hands: -0.27, elbow: -95 }],
]);

/* ---------- Pulling a weight, a band or a cable ---------- */

reps('other', 'upper', 'any', [
  ['ring_face_pull', { elbow: -44 }],
  ['band_face_pull', { elbow: -57 }],
  ['band_pull_apart', { gap: 0.48 }],
  ['band_seated_row', { elbow: -47, arm: -34 }],
  ['cable_seated_row', { elbow: -50, arm: -32 }],
  ['band_lat_pulldown', { hands: -0.31, elbow: -74, arm: -78 }],
  ['cable_lat_pulldown', { hands: -0.24, elbow: -62, arm: -68 }],
  ['band_straight_arm_pulldown', { hands: -0.36, arm: -68 }],
  ['db_bent_over_row', { hands: 0.1 }],
  ['bb_bent_over_row', { hands: 0.13 }],
  ['db_chest_supported_row', { hands: 0.115 }],
  ['db_shrug', { head: -0.055, body: 0.04 }],
  ['db_bicep_curl', { hands: 0.3, elbow: -86 }],
  ['db_hammer_curl', { hands: 0.28, elbow: -83 }],
  ['db_reverse_curl', { hands: 0.24, elbow: -77 }],
  ['bb_curl', { hands: 0.3, elbow: -84 }],
  ['band_curl', { hands: 0.27, elbow: -81 }],
  ['db_incline_curl', { hands: 0.27, elbow: -87 }],
  ['db_wrist_curl', { grip: 0.06 }],
  ['db_one_arm_row', { hands: 0.18, arm: 46 }, { limbs: 'one' }],
  ['db_concentration_curl', { hands: 0.26 }, { limbs: 'one' }],
  ['kb_gorilla_row', { hands: 0.19, arm: 54 }, { limbs: 'turns' }],
  ['db_renegade_row', { hands: 0.23, elbow: -63 }, { limbs: 'turns' }],
]);
reps('other', 'upper', 'side', [['doorframe_row', { elbow: -60, arm: -38 }]]);
reps('other', 'floor', 'any', [
  ['superman_pulldown', { elbow: -78, shoulder: -80 }],
  ['floor_pull_slides', { elbow: -68 }],
  ['wyt_floor', { shoulder: 56 }],
  ['reverse_snow_angels', { shoulder: -90 }],
]);

/* ---------- Pressing, raising and extending ---------- */

reps('other', 'upper', 'any', [
  ['db_overhead_press', { hands: 0.25, elbow: 90, arm: 98 }],
  ['db_arnold_press', { hands: 0.24, elbow: 82, arm: 100 }],
  ['bb_overhead_press', { hands: 0.29, elbow: 92, arm: 112 }],
  ['db_lateral_raise', { hands: 0.36, arm: 46 }],
  ['band_lateral_raise', { hands: 0.36, arm: 48 }],
  ['db_front_raise', { hands: 0.3, arm: 48 }],
  ['db_reverse_fly', { gap: 0.5, hands: 0.3 }],
  ['band_external_rotation', { gap: 0.28 }],
  ['db_overhead_tricep', { hands: -0.25, elbow: -90 }],
  ['db_tricep_kickback', { hands: 0.08 }],
  ['band_tricep_pushdown', { hands: -0.17, elbow: 68 }],
  ['cable_tricep_pushdown', { hands: -0.18, elbow: 74 }],
  ['band_pallof_press', { elbow: 64 }],
  ['wall_angel', { hands: 0.22, arm: 68 }],
  ['band_chest_press', { elbow: 75 }],
  ['machine_chest_press', { elbow: 57 }],
  ['cable_fly', { gap: -0.58 }],
  ['db_bench_press', { hands: -0.18, elbow: -72 }],
  ['db_incline_press', { hands: -0.18, elbow: -70 }],
  ['db_floor_press', { hands: -0.19, elbow: -65 }],
  ['bb_bench_press', { hands: -0.22, elbow: -92 }],
  ['bb_close_grip_bench', { hands: -0.22, elbow: -88 }],
  ['bb_incline_bench', { hands: -0.19, elbow: -73 }],
  ['db_fly', { gap: 0.5, hands: -0.16 }],
  ['db_incline_fly', { gap: 0.48, hands: -0.14 }],
  ['db_pullover', { hands: -0.23, arm: -36 }],
  ['band_dislocates', { hands: 0.5 }, { cycles: 2 }],
]);
reps('other', 'upper', 'front', [['kb_halo', { ahead: -0.2 }]]);

/* ---------- Legs: hips and shoulders go down together ---------- */

reps('squat', 'legs', 'any', [
  ['bodyweight_squat', { body: -0.38, hips: -0.33 }],
  ['tempo_squat', { body: -0.38, hips: -0.33 }],
  ['db_goblet_squat', { body: -0.38, hips: -0.34 }],
  ['kb_goblet_squat', { body: -0.38, hips: -0.34 }],
  ['bb_back_squat', { body: -0.38, hips: -0.33 }],
  ['bb_front_squat', { body: -0.37, hips: -0.33 }],
  ['db_thruster', { body: -0.36, hips: -0.32 }],
  ['sumo_squat', { body: -0.26, hips: -0.25 }],
  // The knees bend again on landing: that is not another rep
  ['jump_squat', { body: -0.4 }, { minGapMs: 1100 }],
  ['reverse_lunge', { body: -0.28, hips: -0.3 }],
  ['forward_lunge', { body: -0.27, hips: -0.33 }],
  ['db_walking_lunge', { body: -0.27, hips: -0.33 }],
  ['lateral_lunge', { body: -0.28, hips: -0.31 }],
  ['cossack_squat', { body: -0.28, hips: -0.31 }],
  ['jump_lunge', { body: -0.3 }, { cycles: 2 }],
  ['skater_hops', { body: -0.26 }, { cycles: 2 }],
  ['bulgarian_split_squat', { body: -0.18, hips: -0.19 }],
  ['db_bulgarian_squat', { body: -0.18, hips: -0.19 }],
  ['split_squat', { body: -0.18, hips: -0.19 }],
  ['assisted_pistol_squat', { body: -0.45, hips: -0.4 }],
  ['pistol_squat', { body: -0.5, hips: -0.42 }],
  ['shrimp_squat', { body: -0.34, hips: -0.31 }],
]);
reps('other', 'legs', 'any', [
  ['chair_step_up', { body: 0.25, hips: 0.27 }],
  ['standing_calf_raise', { body: 0.05, hips: 0.055 }],
  ['db_calf_raise', { body: 0.06, hips: 0.065 }],
  ['single_leg_calf_raise', { body: 0.06, hips: 0.065 }],
  ['band_lateral_walk', { stance: 0.11 }, { cycles: 2 }],
  ['leg_swings', { hip: -36 }, { limbs: 'one' }],
]);
reps('hinge', 'legs', 'any', [
  ['db_rdl', { body: -0.27 }],
  ['bb_rdl', { body: -0.25 }],
  ['bb_deadlift', { body: 0.38 }],
  ['single_leg_deadlift', { body: -0.32, stance: 0.48 }],
  ['kb_swing', { body: 0.22, hands: 0.25 }],
]);
reps('other', 'floor', 'any', [
  ['glute_bridge', { hips: 0.13, knees: -0.11 }],
  ['single_leg_glute_bridge', { hips: 0.13 }],
  ['bench_hip_thrust', { hips: 0.19 }],
  ['bb_hip_thrust', { hips: 0.18 }],
  ['hamstring_walkout', { knee: 52, hips: -0.085 }],
  ['sliding_leg_curl', { knee: -58, hips: 0.09 }],
  ['nordic_curl', { body: -0.42, head: -0.14 }],
  ['machine_leg_press', { knee: -55, tuck: -0.125 }],
  ['machine_leg_curl', { knee: -62, feet: 0.18 }],
  ['machine_leg_extension', { knee: 45, feet: 0.23 }],
  ['donkey_kick', { knees: 0.22, feet: 0.42 }, { limbs: 'one' }],
  ['band_glute_kickback', { stance: 0.19, feet: 0.11 }, { limbs: 'one' }],
]);

/* ---------- Trunk, whole body and mobility ---------- */

reps('other', 'floor', 'any', [
  ['leg_raises', { feet: -0.44, knees: -0.22 }],
  ['reverse_crunch', { knees: -0.18, tuck: -0.18 }],
  ['v_up', { body: 0.23 }],
  ['dead_bug', { hands: -0.27 }, { limbs: 'turns' }],
  ['bird_dog', { hands: 0.31 }, { limbs: 'turns' }],
  ['bicycle_crunch', { knees: -0.19 }, { limbs: 'one' }],
  ['cat_cow', { head: -0.2 }, { slow: true }],
  ['silent_burpee', { body: -0.55, hips: -0.35 }],
  ['burpee_jump', { body: -0.7, hips: -0.5 }],
  ['inchworm', { feet: 0.4 }, { slow: true }],
  ['wall_walk', { feet: 0.44, hips: 0.37 }, { slow: true }],
  ['kb_turkish_getup', { body: 0.75, hips: 0.4 }, { slow: true }],
  ['open_book', { gap: 0.48 }, { slow: true }],
  ['thread_the_needle', { hands: 0.26 }, { limbs: 'one', slow: true }],
  ['worlds_greatest_stretch', { gap: 0.43, hands: 0.4 }, { slow: true }],
]);
reps('other', 'floor', 'side', [['slow_mountain_climber', { tuck: -0.32 }, { limbs: 'turns' }]]);
reps('other', 'floor', 'front', [
  ['russian_twist', { sweep: -0.27 }],
  ['hip_90_90', { sway: -0.36 }, { slow: true }],
]);
reps('other', 'upper', 'any', [
  ['plank_shoulder_tap', { hands: 0.28 }, { limbs: 'turns' }],
  ['cable_crunch', { body: -0.26, head: -0.2 }],
  ['band_woodchop', { hands: -0.32, arm: -66 }],
  ['ankle_wall_mobility', { elbow: -38 }, { slow: true }],
]);
reps('other', 'legs', 'any', [
  ['hanging_knee_raise', { knees: 0.48, feet: 0.6 }],
  ['hanging_leg_raise', { knees: 0.42, feet: 0.85 }],
  ['parallel_bar_knee_raise', { knees: 0.45, feet: 0.55 }],
  ['toes_to_bar', { knees: 0.48, feet: 0.95 }],
  ['kb_clean_press', { hands: 0.52, arm: 115 }, { limbs: 'one' }],
  ['kb_snatch', { hands: 0.55, arm: 110 }, { limbs: 'one' }],
]);

/* ---------- Holds, stretches and timed moves ---------- */

hold('plank', 'upper', 'forearm_plank', 'side_plank', 'reverse_plank');
hold('wallsit', 'legs', 'wall_sit');
hold('flat', 'floor', 'superman_hold', 'prone_cobra', 'hollow_body_hold', 'child_pose_breathing', 'bear_plank');
hold('hang', 'upper', 'dead_hang');
hold('still', 'upper',
  'tucked_l_sit', 'parallel_bar_lsit', 'one_leg_l_sit', 'towel_isometric_row', 'wall_handstand_hold', 'doorway_chest_stretch',
  'hip_flexor_stretch', 'hamstring_stretch', 'deep_squat_hold', 'pigeon_stretch', 'downward_dog');

clock(false, 'fast_mountain_climber', 'jumping_jacks', 'high_knees', 'flutter_kicks', 'joint_circles', 'wrist_prep');
clock(true, 'db_farmers_walk', 'kb_suitcase_carry', 'bear_crawl');

for (const [id, profile] of Object.entries(PROFILES)) profile.eachSide = EACH_SIDE.has(id);

export const CAMERA_PROFILES: Readonly<Record<string, CoachProfile>> = PROFILES;

/** Every exercise has a profile. One added later and not described yet falls back on a plain clock or counter. */
export function getCameraProfile(exerciseId: string, isTimed = false): CoachProfile {
  const known = PROFILES[exerciseId];
  if (known) return known;
  const common = { zone: 'upper', from: 'any', eachSide: EACH_SIDE.has(exerciseId) } as const;
  if (isTimed) return { ...common, kind: 'clock', walks: false };
  return { ...common, kind: 'reps', move: 'other', limbs: 'both', cycles: 1, signals: [{ of: 'body', by: -0.25 }, { of: 'hands', by: 0.25 }] };
}

/** Counted in seconds */
export const isHold = (profile: CoachProfile): boolean => profile.kind !== 'reps';

/** Where to put the phone, shown while the person gets in place */
export function placeText(profile: CoachProfile): string {
  const { zone, from } = profile;
  if (profile.kind === 'clock' && profile.walks) return 'Pose l’iPhone où tu veux : le chrono continue même si tu sors de l’image.';
  if (profile.kind === 'reps' && profile.move === 'push' && from === 'any' && zone === 'upper') {
    return 'Pose l’iPhone au sol, devant toi ou de profil, incliné vers toi : le haut du corps suffit.';
  }
  const angle = from === 'front' ? 'face à toi' : from === 'side' ? 'de profil' : 'de face, de trois quarts ou de profil';
  if (zone === 'upper') return `Pose l’iPhone ${angle}, à 1 ou 2 m : le haut du corps suffit.`;
  if (zone === 'floor') return `Pose l’iPhone ${angle}, à environ 2 m : du visage aux genoux.`;
  return `Pose l’iPhone ${angle}, à environ 2 m : épaules, hanches et genoux visibles.`;
}
