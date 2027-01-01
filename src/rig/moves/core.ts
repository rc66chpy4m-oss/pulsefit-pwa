import {
  ALL_FOURS,
  KNEEL,
  KNEELING_LEG,
  STAND,
  backOff,
  bodyLine,
  dipBars,
  downUp,
  fault,
  flow,
  hang,
  isometric,
  kneesAhead,
  legsOff,
  onBack,
  outBack,
  pike,
  pullupBar,
  pushup,
  sag,
  toward,
  upDown,
  walk,
} from '../kit';
import type { Angles, Gear, MoveSpec, Pose, Reach, V3 } from '../types';

/* ---------- Planks ---------- */

const ELBOWS: Reach = { at: [74.5, 4, 17], flat: true, fingers: [1, 0, 0], pole: [1, -1, 0] };
const TOES = { legs: { at: [-78, 17, 6] }, foot: -78 } as const;
const PLANK: Pose = { ...bodyLine([-78, 17], 7.1), pivot: undefined, neck: 0, arms: ELBOWS, ...TOES };
const PLANK_REST: Pose = { ...PLANK, pelvis: [5, 13.5, 0], lean: 68 };

/**
 * Side plank on the right forearm, chest facing the side camera: tilt lays the trunk on its side,
 * turn brings the head to the left of the picture.
 */
const SIDE_ARMS: Pose['arms'] = {
  R: { at: [-60, 4, 22], flat: true, fingers: [-0.45, 0, 1], pole: [-0.2, 0, 1] },
  L: { swing: 4, spread: 7, bend: 14 },
};
const SIDE: Pose = { pelvis: [0, 37.2, 0], lean: 0, tilt: 74.1, turn: 90, arms: SIDE_ARMS, legs: { R: { swing: 0 }, L: { swing: 0, spread: -6 } }, foot: 0 };
const SIDE_REST: Pose = { ...SIDE, pelvis: [0.5, 18, 0], tilt: 46.4, legs: { R: { swing: 0, spread: -40.3 }, L: { swing: 0, spread: 36.6 } } };

const high = pushup({ low: 21, behind: 6, width: 21 });
const TAP_STANCE: Pose['legs'] = { at: [-78, 17, 15] };
const tap = (hand: V3, shift: number): Pose => ({
  ...high.top,
  pelvis: [high.top.pelvis[0], high.top.pelvis[1], shift],
  arms: {
    L: { ...high.hands, at: [high.hands.at[0], high.hands.at[1], -high.hands.at[2]] },
    R: { at: hand, flat: true, fingers: [0.5, 0.2, -1], pole: [0.2, -0.6, 1] },
  },
  legs: TAP_STANCE,
});
const TAP_DOWN = tap([high.hands.at[0], high.hands.at[1], high.hands.at[2]], 0);
const TAP_UP = tap([43, 47, -9], -3);

/** Ankle of the right leg; the left one stays on its toes */
const climber = (right: V3, left: V3 = [-78, 17, -6]): Pose => {
  const tucked = (at: V3) => at[0] > -40;
  return {
    ...high.top,
    // Hips a little above the line: the thigh has to pass over the floor
    pelvis: [high.top.pelvis[0] - 2, high.top.pelvis[1] + 4.5, 0],
    lean: high.top.lean + 6,
    legs: { R: { at: right, pole: [0, 1, 0] }, L: { at: left, pole: [0, 1, 0] } },
    foot: { R: tucked(right) ? -112 : -78, L: tucked(left) ? -112 : -78 },
  };
};
const CLIMBER = climber([-78, 17, 6]);
const KNEE_R = climber([-1, 16, 8]);
const KNEE_L = climber([-78, 17, 6], [-1, 16, -8]);

const BEAR: Pose = { ...ALL_FOURS, legs: { at: [-38, 15.5, 9], pole: [1, 1, 0] }, foot: -66 };
const BEAR_UP: Pose = { ...BEAR, pelvis: [0, 54.5, 0], lean: 87 };

/* ---------- On the back ---------- */

const TO_CEILING: Angles = { swing: 90, spread: 2, bend: 3 };
const TABLETOP: Angles = { swing: 90, bend: 90 };
const BUG = onBack(0, TO_CEILING, TABLETOP, 10);
const BUG_OUT: Pose = {
  ...BUG,
  arms: { L: TO_CEILING, R: { swing: 166, spread: 4, bend: 4 } },
  legs: { L: { swing: 11, bend: 6 }, R: TABLETOP },
};

