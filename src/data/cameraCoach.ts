/**
 * What the camera coach watches for each exercise. An exercise without a profile (stretches, moves
 * too small to be seen) simply has no camera button.
 */

export type Joint = 'elbow' | 'shoulder' | 'hip' | 'knee';

export type CoachProfile = {
  /** Exercise done on one side, then again on the other */
  eachSide?: boolean;
  /** Where to put the phone, shown while the person gets in place */
  place: string;
} & (
  | {
      kind: 'pushup' | 'pullup' | 'dip' | 'squat';
      /**
       * Which side is measured: average of both, the most bent one, or the leg that carries the body
       * (the other one is in the air or on a chair)
       */
      side: 'mean' | 'min' | 'planted';
      /** Angle under which the bottom is reached, and over which the limb is straight again */
      low: number;
      high: number;
      /** Straight line to keep from shoulders to ankles, or to knees. Absent: not checked */
      line?: 'ankle' | 'knee';
      /** Shortest time between two reps, when longer than usual */
      minGapMs?: number;
      /** Done against a wall, so the body stays upright */
      upright?: boolean;
    }
  | { kind: 'plank' | 'wallsit' }
  /** Any repeated move: learns the amplitude from the first reps */
  | { kind: 'cycle'; joint: Joint; side: 'mean' | 'best' | 'alternate' }
  /** Stopwatch that runs while the person is in the picture */
  | { kind: 'timer' }
);

const PROFILE_VIEW = 'Pose l’iPhone de profil, à environ 2 m, bien calé au sol.';
const LOW_VIEW = 'Pose l’iPhone de profil, bas et calé, à environ 2 m.';
const FRONT_VIEW = 'Pose l’iPhone à hauteur de taille, à 2 ou 3 m, de face ou de trois quarts.';
/** Seen from the front, knees bend toward the camera: nothing to measure in the picture */
const QUARTER_VIEW = 'Pose l’iPhone de profil ou de trois quarts, à hauteur de genou, à 2 ou 3 m.';
const BAR_VIEW = 'Pose l’iPhone face à toi, à 2 ou 3 m : bras et visage doivent rester visibles en haut.';

const PROFILES: Record<string, CoachProfile> = {};
const define = (profile: CoachProfile, ...ids: string[]) => {
  for (const id of ids) PROFILES[id] = profile;
};

/* ---------- Measured exercises: fixed thresholds ---------- */

const PUSHUP = { kind: 'pushup', side: 'mean', low: 95, high: 155, line: 'ankle', place: LOW_VIEW } as const;
define(PUSHUP, 'standard_pushup', 'incline_pushup', 'knuckle_pushup', 'diamond_pushup', 'decline_pushup', 'pseudo_planche_pushup', 'wide_pushup', 'ring_pushup', 'band_pushup');
// Too fast at the top to be caught fully straight
define({ ...PUSHUP, high: 145 }, 'clap_pushup');
define({ ...PUSHUP, line: 'knee' }, 'knee_pushup');
define({ ...PUSHUP, upright: true }, 'wall_pushup');
define({ ...PUSHUP, side: 'min' }, 'archer_pushup');
define({ ...PUSHUP, line: undefined }, 'spiderman_pushup');
define({ ...PUSHUP, line: undefined, high: 150 }, 'pike_pushup');

const PULLUP = { kind: 'pullup', side: 'mean', low: 75, high: 150, place: BAR_VIEW } as const;
define(PULLUP, 'pullup_pronated', 'chinup_supinated', 'neutral_grip_pullup', 'wide_grip_pullup', 'commando_pullup', 'band_assisted_pullup');
define({ ...PULLUP, side: 'min', high: 145 }, 'archer_pullup');

const DIP = { kind: 'dip', side: 'mean', low: 95, high: 155, place: PROFILE_VIEW } as const;
define(DIP, 'chair_dips', 'parallel_bar_dips', 'ring_dips');
// Elbows open outward: seen from the front, and looking less bent than they are
define({ ...DIP, low: 105, place: FRONT_VIEW }, 'chest_lean_dips');
define({ ...DIP, high: 150 }, 'straight_bar_dips');

const SQUAT = { kind: 'squat', side: 'mean', low: 100, high: 160, place: QUARTER_VIEW } as const;
define(SQUAT, 'bodyweight_squat', 'tempo_squat', 'sumo_squat', 'db_goblet_squat', 'kb_goblet_squat', 'bb_back_squat', 'bb_front_squat', 'db_thruster');
define(SQUAT, 'reverse_lunge', 'forward_lunge', 'db_walking_lunge');
// The knees bend again on landing: that is not another rep
define({ ...SQUAT, high: 145, minGapMs: 1400 }, 'jump_squat');
define({ ...SQUAT, side: 'min' }, 'lateral_lunge', 'cossack_squat');
define({ ...SQUAT, side: 'planted', high: 150, eachSide: true }, 'bulgarian_split_squat', 'db_bulgarian_squat', 'split_squat', 'shrimp_squat');
define({ ...SQUAT, side: 'min', high: 150, eachSide: true }, 'assisted_pistol_squat', 'pistol_squat');

