import { Metric, PARTS_OF, Part, Stance } from '../engine/poseMeasures';
import { EACH_SIDE } from '../engine/timing';

/**
 * What the camera coach watches for each exercise: all 196 have a profile (checked by verify-coach).
 *
 * Reps are read in a few measures. Each number is the change from the start position to the full movement,
 * in meters or degrees, signed. It is set at 80 % of what a complete rep gives from the least favorable angle,
 * which is also what the detector finds on a real picture: a complete rep passes, a half rep does not.
 * The first measure that is reliable counts the rep, the others have to confirm it. Heights come first: they
 * hardly depend on where the phone is, and the upper body is enough for most of them.
 */

export interface Signal {
  of: Metric;
  by: number;
}

/** What has to be in the picture: head and shoulders / down to the knees / lying on the floor */
export type Zone = 'upper' | 'legs' | 'floor';
/** Where the phone can be. quarter = from any angle except straight from the side */
export type From = 'any' | 'front' | 'quarter' | 'side';
export type Move = 'push' | 'dip' | 'pull' | 'squat' | 'hinge' | 'other';
/**
 * plank: shoulders held above forearms or hands. wallsit: thighs horizontal. lift: part of the body kept off
 * the floor. hang: hands above the shoulders. still: a stretch, any position that is kept.
 */
export type HoldPose = 'plank' | 'wallsit' | 'lift' | 'hang' | 'still';

/** Something that is higher (or lower) while holding than at rest. Meters. body and hips: change only */
export interface Lift {
  of: Metric;
  rest: number;
  held: number;
}

interface Common {
  zone: Zone;
  from: From;
  /** How the body is placed, to recognize invented legs and a posture that has nothing to do with the exercise */
  stance: Stance;
  /** Done on one side, then again on the other */
  eachSide?: boolean;
}

export interface RepProfile extends Common {
  kind: 'reps';
  move: Move;
  signals: readonly Signal[];
  /** At least one of them has to follow the rep, among those that are seen. By default the other signals */
  confirm?: readonly Signal[];
  /** Explosive: a complete rep may take half a second */
  fast?: boolean;
  /** both = the two sides together, one = the side that works, turns = each side counts its own rep */
  limbs: 'both' | 'one' | 'turns';
  /** Times the measures go back and forth for one rep */
  cycles: 1 | 2;
  /**
   * Movement that goes past the start position on both sides, or never comes back exactly to it: part of the
   * movement under which the person is back
   */
  back?: number;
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
  /** plank: what carries the shoulders */
  support?: 'elbow' | 'wrist';
  /** The body rests on one arm only */
  oneArm?: boolean;
  /** Hips have no line to follow */
  anyHips?: boolean;
  /** Done standing or hanging: nothing to fall back on */
  upright?: boolean;
  lifts?: readonly Lift[];
}

/** Timed moves: the clock starts after the countdown and runs on its own */
export interface ClockProfile extends Common {
  kind: 'clock';
  /** Walking: leaving the picture does not stop the clock */
  walks: boolean;
  /** Always moving: somebody who stops for two seconds is resting */
  moves?: boolean;
}

export type CoachProfile = RepProfile | HoldProfile | ClockProfile;

const PROFILES: Record<string, CoachProfile> = {};

type Extra = Partial<Pick<RepProfile, 'limbs' | 'cycles' | 'back' | 'minGapMs' | 'straight' | 'slow' | 'stance' | 'fast' | 'confirm'>>;
type Row = readonly [id: string, signals: Partial<Record<Metric, number>>, extra?: Extra];

const list = (signals: Partial<Record<Metric, number>>): Signal[] => Object.entries(signals).map(([of, by]) => ({ of: of as Metric, by }));

function reps(move: Move, zone: Zone, from: From, stance: Stance, rows: readonly Row[], common: Extra = {}): void {
  for (const [id, signals, extra] of rows) {
    PROFILES[id] = {
      kind: 'reps',
      move,
      zone,
      from,
      stance,
      limbs: 'both',
      cycles: 1,
      signals: list(signals),
      ...common,
      ...extra,
    };
  }
}