const HOLLOW = onBack(28, { swing: 168, spread: 4, bend: 4 }, { swing: 27, bend: 2 }, 44);
const HOLLOW_FLAT = onBack(0, { swing: 168, spread: 4, bend: 4 }, { swing: 3, bend: 2 }, 44);
const HOLLOW_CHEST = onBack(28, { swing: 168, spread: 4, bend: 4 }, { swing: 8, bend: 2 }, 44);

const BESIDE: Angles = { swing: 3, spread: 15, bend: 4 };
const LEGS_UP = onBack(0, BESIDE, { swing: 88, bend: 4 }, 26);
const LEGS_LOW = onBack(0, BESIDE, { swing: 13, bend: 4 }, 26);

const BEHIND_HEAD: Reach = { on: 'chest', at: [-3, 14, 10], pole: [0.1, 0, 1] };
const crunch = (twist: number, right: Angles, left: Angles): Pose => ({ ...onBack(32, BEHIND_HEAD, { L: left, R: right }, 24), twist });
const CYCLE_MID = crunch(0, { swing: 82, bend: 78 }, { swing: 82, bend: 78 });
const CYCLE_R = crunch(-36, { swing: 20, bend: 6 }, { swing: 120, bend: 112 });
const CYCLE_L = crunch(36, { swing: 120, bend: 112 }, { swing: 20, bend: 6 });

const CURLED = onBack(0, BESIDE, { swing: 88, bend: 96 }, 20);
const ROLLED: Pose = { ...CURLED, pelvis: [-4, 23, 0], lean: -108, curve: 36, legs: { swing: 122, bend: 112 } };

const V_LOW = onBack(0, { swing: 174, spread: 4, bend: 4 }, { swing: 3, bend: 3 }, 50);
const V_HIGH: Pose = { ...V_LOW, lean: -50, curve: 26, neck: 8, arms: { swing: 99, spread: -2, bend: 4 }, legs: { swing: 78, bend: 4 } };

const kicks = (right: number, left: number): Pose => onBack(18, { swing: 7, spread: 10, bend: 5 }, { R: { swing: right, bend: 3 }, L: { swing: left, bend: 3 } }, 52);
const KICK_REST = onBack(0, { swing: 3, spread: 10, bend: 5 }, { swing: 4, bend: 3 }, 52);

/* ---------- Seated ---------- */

const FLOOR_HANDS: Reach = { at: [5, 3.5, 20], flat: true, fingers: [1, 0, 0], pole: [-1, 0, 0.25] };
const SIT_BENT: Pose = { pelvis: [0, 11, 0], lean: -7, arms: FLOOR_HANDS, legs: { swing: 126, bend: 94 }, foot: 36 };
const SIT_PUSH: Pose = { ...SIT_BENT, pelvis: [0, 14, 0], lean: -2, shrug: -4, legs: { swing: 126, bend: 96 }, foot: 24 };
const TUCKED: Pose = { ...SIT_BENT, pelvis: [0, 19.5, 0], lean: 5, shrug: -7, curve: 12, legs: { swing: 160, bend: 150 }, foot: 6 };
const ONE_LEG_BENT: Pose = { ...SIT_BENT, legs: { L: { swing: 126, bend: 94 }, R: { swing: 92, bend: 4 } }, foot: { L: 36, R: 30 } };
const ONE_LEG: Pose = { ...TUCKED, legs: { L: { swing: 160, bend: 150 }, R: { swing: 101, bend: 3 } }, foot: { L: 6, R: 46 } };

const twistArms = (shift: number, drop = 0): Pose['arms'] => ({
  R: { on: 'chest', at: [33, -19 - drop, 2 + shift], pole: [-0.2, -1, 0.5] },
  L: { on: 'chest', at: [33, -19 - drop, 2 - shift], pole: [-0.2, -1, 0.5] },
});
const russian = (twist: number): Pose => ({
  pelvis: [0, 11, 0], lean: -34, neck: 8, twist,
  arms: twistArms(twist * 0.28, Math.abs(twist) * 0.16),
  legs: { at: [57, 9, 7], pole: [1, 1, 0] }, foot: 14,
});

/* ---------- Hanging and support ---------- */