/* ---------- Holds: only the time in a correct position counts ---------- */

define({ kind: 'plank', place: LOW_VIEW }, 'forearm_plank', 'reverse_plank');
define({ kind: 'plank', eachSide: true, place: 'Pose l’iPhone face à toi, bas et calé, à environ 2 m.' }, 'side_plank');
define({ kind: 'wallsit', place: PROFILE_VIEW }, 'wall_sit');

/* ---------- Generic mode: the main joint goes back and forth ---------- */

const cycle = (joint: Joint, side: 'mean' | 'best' | 'alternate', place: string, ...ids: string[]) =>
  define({ kind: 'cycle', joint, side, place }, ...ids);
const cycleEachSide = (joint: Joint, place: string, ...ids: string[]) =>
  define({ kind: 'cycle', joint, side: 'best', eachSide: true, place }, ...ids);

cycle('elbow', 'mean', PROFILE_VIEW,
  'table_inverted_row', 'australian_pullup', 'ring_row', 'doorframe_row', 'ring_face_pull', 'band_face_pull', 'band_seated_row',
  'superman_pulldown', 'floor_pull_slides', 'hindu_pushup', 'floor_tricep_extension', 'handstand_pushup_wall',
  'db_bench_press', 'db_incline_press', 'db_floor_press', 'bb_bench_press', 'bb_close_grip_bench', 'bb_incline_bench',
  'machine_chest_press', 'band_chest_press', 'db_bent_over_row', 'bb_bent_over_row', 'db_chest_supported_row', 'cable_seated_row',
  'db_tricep_kickback', 'band_tricep_pushdown', 'cable_tricep_pushdown');
cycle('elbow', 'mean', FRONT_VIEW,
  'db_overhead_press', 'bb_overhead_press', 'db_arnold_press', 'db_bicep_curl', 'db_hammer_curl', 'db_reverse_curl', 'bb_curl',
  'band_curl', 'db_incline_curl', 'db_overhead_tricep', 'band_lat_pulldown', 'cable_lat_pulldown');
cycle('elbow', 'mean', BAR_VIEW, 'negative_pullup');
cycle('elbow', 'alternate', LOW_VIEW, 'db_renegade_row', 'plank_shoulder_tap', 'kb_gorilla_row');
cycleEachSide('elbow', PROFILE_VIEW, 'db_one_arm_row', 'db_concentration_curl');
define({ kind: 'cycle', joint: 'elbow', side: 'mean', eachSide: true, place: PROFILE_VIEW }, 'band_pallof_press');
cycle('shoulder', 'mean', FRONT_VIEW,
  'wall_angel', 'db_lateral_raise', 'band_lateral_raise', 'db_front_raise');
cycle('shoulder', 'mean', PROFILE_VIEW, 'band_straight_arm_pulldown', 'db_pullover');
cycle('hip', 'mean', PROFILE_VIEW,
  'glute_bridge', 'leg_raises', 'hanging_knee_raise', 'hanging_leg_raise', 'parallel_bar_knee_raise', 'reverse_crunch', 'v_up',
  'toes_to_bar', 'cable_crunch', 'db_rdl', 'bb_rdl', 'bb_deadlift', 'bench_hip_thrust', 'bb_hip_thrust', 'kb_swing');
cycle('hip', 'alternate', LOW_VIEW, 'slow_mountain_climber', 'bird_dog', 'dead_bug');
cycleEachSide('hip', PROFILE_VIEW, 'single_leg_glute_bridge', 'single_leg_deadlift', 'donkey_kick', 'chair_step_up');
cycle('knee', 'mean', PROFILE_VIEW, 'sliding_leg_curl', 'nordic_curl', 'machine_leg_press', 'machine_leg_curl', 'machine_leg_extension');

define({ kind: 'timer', place: PROFILE_VIEW },
  'superman_hold', 'hollow_body_hold', 'tucked_l_sit', 'bear_plank', 'flutter_kicks', 'prone_cobra', 'fast_mountain_climber',
  'parallel_bar_lsit', 'towel_isometric_row', 'wall_handstand_hold');
define({ kind: 'timer', eachSide: true, place: PROFILE_VIEW }, 'one_leg_l_sit');
define({ kind: 'timer', place: FRONT_VIEW }, 'high_knees', 'jumping_jacks');

export const CAMERA_PROFILES: Readonly<Record<string, CoachProfile>> = PROFILES;

export const getCameraProfile = (exerciseId: string): CoachProfile | undefined => PROFILES[exerciseId];

/** The exercises with their own rules; the others use the generic counter or the stopwatch */
export const isMeasured = (profile: CoachProfile): boolean => profile.kind !== 'cycle' && profile.kind !== 'timer';

export const isHold = (profile: CoachProfile): boolean =>
  profile.kind === 'plank' || profile.kind === 'wallsit' || profile.kind === 'timer';