const hold = (pose: HoldPose, zone: Zone, stance: Stance, id: string, extra: Partial<HoldProfile> = {}) => {
  PROFILES[id] = { kind: 'hold', pose, zone, stance, from: 'any', ...extra };
};
const clock = (extra: Partial<ClockProfile>, ...ids: string[]) => {
  for (const id of ids) PROFILES[id] = { kind: 'clock', walks: false, zone: 'upper', from: 'any', stance: 'any', ...extra };
};
const lifted = (of: Metric, rest: number, held: number): Lift => ({ of, rest, held });

/* ---------- Pushing with the body: shoulders go down, whatever the legs do ---------- */

const ALIGNED: Extra = { straight: 'ankle' };
reps('push', 'upper', 'any', 'prone', [
  ['standard_pushup', { body: -0.24, hands: 0.24, elbow: -100 }, ALIGNED],
  ['incline_pushup', { body: -0.23, hands: 0.23, elbow: -106 }, { ...ALIGNED, stance: 'any' }],
  ['knee_pushup', { body: -0.22, hands: 0.22, elbow: -100 }, { straight: 'knee' }],
  ['knuckle_pushup', { body: -0.23, hands: 0.23, elbow: -100 }, ALIGNED],
  ['diamond_pushup', { body: -0.2, hands: 0.2, elbow: -88 }, ALIGNED],
  ['decline_pushup', { body: -0.19, hands: 0.19, elbow: -90 }, ALIGNED],
  ['pseudo_planche_pushup', { body: -0.18, hands: 0.18, elbow: -69 }, ALIGNED],
  ['archer_pushup', { body: -0.16, hands: 0.17 }, ALIGNED],
  ['wide_pushup', { body: -0.18, hands: 0.18, elbow: -73 }, ALIGNED],
  ['ring_pushup', { body: -0.25, hands: 0.25, elbow: -113 }, ALIGNED],
  ['band_pushup', { body: -0.23, hands: 0.23, elbow: -100 }, ALIGNED],
  ['clap_pushup', { body: -0.24, hands: 0.22, elbow: -94 }, { fast: true }],
  ['spiderman_pushup', { body: -0.23, hands: 0.24, elbow: -94 }],
  ['pike_pushup', { body: -0.14, hands: 0.13, elbow: -78 }],
  ['handstand_pushup_wall', { body: -0.17, hands: 0.17, elbow: -75 }, { stance: 'any' }],
  ['floor_tricep_extension', { body: -0.14, hands: 0.14, elbow: -71 }],
  ['scapular_pushup', { head: -0.075, body: -0.05 }],
]);
reps('push', 'upper', 'side', 'any', [['wall_pushup', { elbow: -80, arm: -28 }]]);
reps('push', 'legs', 'any', 'any', [['hindu_pushup', { hips: -0.34, shoulder: -110 }]]);

reps('dip', 'upper', 'any', 'any', [
  ['chair_dips', { body: -0.155, hands: 0.155 }],
  ['parallel_bar_dips', { body: -0.132, hands: 0.132 }],
  ['chest_lean_dips', { body: -0.16, hands: 0.16, elbow: -56 }],
  ['straight_bar_dips', { body: -0.21, hands: 0.21, elbow: -67 }],
  ['ring_dips', { body: -0.158, hands: 0.155, elbow: -54 }],
]);

/* ---------- Pulling the body ---------- */

reps('pull', 'upper', 'any', 'any', [
  ['pullup_pronated', { body: 0.31, hands: -0.31, elbow: -95 }],
  ['chinup_supinated', { body: 0.31, hands: -0.31, elbow: -95 }],
  ['neutral_grip_pullup', { body: 0.31, hands: -0.31, elbow: -95 }],
  ['band_assisted_pullup', { body: 0.3, hands: -0.3, elbow: -95 }],
  ['wide_grip_pullup', { body: 0.24, hands: -0.245, elbow: -59 }],
  ['commando_pullup', { body: 0.31, hands: -0.31, arm: -90 }],
  ['archer_pullup', { body: 0.23, hands: -0.22, arm: -42 }],
  ['negative_pullup', { hands: -0.315, elbow: -105, arm: -96 }],
  ['muscle_up_bar', { body: 0.895, hands: -0.785 }],
  ['scapular_pullup', { head: 0.082, body: 0.05 }, { confirm: [] }],
  ['table_inverted_row', { body: 0.265, hands: -0.26, elbow: -78 }],
  ['australian_pullup', { body: 0.26, hands: -0.245, elbow: -75 }],
  ['ring_row', { body: 0.4, hands: -0.27, elbow: -95 }],
]);