const BAR = 205;
const HANG = hang(BAR, 25);
const BAR_MOVE = { gear: pullupBar(0, BAR) } as const;
const KNEES_UP: Pose = { ...HANG, pelvis: [7.5, 101.5, 0], lean: -13, curve: 26, legs: { swing: 122, bend: 112, spread: 1 } };
const LEGS_OUT: Pose = { ...HANG, pelvis: [8.5, 101.5, 0], lean: -14, curve: 16, legs: { swing: 104, bend: 3, spread: 1 } };
const TO_BAR: Pose = { ...HANG, pelvis: [29, 120, 0], lean: -54, curve: 34, neck: 12, legs: { swing: 142, bend: 5, spread: 1 } };
const swinging = (low: Pose): Pose => ({ ...low, pelvis: [low.pelvis[0] + 30, low.pelvis[1] + 9, 0], lean: low.lean - 24 });

const PALMS: Reach = { at: [0, 103.5, 27], pole: [-1, 0, 0.3], flat: true, fingers: [1, 0, 0] };
const SUPPORT: Pose = { pelvis: [-4, 111.7, 0], lean: 3, arms: PALMS, legs: { swing: 4, bend: 7 }, foot: 36 };
const L_SIT: Pose = { ...SUPPORT, pelvis: [-8, 112, 0], lean: 9, shrug: -2, legs: { swing: 100, bend: 3 }, foot: 46 };
const SUPPORT_TUCK: Pose = { ...SUPPORT, pelvis: [-4, 112, 0], lean: 4, curve: 24, legs: { swing: 124, bend: 112 } };

/* ---------- Standing, carries, cables ---------- */

const pallof = (x: number, drift = 0, twist = 0): Pose => ({
  ...STAND,
  pelvis: [-1.5, 88.6, 0],
  twist,
  legs: { at: [0, 7, 15] },
  arms: { R: { at: [x, 123, 3 + drift], pole: [-0.3, -0.8, 0.8] }, L: { at: [x, 123, -3 + drift], pole: [-0.3, -0.8, 0.8] } },
});
const POST: Gear = { kind: 'rod', from: [0, 1, -98], to: [0, 206, -98], r: 3 };

/** Arms hang straight down whatever the trunk does: their swing equals the lean */
const CARRY: Pose = { ...STAND, arms: { swing: 3, spread: 8, bend: 5 } };
const PICK_UP: Pose = { ...STAND, pelvis: [-29, 45, 0], lean: 54, neck: -14, arms: { swing: 55, spread: 8, bend: 5 }, legs: { at: [0, 7, 11], pole: kneesAhead(54) } };
const CARRY_STEPS = walk(CARRY, 4);
const one = (pose: Pose, swing: number): Pose => ({ ...pose, arms: { L: { swing: swing + 4, spread: 18, bend: 16 }, R: { swing, spread: 8, bend: 5 } } });
const SUITCASE = one(CARRY, 3);
const SUITCASE_UP = one({ ...PICK_UP, pelvis: [-27, 53, 0], lean: 50 }, 51);
const SUITCASE_STEPS = walk(SUITCASE, 4);

const chop = (x: number, y: number, z: number, twist: number, body: Partial<Pose> = {}): Pose => ({
  ...STAND,
  pelvis: [-2, 88, 0],
  twist,
  legs: { at: [0, 7, 17] },
  ...body,
  arms: { R: { at: [x, y, z + 3], pole: [-0.2, -0.8, 0.8] }, L: { at: [x, y, z - 3], pole: [-0.2, -0.8, 0.8] } },
});
const CHOP_LOW: Partial<Pose> = { pelvis: [-9, 79, 4], lean: 22 };

const ROPE: Reach = { on: 'chest', at: [7, 12, 9], pole: [0.8, -0.7, 0.5] };
const PRAY: Pose = { ...KNEEL, pelvis: [-6, 48.5, 0], lean: 18, curve: 4, arms: ROPE };
const PRAY_LOW: Pose = { ...PRAY, pelvis: [-9, 47.5, 0], lean: 58, curve: 78, neck: 14 };