/* ---------- Pulling a weight, a band or a cable ---------- */

reps('other', 'upper', 'any', 'any', [
  ['ring_face_pull', { elbow: -58 }],
  ['band_face_pull', { elbow: -60 }],
  ['band_seated_row', { elbow: -56, arm: -40 }],
  ['cable_seated_row', { elbow: -60, arm: -36 }],
  ['band_lat_pulldown', { hands: -0.325, elbow: -76, arm: -82 }],
  ['cable_lat_pulldown', { hands: -0.285, elbow: -64, arm: -70 }],
  ['band_straight_arm_pulldown', { hands: -0.425, arm: -71 }],
  ['db_bent_over_row', { hands: 0.08 }],
  ['bb_bent_over_row', { hands: 0.125 }],
  ['db_chest_supported_row', { hands: 0.105 }],
  ['db_shrug', { head: -0.06, body: 0.06 }],
  ['db_bicep_curl', { hands: 0.31, elbow: -97 }],
  ['db_hammer_curl', { hands: 0.29, elbow: -93 }],
  ['db_reverse_curl', { hands: 0.255, elbow: -78 }],
  ['bb_curl', { hands: 0.305, elbow: -93 }],
  ['band_curl', { hands: 0.29, elbow: -88 }],
  ['db_incline_curl', { hands: 0.28, elbow: -99 }],
  ['db_wrist_curl', { grip: 0.085 }],
  ['db_one_arm_row', { hands: 0.185, arm: 48 }, { limbs: 'one' }],
  ['db_concentration_curl', { hands: 0.27 }, { limbs: 'one' }],
]);
reps('other', 'upper', 'side', 'any', [['doorframe_row', { elbow: -81, arm: -56 }]]);
reps('other', 'floor', 'any', 'floor', [
  ['superman_pulldown', { elbow: -90, shoulder: -83 }],
  ['floor_pull_slides', { elbow: -80 }],
  ['wyt_floor', { shoulder: 59 }],
  ['reverse_snow_angels', { shoulder: -96 }],
]);

/* ---------- Pressing, raising and extending ---------- */

reps('other', 'upper', 'any', 'any', [
  ['db_overhead_press', { hands: 0.335, elbow: 97, arm: 96 }],
  ['db_arnold_press', { hands: 0.345, elbow: 98, arm: 106 }],
  ['bb_overhead_press', { hands: 0.385, elbow: 99, arm: 116 }],
  ['db_lateral_raise', { hands: 0.39, arm: 50 }],
  ['band_lateral_raise', { hands: 0.38, arm: 51 }],
  ['db_front_raise', { hands: 0.335, arm: 53 }],
  ['db_reverse_fly', { hands: 0.31, gap: 0.7 }],
  ['db_overhead_tricep', { hands: -0.268, elbow: -98 }],
  ['db_tricep_kickback', { hands: 0.075 }],
  ['band_tricep_pushdown', { hands: -0.19, elbow: 69 }],
  ['cable_tricep_pushdown', { hands: -0.195, elbow: 76 }],
  ['band_pallof_press', { elbow: 76 }],
  ['wall_angel', { hands: 0.285, arm: 78 }],
  ['band_chest_press', { elbow: 84 }],
  ['machine_chest_press', { elbow: 70 }],
  ['db_bench_press', { hands: -0.22, elbow: -72 }, { stance: 'floor' }],
  ['db_incline_press', { hands: -0.215, elbow: -74 }, { stance: 'floor' }],
  ['db_floor_press', { hands: -0.2, elbow: -66 }, { stance: 'floor' }],
  ['bb_bench_press', { hands: -0.26, elbow: -86 }, { stance: 'floor' }],
  ['bb_close_grip_bench', { hands: -0.265, elbow: -84 }, { stance: 'floor' }],
  ['bb_incline_bench', { hands: -0.23, elbow: -76 }, { stance: 'floor' }],
  ['db_fly', { gap: 0.72, hands: -0.175 }, { stance: 'floor' }],
  ['db_incline_fly', { gap: 0.7, hands: -0.155 }, { stance: 'floor' }],
  ['db_pullover', { hands: -0.25, arm: -38 }, { stance: 'floor' }],
  ['band_dislocates', { hands: 0.71 }, { cycles: 2, back: 0.35 }],
]);
reps('other', 'upper', 'front', 'any', [['kb_halo', { ahead: -0.3 }, { fast: true }]]);

/* ---------- Legs: the hips go down and the knees bend ---------- */

/** Knees get closer to the height of the hips, or the angle closes */
const KNEES_BEND: Extra = { confirm: list({ knees: 0.22, knee: -55 }) };
reps('squat', 'legs', 'any', 'standing', [
  ['bodyweight_squat', { hips: -0.36, body: -0.43 }],
  ['tempo_squat', { hips: -0.385, body: -0.46 }],
  ['db_goblet_squat', { hips: -0.405, body: -0.44 }],
  ['kb_goblet_squat', { hips: -0.41, body: -0.455 }],
  ['bb_back_squat', { hips: -0.365, body: -0.455 }],
  ['bb_front_squat', { hips: -0.385, body: -0.41 }],
  ['db_thruster', { hips: -0.36, body: -0.4 }],
  ['sumo_squat', { hips: -0.26, body: -0.275 }],
  // The knees bend again on landing: that is not another rep
  ['jump_squat', { hips: -0.4, body: -0.45 }, { minGapMs: 1100, fast: true }],
  ['reverse_lunge', { hips: -0.315, body: -0.28 }],
  ['forward_lunge', { hips: -0.285, body: -0.21 }],
  ['db_walking_lunge', { hips: -0.285, body: -0.21 }],
  ['lateral_lunge', { hips: -0.31, body: -0.365 }],
  ['cossack_squat', { hips: -0.32, body: -0.38 }],
  ['jump_lunge', { hips: -0.4, body: -0.4 }, { cycles: 2, fast: true }],
  ['skater_hops', { hips: -0.255, body: -0.325 }, { cycles: 2, fast: true, confirm: list({ knees: 0.1, knee: -35 }) }],
  ['bulgarian_split_squat', { hips: -0.2, body: -0.195 }],
  ['db_bulgarian_squat', { hips: -0.2, body: -0.2 }],
  ['split_squat', { hips: -0.205, body: -0.2 }],
  ['assisted_pistol_squat', { hips: -0.46, body: -0.525 }],
  ['pistol_squat', { hips: -0.48, body: -0.57 }],
  ['shrimp_squat', { hips: -0.35, body: -0.38 }],
], KNEES_BEND);
reps('other', 'legs', 'any', 'standing', [
  ['chair_step_up', { hips: 0.315, body: 0.295 }, { stance: 'any' }],
  ['standing_calf_raise', { hips: 0.068, body: 0.055 }],
  ['db_calf_raise', { hips: 0.093, body: 0.085 }],
  ['single_leg_calf_raise', { hips: 0.09, body: 0.085 }],
  ['leg_swings', { hip: -32 }, { limbs: 'one', fast: true }],
]);
reps('hinge', 'legs', 'any', 'standing', [
  ['db_rdl', { body: -0.25 }],
  ['bb_rdl', { body: -0.23 }],
  ['bb_deadlift', { body: 0.38 }, { stance: 'any' }],
  ['single_leg_deadlift', { body: -0.265, stance: 0.55 }],
  ['kb_swing', { hands: 0.28, body: 0.215 }, { stance: 'any', fast: true }],
]);
reps('other', 'floor', 'any', 'floor', [
  ['glute_bridge', { hips: 0.13, knees: -0.11 }],
  ['single_leg_glute_bridge', { hips: 0.13 }],
  ['bench_hip_thrust', { hips: 0.2 }],
  ['bb_hip_thrust', { hips: 0.185 }],
  ['hamstring_walkout', { hips: -0.09, knee: 56 }],
  ['sliding_leg_curl', { hips: 0.095, knee: -62 }],
  ['nordic_curl', { body: -0.375, head: -0.115 }, { stance: 'any' }],
  ['machine_leg_press', { tuck: -0.145, knee: -62 }],
  ['machine_leg_curl', { knee: -71, feet: 0.2 }],
  ['machine_leg_extension', { feet: 0.24, knee: 46 }],
  ['donkey_kick', { knees: 0.245, feet: 0.445 }, { limbs: 'one' }],
  ['band_glute_kickback', { stance: 0.23, feet: 0.11 }, { limbs: 'one', stance: 'any' }],
]);

/* ---------- Trunk, whole body and mobility ---------- */