export const CORE_MOVES: Record<string, MoveSpec> = {
  forearm_plank: {
    ...isometric(PLANK_REST, PLANK),
    align: ['ankleR', 'hipR', 'shoulderR'],
    fault: sag({ mistake: 0 }, 9),
  },
  side_plank: {
    ...isometric(SIDE_REST, SIDE),
    alternate: true,
    align: ['ankleR', 'hipR'],
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...SIDE_REST, pelvis: [0.4, 22, 0], tilt: 52, legs: { R: { swing: 0, spread: -33 }, L: { swing: 0, spread: 29 } } }),
  },
  bear_plank: {
    ...isometric(BEAR, BEAR_UP),
    thirdView: 'quarter',
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...BEAR_UP, pelvis: [2, 74, 0], lean: 112 }),
  },
  plank_shoulder_tap: {
    ...outBack(TAP_DOWN, TAP_UP),
    alternate: true,
    thirdView: 'quarter',
    bestView: 'third',
    fault: fault({ mistake: 0, view: 'front', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] + 2, -13 * effort], twist: 30 * effort })),
  },
  slow_mountain_climber: {
    ...outBack(CLIMBER, KNEE_R),
    seconds: [0.7, 1.6, 0.6, 1.5],
    alternate: true,
    fault: pike({ mistake: 1 }, 17),
  },
  fast_mountain_climber: {
    ...flow([CLIMBER, KNEE_R, KNEE_L, CLIMBER], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 3: [KNEE_R, KNEE_L] },
    seconds: [0.3, 0.38, 0.42, 1.25],
    fault: pike({ mistake: 2 }, 17),
  },
  bird_dog: {
    ...outBack(ALL_FOURS, {
      ...ALL_FOURS,
      arms: { L: { at: [44.5, 3.5, -17], flat: true, fingers: [1, 0, 0] }, R: { at: [97, 60, 18], flat: true, fingers: [1, 0.05, 0] } },
      legs: { L: { swing: -9, bend: 2 }, R: KNEELING_LEG },
      foot: { L: 16, R: 74 },
    }),
    alternate: true,
    align: ['hipR', 'shoulderR'],
    fault: fault({ mistake: 0, view: 'side', joint: 'ankleL' }, (pose, effort) => ({
      ...pose,
      curve: -30 * effort,
      legs: { L: { swing: 81 - 118 * effort, bend: 90 - 86 * effort }, R: KNEELING_LEG },
    })),
  },

  dead_bug: {
    ...outBack(BUG, BUG_OUT),
    alternate: true,
    fault: backOff({ mistake: 0 }),
  },
  hollow_body_hold: {
    ...flow([HOLLOW_FLAT, HOLLOW_CHEST, HOLLOW, HOLLOW_FLAT], ['hold', 'enter', 'enter', 'release']),
    seconds: [0.9, 1.2, 1.3, 4.4],
    fault: toward({ mistake: 0, view: 'side', joint: 'waist' }, { ...HOLLOW, lean: -88, curve: -36 }),
  },
  leg_raises: {
    ...downUp(LEGS_UP, LEGS_LOW),
    seconds: [0.8, 3, 1, 2],
    load: 'ankleR',
    trace: 'ankleR',
    fault: backOff({ mistake: 1 }),
  },
  flutter_kicks: {
    ...flow([KICK_REST, kicks(20, 20), kicks(28, 10), KICK_REST], ['hold', 'enter', 'hold', 'release']),
    via: { 2: [kicks(28, 10), kicks(10, 28), kicks(28, 10), kicks(10, 28), kicks(28, 10), kicks(10, 28)], 3: [kicks(20, 20)] },
    seconds: [0.8, 1, 3.4, 2],
    fault: backOff({ mistake: 0 }),
  },
  bicycle_crunch: {
    ...flow([CYCLE_MID, CYCLE_R, CYCLE_L, CYCLE_MID], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 2: [CYCLE_MID] },
    seconds: [0.5, 1, 1.5, 0.9],
    thirdView: 'quarter',
    bestView: 'third',
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose) => ({ ...pose, lean: -90, curve: 0, neck: 52 })),
  },
  reverse_crunch: {
    ...upDown(CURLED, ROLLED),
    load: 'pelvis',
    trace: 'kneeR',
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...CURLED, legs: { swing: 126, bend: 70 } }),
  },
  v_up: {
    ...upDown(V_LOW, V_HIGH),
    load: 'ankleR',
    trace: 'ankleR',
    fault: fault({ mistake: 0, view: 'side', joint: 'kneeR' }, (pose, effort) => ({ ...pose, legs: { swing: 3 + 92 * effort, bend: 3 + 72 * effort } })),
  },
  russian_twist: {
    ...flow([russian(0), russian(44), russian(-44), russian(0)], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 2: [russian(0)] },
    seconds: [0.6, 0.9, 1.5, 0.9],
    thirdView: 'quarter',
    bestView: 'third',
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose) => ({ ...pose, curve: 48, neck: 20 })),
  },
  tucked_l_sit: {
    ...flow([SIT_BENT, SIT_PUSH, TUCKED, SIT_BENT], ['hold', 'enter', 'enter', 'release']),
    seconds: [0.9, 1.1, 1.2, 4],
    fault: fault({ mistake: 0, view: 'front', joint: 'shoulderR' }, (pose) => ({ ...pose, shrug: 9, pelvis: [pose.pelvis[0], Math.max(8, pose.pelvis[1] - 9), 0] })),
  },
  one_leg_l_sit: {
    ...isometric(ONE_LEG_BENT, ONE_LEG),
    alternate: true,
    fault: fault({ mistake: 0, view: 'side', joint: 'kneeR' }, (pose, effort) => ({
      ...pose,
      legs: { L: { swing: 160, bend: 150 }, R: { swing: 92 + 22 * effort, bend: 4 + 54 * effort } },
    })),
  },

  hanging_knee_raise: {
    ...upDown(HANG, KNEES_UP),
    ...BAR_MOVE,
    load: 'kneeR',
    trace: 'kneeR',
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, swinging(KNEES_UP)),
  },
  hanging_leg_raise: {
    ...upDown(HANG, LEGS_OUT),
    ...BAR_MOVE,
    load: 'ankleR',
    trace: 'ankleR',
    fault: legsOff({ mistake: 0 }, { bend: 74 }),
  },
  toes_to_bar: {
    ...upDown(HANG, TO_BAR),
    via: { 1: [LEGS_OUT], 3: [LEGS_OUT] },
    ...BAR_MOVE,
    load: 'ankleR',
    trace: 'ankleR',
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, swinging({ ...LEGS_OUT, legs: { swing: 84, bend: 42, spread: 1 } })),
  },
  parallel_bar_lsit: {
    ...isometric(SUPPORT, L_SIT),
    gear: dipBars(100, 27),
    align: ['hipR', 'ankleR'],
    fault: legsOff({ mistake: 2 }, { bend: 66 }),
  },
  parallel_bar_knee_raise: {
    ...upDown(SUPPORT, SUPPORT_TUCK),
    gear: dipBars(100, 27),
    load: 'kneeR',
    trace: 'kneeR',
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...SUPPORT, pelvis: [-8, 111, 0], lean: 10, legs: { swing: -34, bend: 30 } }),
  },

  band_pallof_press: {
    ...outBack(pallof(21), pallof(57)),
    bestView: 'third',
    gear: [POST, { kind: 'band', through: [[0, 124, -96], 'hands'] }],
    fault: toward({ mistake: 0, view: 'front', joint: 'shoulderR' }, pallof(50, -24, -32)),
  },
  band_woodchop: {
    ...outBack(chop(24, 168, -30, -38), chop(28, 76, 32, 38, CHOP_LOW)),
    bestView: 'third',
    gear: [POST, { kind: 'band', through: [[0, 202, -96], 'hands'] }],
    fault: toward({ mistake: 0, view: 'front', joint: 'waist' }, chop(30, 84, 22, -4, { pelvis: [-2, 88, 0], lean: 30, curve: 40 })),
  },
  cable_crunch: {
    ...outBack(PRAY, PRAY_LOW),
    gear: [
      { kind: 'rod', from: [74, 1, 0], to: [74, 190, 0], r: 3.4 },
      { kind: 'cable', through: [[74, 184, 0], 'hands'] },
    ],
    fromBehind: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...PRAY, pelvis: [-27, 40, 0], lean: 70, curve: -6 }),
  },
  db_farmers_walk: {
    ...flow([PICK_UP, CARRY, { ...CARRY }, PICK_UP], ['hold', 'enter', 'hold', 'release']),
    via: { 2: CARRY_STEPS },
    seconds: [0.8, 1.4, 3.6, 2.2],
    bestView: 'third',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: fault({ mistake: 0, view: 'front', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, tilt: 13 * effort })),
  },
  kb_suitcase_carry: {
    ...flow([SUITCASE_UP, SUITCASE, { ...SUITCASE }, SUITCASE_UP], ['hold', 'enter', 'hold', 'release']),
    via: { 2: SUITCASE_STEPS },
    seconds: [0.8, 1.4, 3.6, 2.2],
    bestView: 'front',
    gear: [{ kind: 'kettlebell', hold: 'hang', side: 'R' }],
    fault: fault({ mistake: 0, view: 'front', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, tilt: 15 * effort })),
  },
};