reps('other', 'floor', 'any', 'floor', [
  ['leg_raises', { feet: -0.46, knees: -0.23 }],
  ['reverse_crunch', { knees: -0.185, tuck: -0.175 }],
  ['v_up', { body: 0.22 }, { confirm: list({ knees: 0.22, feet: 0.4 }) }],
    ['bicycle_crunch', { knees: -0.215 }, { limbs: 'one', fast: true }],
  ['cat_cow', { head: -0.22 }, { slow: true, back: 0.5 }],
  ['silent_burpee', { body: -0.68, hips: -0.41 }, { stance: 'any' }],
  ['burpee_jump', { body: -0.845, hips: -0.555 }, { stance: 'any', fast: true }],
  ['inchworm', { feet: 0.42 }, { slow: true, back: 0.35, stance: 'any' }],
  ['wall_walk', { hips: 0.38, feet: 0.45 }, { slow: true, stance: 'any' }],
  ['kb_turkish_getup', { body: 0.92, hips: 0.55 }, { slow: true, stance: 'any' }],
  ['open_book', { gap: 0.66 }, { slow: true }],
  ['thread_the_needle', { hands: 0.31 }, { limbs: 'one', slow: true }],
  ['worlds_greatest_stretch', { gap: 0.735, hands: 0.46 }, { slow: true, stance: 'any' }],
]);
// One side after the other: both have to be seen
reps('other', 'floor', 'quarter', 'floor', [
  ['dead_bug', { hands: -0.27 }, { limbs: 'turns' }],
  ['bird_dog', { hands: 0.42 }, { limbs: 'turns' }],
  ['slow_mountain_climber', { tuck: -0.29 }, { limbs: 'turns', fast: true }],
]);
reps('other', 'upper', 'quarter', 'any', [
  ['kb_gorilla_row', { hands: 0.21, arm: 59 }, { limbs: 'turns' }],
  ['db_renegade_row', { hands: 0.265, elbow: -68 }, { limbs: 'turns', stance: 'prone' }],
  ['plank_shoulder_tap', { hands: 0.305 }, { limbs: 'turns', stance: 'prone', fast: true }],
]);
// Distances between the hands or the feet
reps('other', 'upper', 'quarter', 'any', [
  ['band_pull_apart', { gap: 0.72 }],
  ['band_external_rotation', { gap: 0.4 }],
  ['cable_fly', { gap: -0.62 }],
]);
reps('other', 'legs', 'front', 'any', [['band_lateral_walk', { stance: 0.142 }, { cycles: 2, fast: true }]]);
reps('other', 'floor', 'front', 'floor', [
  ['russian_twist', { sweep: -0.33 }, { fast: true, back: 0.5 }],
  ['hip_90_90', { sway: -0.31 }, { slow: true, back: 0.5 }],
]);
reps('other', 'upper', 'any', 'any', [
  ['cable_crunch', { body: -0.185, head: -0.21 }],
  ['band_woodchop', { hands: -0.43, arm: -70 }],
  ['ankle_wall_mobility', { elbow: -37 }, { slow: true }],
]);
reps('other', 'legs', 'any', 'any', [
  ['hanging_knee_raise', { knees: 0.585, feet: 0.685 }],
  ['hanging_leg_raise', { knees: 0.495, feet: 0.945 }],
  ['parallel_bar_knee_raise', { knees: 0.51, feet: 0.57 }],
  ['toes_to_bar', { knees: 0.64, feet: 1.26 }],
  ['kb_clean_press', { hands: 0.71, arm: 129 }, { limbs: 'one' }],
  ['kb_snatch', { hands: 0.71, arm: 117 }, { limbs: 'one', fast: true }],
]);

/* ---------- Holds, stretches and timed moves ---------- */

hold('plank', 'upper', 'prone', 'forearm_plank', { support: 'elbow' });
hold('plank', 'upper', 'floor', 'side_plank', { support: 'elbow', oneArm: true });
// Sitting down with straight arms does not lower the shoulders: the hips tell
hold('plank', 'upper', 'floor', 'reverse_plank', { support: 'wrist', lifts: [lifted('hips', 0, 0.26)] });
hold('plank', 'upper', 'prone', 'bear_plank', { support: 'wrist', anyHips: true });
hold('wallsit', 'legs', 'standing', 'wall_sit', { upright: true });
hold('lift', 'floor', 'floor', 'superman_hold', { lifts: [lifted('feet', -0.03, 0.15), lifted('head', -0.09, -0.02), lifted('torso', 0.03, 0.1), lifted('body', 0, 0.09)] });
hold('lift', 'floor', 'floor', 'prone_cobra', { lifts: [lifted('head', -0.1, -0.01), lifted('torso', 0.03, 0.11), lifted('body', 0, 0.09)] });
hold('lift', 'floor', 'floor', 'hollow_body_hold', { lifts: [lifted('feet', 0.08, 0.42), lifted('head', 0.09, 0.17), lifted('torso', -0.02, 0.1), lifted('body', 0, 0.1)] });
hold('lift', 'upper', 'floor', 'tucked_l_sit', { lifts: [lifted('hips', 0, 0.09)] });
hold('lift', 'upper', 'floor', 'one_leg_l_sit', { lifts: [lifted('hips', 0, 0.09)] });
hold('lift', 'legs', 'any', 'parallel_bar_lsit', { upright: true, lifts: [lifted('feet', -0.82, -0.02), lifted('knees', -0.42, 0)] });
hold('lift', 'legs', 'any', 'wall_handstand_hold', { upright: true, lifts: [lifted('feet', 0.1, 0.72)] });
hold('lift', 'legs', 'any', 'deep_squat_hold', { upright: true, lifts: [lifted('knees', -0.4, 0.2)] });
hold('lift', 'legs', 'any', 'downward_dog', { upright: true, lifts: [lifted('torso', 0.12, -0.3)] });
hold('hang', 'upper', 'any', 'dead_hang', { upright: true });
hold('still', 'upper', 'any', 'doorway_chest_stretch', { upright: true });
for (const id of ['child_pose_breathing', 'towel_isometric_row', 'hip_flexor_stretch', 'hamstring_stretch', 'pigeon_stretch']) hold('still', 'upper', 'any', id);

clock({ moves: true }, 'fast_mountain_climber', 'jumping_jacks', 'high_knees', 'flutter_kicks');
clock({}, 'joint_circles', 'wrist_prep');
clock({ walks: true }, 'db_farmers_walk', 'kb_suitcase_carry', 'bear_crawl');

for (const [id, profile] of Object.entries(PROFILES)) profile.eachSide = EACH_SIDE.has(id);

export const CAMERA_PROFILES: Readonly<Record<string, CoachProfile>> = PROFILES;

/** Every exercise has a profile. One added later and not described yet falls back on a plain clock or counter. */
export function getCameraProfile(exerciseId: string, isTimed = false): CoachProfile {
  const known = PROFILES[exerciseId];
  if (known) return known;
  const common = { zone: 'upper', from: 'any', stance: 'any', eachSide: EACH_SIDE.has(exerciseId) } as const;
  if (isTimed) return { ...common, kind: 'clock', walks: false };
  return { ...common, kind: 'reps', move: 'other', limbs: 'both', cycles: 1, signals: [{ of: 'body', by: -0.25 }, { of: 'hands', by: 0.25 }] };
}

/** What has to be seen before anything is counted: the measure that leads, and the knees of somebody squatting */
export function neededParts(profile: CoachProfile): readonly Part[] {
  if (profile.kind === 'clock') return ['shoulder'];
  if (profile.kind === 'reps') {
    if (profile.move === 'squat') return ['hip', 'knee'];
    return PARTS_OF[profile.signals[0].of];
  }
  if (profile.pose === 'wallsit') return ['shoulder', 'hip', 'knee'];
  return profile.pose === 'hang' ? ['shoulder', 'wrist'] : ['shoulder'];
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
  if (profile.kind === 'hold' && profile.pose === 'plank') {
    return `Pose l’iPhone au sol, de profil ou de trois quarts, à environ 2 m : épaules et ${profile.support === 'elbow' ? 'avant-bras' : 'mains'} bien visibles.`;
  }
  const angle = { front: 'face à toi', side: 'de profil', quarter: 'de face ou de trois quarts', any: 'de face, de trois quarts ou de profil' }[from];
  if (zone === 'upper') return `Pose l’iPhone ${angle}, à 1 ou 2 m : le haut du corps suffit.`;
  if (zone === 'floor') return `Pose l’iPhone ${angle}, à environ 2 m : du visage aux genoux.`;
  return `Pose l’iPhone ${angle}, à environ 2 m : épaules, hanches et genoux visibles.`;
}
