import {
  ARMS_DOWN,
  KNEEL,
  SIT,
  STAND,
  arched,
  armsOff,
  backLine,
  bench,
  bodySwing,
  fault,
  flow,
  headOff,
  hinge,
  isometric,
  kneesAhead,
  outBack,
  prone,
  pullupBar,
  rounded,
  shrugged,
  upDown,
} from '../kit';
import type { Angles, Fault, Gear, MoveSpec, Pose, Reach, V3 } from '../types';

/* ---------- Hanging from a bar ---------- */

const BAR_Y = 205;
const PULL = { angle: 'elbow', trace: 'neck', fromBehind: true, load: 'shoulderR' } as const;

interface Hang {
  width: number;
  /** Hip height hanging and at the top */
  low: number;
  high: number;
  back?: number;
  lean?: number;
  poleLow: V3;
  poleHigh: V3;
}

/** Hands locked on the bar; the body travels up and slightly back so the face clears it. */
function hanging({ width, low, high, back = -4.6, lean = -13, poleLow, poleHigh }: Hang): [Pose, Pose] {
  const at: V3 = [0, BAR_Y, width];
  return [
    { pelvis: [-3, low, 0], lean: 0, neck: -4, arms: { at, pole: poleLow }, legs: { swing: 5, bend: 9, spread: 1 }, foot: 38 },
    {
      pelvis: [back, high, 0], lean, curve: -10, neck: -2, shrug: -1.5,
      arms: { at, pole: poleHigh }, legs: { swing: 9, bend: 14, spread: 1 }, foot: 38,
    },
  ];
}

const PRONATED = hanging({ width: 27, low: 100.2, high: 152.4, poleLow: [0.2, -1, 0.6], poleHigh: [0.35, -1, 0.5] });
const SUPINATED = hanging({ width: 14, low: 99.4, high: 153.5, lean: -16, back: -3, poleLow: [0.6, -1, 0.15], poleHigh: [0.9, -1, 0.1] });
const NEUTRAL = hanging({ width: 19, low: 99.4, high: 152.8, lean: -11, back: -6.5, poleLow: [0.5, -1, 0.25], poleHigh: [0.5, -1, 0.2] });
const WIDE = hanging({ width: 46, low: 107, high: 147.5, lean: -12, poleLow: [0, -1, 1], poleHigh: [0.15, -1, 0.9] });
const ASSISTED = hanging({ width: 24, low: 100, high: 151.5, poleLow: [0.3, -1, 0.5], poleHigh: [0.45, -1, 0.4] });

const swingingLegs = (mistake: 0 | 1 | 2): Fault =>
  fault({ mistake, view: 'side', joint: 'kneeR' }, (pose) => ({
    ...pose,
    pelvis: [pose.pelvis[0] + 9, pose.pelvis[1] + 5, pose.pelvis[2]],
    lean: pose.lean - 13,
    legs: { swing: 62, bend: 70, spread: 1 },
  }));

/* Commando: the bar runs lengthwise, one hand in front of the other, head passing on one side */
const COMMANDO_ARMS = { L: { at: [9, BAR_Y, 0], pole: [0.5, -1, 0.7] }, R: { at: [-5, BAR_Y, 0], pole: [0.3, -1, 0.8] } } as const;
const COMMANDO_LOW: Pose = { pelvis: [-2, 102.5, 0], lean: 0, arms: COMMANDO_ARMS, legs: { swing: 8, bend: 14 }, foot: 36 };
const COMMANDO_HIGH: Pose = { ...COMMANDO_LOW, pelvis: [-6, 151, 11], lean: -4, tilt: 3, legs: { swing: 14, bend: 24 } };

/* Archer: the body slides under one hand while the other arm stays long */
const ARCHER_ARMS: Reach = { at: [0, BAR_Y, 51], pole: [0, -1, 0.9] };
const ARCHER_LOW: Pose = { pelvis: [-3, 111, 0], lean: 0, neck: -4, arms: ARCHER_ARMS, legs: { swing: 5, bend: 9 }, foot: 38 };
const ARCHER_HIGH: Pose = { ...ARCHER_LOW, pelvis: [-5, 147, 21], lean: -11, curve: -8, shrug: -1.5 };

const NEGATIVE_MID: Pose = { ...PRONATED[0], pelvis: [-4.5, 128, 0], lean: -7, curve: -5 };
const SCAP_LOW: Pose = { ...PRONATED[0], pelvis: [-3, 95.5, 0], shrug: 6, neck: 8, legs: { swing: 12, bend: 26 } };
const SCAP_HIGH: Pose = { ...PRONATED[0], pelvis: [-4, 103.5, 0], shrug: -3, lean: -4, curve: -8, neck: -8, legs: { swing: 12, bend: 26 } };

/* Muscle-up: pull to the lower chest, roll over the bar, press to support */
const LOW_BAR = 186;
const mu = (pole: V3): Reach => ({ at: [0, LOW_BAR, 24], pole });
const MU_HANG: Pose = { pelvis: [-3, 81, 0], lean: 0, neck: -4, arms: mu([0.3, -1, 0.5]), legs: { swing: 14, bend: 76 }, foot: 36 };
const MU_PULL: Pose = { ...MU_HANG, pelvis: [-6, 157, 0], lean: -27, arms: mu([0.3, -1, 0.5]), legs: { swing: 30, bend: 44 } };
const MU_OVER: Pose = { ...MU_HANG, pelvis: [-21, 166, 0], lean: 38, arms: mu([-1, 0.1, 0.4]), legs: { swing: 42, bend: 40 } };
const MU_SUPPORT: Pose = { ...MU_HANG, pelvis: [-7, 201.5, 0], lean: 7, arms: mu([-1, 0, 0.3]), legs: { swing: 14, bend: 16 } };

/* ---------- Horizontal rows ---------- */

const row = (feet: readonly [number, number], elevation: number, hands: V3, foot: number, pole: V3): Pose => ({
  ...backLine(feet, elevation),
  neck: 4,
  arms: { at: hands, pole },
  legs: { at: [feet[0], feet[1], 8] },
  foot,
});
const ROW_POLE: V3 = [-1, -0.35, 0.35];
const sagging = (mistake: 0 | 1 | 2, depth = 13): Fault =>
  fault({ mistake, view: 'side', joint: 'pelvis' }, (pose) => ({
    ...pose,
    pelvis: [pose.pelvis[0], pose.pelvis[1] - depth, 0],
    lean: pose.lean + depth * 1.1,
    curve: depth * 0.5,
  }));

const AUSSIE: V3 = [-27, 95, 25];
const RING: V3 = [5, 92, 21];
const TABLE_EDGE: V3 = [-22, 72, 25];
const JAMB: V3 = [26, 113, 8];

/* ---------- Face down on the floor ---------- */

/** Arms parallel to the floor: 0 overhead, 90 to the side, 180 along the body */
const sweep = (spread: number, lift: number, bend = 5): Angles => ({ swing: 180 - lift, spread, turn: -90, bend });
const SLIDE: Reach = { at: [58, 3.5, 29], pole: [-0.15, -1, 0.75], flat: true, fingers: [1, 0, 0] };
const SLIDE_LOW: Pose = { ...prone(SLIDE, 8), pelvis: [-38, 11, 0] };
const SLIDE_HIGH: Pose = { ...prone(SLIDE, 16), pelvis: [2, 11, 0] };

/* ---------- Bent over ---------- */

const over = (pelvis: readonly [number, number], lean: number, pull: Angles, stance = 10): [Pose, Pose] => [
  hinge(pelvis, lean, { swing: lean, spread: 4, bend: 6 }, stance),
  hinge(pelvis, lean, pull, stance),
];
const DB_ROW = over([-20, 82], 50, { swing: -12, spread: 12, bend: 74 });
const BB_ROW = over([-23, 80], 63, { swing: 2, spread: 20, bend: 92 }, 12);

/* One knee and one hand on the bench */
const ONE_ARM: Pose = {
  pelvis: [-16, 90.2, 0],
  lean: 78,
  neck: -16,
  arms: { L: { at: [31, 48, -16], flat: true, pole: [-0.2, -1, 0.3] }, R: { swing: 76, spread: 2, bend: 6 } },
  legs: { L: { at: [-57, 50, -9] }, R: { at: [-22, 7, 19] } },
  foot: { L: 168, R: 0 },
};
const ONE_ARM_HIGH: Pose = {
  ...ONE_ARM,
  arms: { L: { at: [31, 48, -16], flat: true, pole: [-0.2, -1, 0.3] }, R: { swing: -12, spread: 6, bend: 84 } },
};

/* Gorilla row: both bells on the floor, one hand pulls while the other pushes down */
const gorilla = (right: V3): Pose => ({
  pelvis: [-27, 68, 0],
  lean: 80,
  neck: -18,
  arms: { L: { at: [17, 21.5, -15], pole: [-1, -0.3, 0.3] }, R: { at: right, pole: [-1, -0.4, 0.2] } },
  legs: { at: [0, 7, 25], pole: kneesAhead(80, 0.35) },
});

/* Chest on an inclined bench */
const SUPPORTED = (arms: Angles): Pose => ({ pelvis: [-10, 76, 0], lean: 52, neck: -10, arms, legs: { at: [-52, 15, 13] }, foot: -42 });
const SUPPORT_BENCH: Gear[] = [
  { kind: 'pad', from: [-4, 64, 0], to: [40, 98.5, 0], half: 12 },
  { kind: 'rod', from: [16, 77, 0], to: [20, 2, 0], r: 2.2 },
  { kind: 'rod', from: [-2, 62, 0], to: [-8, 2, 0], r: 2.2 },
];

/* ---------- Curls ---------- */

const curl = (swing: number, spread: number, bend: number): Pose => ({ ...STAND, arms: { swing, spread, bend } });
const CURL = { angle: 'elbow', trace: 'gripR', load: 'gripR' } as const;
const INCLINED = (arms: Angles): Pose => ({ pelvis: [0, 55, 0], lean: -36, neck: 10, arms, legs: { at: [45, 7, 17] } });
const CONCENTRATION = (bend: number): Pose => ({
  pelvis: [0, 54, 0],
  lean: 42,
  neck: 12,
  arms: { L: { at: [39, 55, -25], pole: [-0.4, -0.6, 1], flat: true, fingers: [0.6, -0.5, -0.4] }, R: { swing: 38, spread: -2, bend } },
  legs: { at: [37, 7, 27], pole: [1, 0, 0.5] },
});
const WRISTS = (fingers: V3): Pose => ({
  pelvis: [0, 54, 0],
  lean: 34,
  neck: 14,
  arms: { at: [50, 57, 13], pole: [-0.6, -1, 0.4], flat: true, fingers },
  legs: { at: [41, 7, 13] },
});

/* ---------- Bands, cables and other standing or seated pulls ---------- */

const FORWARD: Angles = { swing: 90, spread: 2, bend: 6 };
const FACE: Angles = { swing: 94, spread: 78, bend: 108 };
const seated = (at: V3, lean: number): Pose => ({ ...SIT, lean, arms: { at, pole: ROW_POLE } });
const cableSeat = (at: V3, lean: number): Pose => ({
  pelvis: [0, 52, 0], lean, arms: { at, pole: ROW_POLE }, legs: { at: [68, 46, 11] }, foot: 52,
});
const pulldown = (at: V3, lean: number): Pose => ({
  pelvis: [0, 58, 0], lean, neck: -6, arms: { at, pole: [0.1, -1, 0.7] }, legs: { at: [38, 7, 15] },
});
const kneelingPull = (at: V3, lean: number): Pose => ({ ...KNEEL, lean, neck: -6, arms: { at, pole: [0.1, -1, 0.8] } });
const STRAIGHT_ARMS = (swing: number): Pose => ({ ...STAND, pelvis: [-9, 89, 0], lean: 20, neck: -6, arms: { swing, spread: 5, bend: 10 } });

/* Reverse plank */
const TABLE_HANDS: Reach = { at: [-42, 3.5, 21], pole: [-1, 0, 0.2], flat: true, fingers: [1, 0, 0] };
const REVERSE: Pose = { ...backLine([80, 9], 21.8), neck: -6, arms: TABLE_HANDS, legs: { at: [80, 9, 7] }, foot: 46 };
const REVERSE_REST: Pose = { ...REVERSE, pelvis: [-3.6, 11.5, 0], lean: -27, pivot: [80, 9, 0], foot: 70 };

export const PULL_MOVES: Record<string, MoveSpec> = {
  pullup_pronated: { ...upDown(...PRONATED), ...PULL, gear: pullupBar(0, BAR_Y), fault: swingingLegs(0) },
  chinup_supinated: { ...upDown(...SUPINATED), ...PULL, gear: pullupBar(0, BAR_Y), fault: swingingLegs(1) },
  neutral_grip_pullup: {
    ...upDown(...NEUTRAL),
    ...PULL,
    gear: [
      ...[-19, 19].map((z): Gear => ({ kind: 'rod', from: [-11, BAR_Y, z], to: [11, BAR_Y, z], held: true })),
      { kind: 'rod', from: [-11, BAR_Y, -46], to: [-11, BAR_Y, 46], held: true },
      { kind: 'rod', from: [11, BAR_Y, -46], to: [11, BAR_Y, 46], held: true },
    ],
    fault: swingingLegs(0),
  },
  wide_grip_pullup: { ...upDown(...WIDE), ...PULL, gear: pullupBar(0, BAR_Y, 62), fault: headOff({ mistake: 0 }, -40) },
  commando_pullup: {
    ...upDown(COMMANDO_LOW, COMMANDO_HIGH),
    ...PULL,
    alternate: true,
    gear: [{ kind: 'rod', from: [-58, BAR_Y, 0], to: [58, BAR_Y, 0], held: true }],
    fault: fault({ mistake: 1, view: 'front', joint: 'pelvis' }, (pose) => ({ ...pose, turn: 30, twist: -30, legs: { swing: 30, bend: 50 } })),
  },
  archer_pullup: {
    ...upDown(ARCHER_LOW, ARCHER_HIGH),
    ...PULL,
    bestView: 'front',
    alternate: true,
    gear: pullupBar(0, BAR_Y, 66),
    fault: fault({ mistake: 0, view: 'front', joint: 'elbowL' }, (pose) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1], 0] })),
  },
  negative_pullup: {
    ...flow([PRONATED[1], NEGATIVE_MID, PRONATED[0], PRONATED[1]], ['hold', 'exhale', 'exhale', 'release']),
    seconds: [0.9, 2.5, 2.5, 2],
    angle: 'elbow',
    trace: 'neck',
    fromBehind: true,
    gear: [...pullupBar(0, BAR_Y), { kind: 'box', min: [-14, 0, -24], max: [26, 20, 24] }],
    fault: shrugged({ mistake: 1 }, 9),
  },
  scapular_pullup: {
    ...upDown(SCAP_LOW, SCAP_HIGH),
    angle: 'elbow',
    fromBehind: true,
    bestView: 'front',
    gear: pullupBar(0, BAR_Y),
    fault: fault({ mistake: 0, view: 'front', joint: 'elbowR' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] + 24 * effort, 0] })),
  },
  band_assisted_pullup: {
    ...upDown(...ASSISTED),
    ...PULL,
    gear: [...pullupBar(0, BAR_Y), { kind: 'band', through: [[0, BAR_Y - 2, 2], 'kneeR'] }, { kind: 'band', through: [[0, BAR_Y - 2, -2], 'kneeL'] }],
    fault: shrugged({ mistake: 0 }, 9),
  },
  muscle_up_bar: {
    ...flow([MU_HANG, MU_PULL, MU_OVER, MU_SUPPORT], ['inhale', 'lift', 'lift', 'lift']),
    via: { 0: [MU_OVER, MU_PULL] },
    seconds: [3, 0.8, 0.7, 1],
    trace: 'neck',
    fromBehind: true,
    load: 'shoulderR',
    gear: pullupBar(0, LOW_BAR, 48),
    fault: fault({ mistake: 0, view: 'front', joint: 'elbowL' }, (pose, effort) => ({ ...pose, tilt: 20 * effort })),
  },

  australian_pullup: {
    ...upDown(row([80, 9], 13, AUSSIE, 62, ROW_POLE), row([80, 9], 31, AUSSIE, 62, ROW_POLE)),
    angle: 'elbow',
    align: ['ankleR', 'hipR', 'shoulderR'],
    load: 'shoulderR',
    thirdView: 'quarter',
    gear: [
      { kind: 'rod', from: [AUSSIE[0], AUSSIE[1], -56], to: [AUSSIE[0], AUSSIE[1], 56], held: true },
      { kind: 'rod', from: [AUSSIE[0], AUSSIE[1], -54], to: [AUSSIE[0], 1, -54] },
      { kind: 'rod', from: [AUSSIE[0], AUSSIE[1], 54], to: [AUSSIE[0], 1, 54] },
    ],
    fault: sagging(0),
  },
  ring_row: {
    ...upDown(row([75, 8], 22, RING, 44, ROW_POLE), row([75, 8], 49, RING, 30, ROW_POLE)),
    angle: 'elbow',
    align: ['ankleR', 'hipR', 'shoulderR'],
    load: 'shoulderR',
    thirdView: 'quarter',
    gear: [{ kind: 'rings', top: 210 }],
    fault: sagging(0),
  },
  table_inverted_row: {
    ...upDown(row([82, 9], 4.2, TABLE_EDGE, 70, ROW_POLE), row([82, 9], 21.5, TABLE_EDGE, 66, ROW_POLE)),
    angle: 'elbow',
    align: ['ankleR', 'hipR', 'shoulderR'],
    load: 'shoulderR',
    thirdView: 'quarter',
    gear: [
      { kind: 'box', min: [-22, 69, -48], max: [88, 73, 48] },
      ...[-18, 84].flatMap((x) => [-44, 44].map((z): Gear => ({ kind: 'rod', from: [x, 68, z], to: [x, 1, z], r: 2 }))),
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] + 10 * effort, 0], lean: pose.lean - 8 * effort, curve: -24 * effort })),
  },
  doorframe_row: {
    ...upDown(row([27, 7], 62.5, JAMB, 0, ROW_POLE), row([27, 7], 83, JAMB, 0, ROW_POLE)),
    angle: 'elbow',
    load: 'shoulderR',
    fromBehind: true,
    align: ['ankleR', 'hipR', 'shoulderR'],
    gear: [{ kind: 'box', min: [27, 0, -5], max: [36, 204, 5] }],
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose) => ({ ...pose, pelvis: [pose.pelvis[0] - 17, pose.pelvis[1] - 4, 0], lean: pose.lean + 27 })),
  },

  superman_hold: {
    ...isometric(prone({ swing: 178, spread: 8, bend: 6 }), prone({ swing: 178, spread: 8, bend: 4 }, 24, 15)),
    thirdView: 'quarter',
    fault: headOff({ mistake: 0 }, -46),
  },
  prone_cobra: {
    ...isometric(prone(sweep(160, 0)), prone(sweep(152, 34), 25)),
    fault: headOff({ mistake: 0 }, -46),
  },
  wyt_floor: {
    ...flow([prone(sweep(128, 16, 100), 16), prone(sweep(30, 12), 16), prone(sweep(90, 16), 16), prone(sweep(128, 16, 100), 16)], ['hold', 'inhale', 'exhale', 'inhale']),
    seconds: [1.4, 2, 2, 2],
    bestView: 'third',
    thirdView: 'top',
    fault: shrugged({ mistake: 0, view: 'third' }, 9),
  },
  reverse_snow_angels: {
    ...outBack(prone(sweep(12, 14), 18), prone(sweep(160, 24), 18)),
    bestView: 'third',
    thirdView: 'top',
    trace: 'gripR',
    fault: headOff({ mistake: 1 }, -42),
  },
  superman_pulldown: {
    ...outBack(prone(sweep(12, 16), 20), prone(sweep(146, 22, 128), 22)),
    bestView: 'third',
    thirdView: 'top',
    trace: 'gripR',
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose) => ({ ...pose, lean: 90, curve: 0, neck: 0 })),
  },
  floor_pull_slides: {
    ...outBack(SLIDE_LOW, SLIDE_HIGH),
    bestView: 'third',
    thirdView: 'top',
    angle: 'elbow',
    fault: fault({ mistake: 2, view: 'third', joint: 'elbowR' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0] - 30 * effort, pose.pelvis[1], 0] })),
  },
  reverse_plank: {
    ...isometric(REVERSE_REST, REVERSE),
    align: ['ankleR', 'hipR', 'shoulderR'],
    thirdView: 'quarter',
    fault: sagging(0, 15),
  },

  db_one_arm_row: {
    ...upDown(ONE_ARM, ONE_ARM_HIGH),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...bench(-68, 46), { kind: 'dumbbells', hold: 'along', side: 'R' }],
    fault: fault({ mistake: 1, view: 'front', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, twist: 42 * effort })),
  },
  db_bent_over_row: {
    ...upDown(...DB_ROW),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    align: ['hipR', 'shoulderR'],
    fromBehind: true,
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: rounded({ mistake: 0 }),
  },
  bb_bent_over_row: {
    ...upDown(...BB_ROW),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    align: ['hipR', 'shoulderR'],
    gear: [{ kind: 'barbell', on: 'hands', plate: 19 }],
    fault: rounded({ mistake: 0 }),
  },
  db_chest_supported_row: {
    ...upDown(SUPPORTED({ swing: 52, spread: 6, bend: 6 }), SUPPORTED({ swing: -10, spread: 22, bend: 78 })),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    fromBehind: true,
    gear: [...SUPPORT_BENCH, { kind: 'dumbbells', hold: 'along' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose, effort) => ({ ...pose, curve: -46 * effort, neck: -24 * effort })),
  },
  kb_gorilla_row: {
    ...upDown(gorilla([17, 21.5, 15]), gorilla([-10, 51, 20])),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    alternate: true,
    gear: [{ kind: 'kettlebell', hold: 'hang', side: 'L' }, { kind: 'kettlebell', hold: 'hang', side: 'R' }],
    fault: fault({ mistake: 1, view: 'front', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, twist: 34 * effort })),
  },

  db_bicep_curl: {
    ...upDown(curl(1, 8, 14), curl(9, 7, 138)),
    ...CURL,
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: bodySwing({ mistake: 0 }),
  },
  db_hammer_curl: {
    ...upDown(curl(0, 7, 12), curl(6, 6, 130)),
    ...CURL,
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: bodySwing({ mistake: 0 }),
  },
  db_reverse_curl: {
    ...upDown(curl(3, 10, 10), curl(5, 10, 118)),
    ...CURL,
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: armsOff({ mistake: 0 }, { spread: 32 }),
  },
  bb_curl: {
    ...upDown(curl(4, 5, 14), curl(12, 4, 132)),
    ...CURL,
    gear: [{ kind: 'barbell', on: 'hands', plate: 14 }],
    fault: bodySwing({ mistake: 0 }),
  },
  db_incline_curl: {
    ...upDown(INCLINED({ swing: -34, spread: 9, bend: 10 }), INCLINED({ swing: -26, spread: 8, bend: 134 })),
    ...CURL,
    gear: [
      { kind: 'pad', from: [-9, 44, 0], to: [-46, 97, 0], half: 13 },
      { kind: 'pad', from: [-5, 41, 0], to: [20, 41, 0], half: 14 },
      { kind: 'rod', from: [-28, 68, 0], to: [-34, 2, 0], r: 2.2 },
      { kind: 'rod', from: [12, 38, 0], to: [14, 2, 0], r: 2.2 },
      { kind: 'dumbbells', hold: 'across' },
    ],
    fault: armsOff({ mistake: 0 }, { swing: 42 }),
  },
  db_concentration_curl: {
    ...upDown(CONCENTRATION(10), CONCENTRATION(128)),
    ...CURL,
    gear: [...bench(-24, 18, 42), { kind: 'dumbbells', hold: 'across', side: 'R' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, lean: pose.lean - 32 * effort })),
  },
  db_wrist_curl: {
    ...upDown(WRISTS([0.72, -0.7, 0]), WRISTS([0.42, 0.9, 0])),
    trace: 'gripR',
    load: 'gripR',
    gear: [...bench(-24, 18, 42), { kind: 'dumbbells', hold: 'across' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'wristR' }, (pose, effort) => ({ ...pose, arms: { at: [46, 57 + 17 * effort, 13], pole: [-0.6, -1, 0.4], flat: true, fingers: [0.72, 0.4, 0] } })),
  },
  band_curl: {
    ...outBack(curl(2, 6, 18), curl(8, 5, 130)),
    angle: 'elbow',
    trace: 'gripR',
    gear: [{ kind: 'band', through: ['gripL', 'soles', 'gripR'] }],
    fault: armsOff({ mistake: 0 }, { swing: 40 }),
  },
  db_shrug: {
    ...upDown({ ...STAND, arms: ARMS_DOWN }, { ...STAND, shrug: 8 }),
    trace: 'shoulderR',
    load: 'gripR',
    fromBehind: true,
    bestView: 'front',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: headOff({ mistake: 0 }, 40),
  },

  towel_isometric_row: {
    ...isometric(seated([47, 44, 11], -3), seated([20, 40, 17], -7)),
    thirdView: 'quarter',
    gear: [{ kind: 'strap', through: ['gripL', 'toeL', 'toeR', 'gripR'] }],
    fault: rounded({ mistake: 0 }),
  },
  band_seated_row: {
    ...outBack(seated([56, 46, 10], 0), seated([17, 37, 17], -5)),
    angle: 'elbow',
    thirdView: 'quarter',
    gear: [{ kind: 'band', through: ['gripL', 'toeL', 'toeR', 'gripR'] }],
    fault: rounded({ mistake: 0 }),
  },
  cable_seated_row: {
    ...outBack(cableSeat([59, 78, 7], 4), cableSeat([19, 74, 13], -5)),
    angle: 'elbow',
    gear: [
      { kind: 'pad', from: [-16, 38, 0], to: [30, 38, 0], half: 13 },
      { kind: 'rod', from: [-8, 35, 0], to: [-8, 2, 0], r: 2.2 },
      { kind: 'box', min: [76, 26, -22], max: [80, 64, 22] },
      { kind: 'rod', from: [104, 1, 0], to: [104, 122, 0], r: 3.4 },
      { kind: 'cable', through: [[104, 74, 0], 'hands'] },
    ],
    fromBehind: true,
    fault: rounded({ mistake: 0 }),
  },
  cable_lat_pulldown: {
    ...outBack(pulldown([8, 156, 37], -3), pulldown([15, 112, 37], -14)),
    angle: 'elbow',
    fromBehind: true,
    gear: [
      { kind: 'pad', from: [-16, 44, 0], to: [18, 44, 0], half: 15 },
      { kind: 'rod', from: [0, 41, 0], to: [0, 2, 0], r: 2.6 },
      { kind: 'pad', from: [26, 72, 0], to: [32, 72, 0], half: 20 },
      { kind: 'rod', from: 'gripL', to: 'gripR', held: true },
      { kind: 'rod', from: [70, 1, 0], to: [70, 216, 0], r: 3.2 },
      { kind: 'rod', from: [70, 216, 0], to: [12, 216, 0], r: 2.4 },
      { kind: 'cable', through: [[12, 214, 0], 'hands'] },
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose, effort) => ({ ...pose, lean: pose.lean - 30 * effort })),
  },
  band_lat_pulldown: {
    ...outBack(kneelingPull([6, 150, 20], 4), kneelingPull([13, 104, 27], -5)),
    angle: 'elbow',
    fromBehind: true,
    gear: [
      { kind: 'rod', from: [22, 204, -34], to: [22, 204, 34] },
      { kind: 'band', through: [[22, 203, -5], 'gripL'] },
      { kind: 'band', through: [[22, 203, 5], 'gripR'] },
    ],
    fault: arched({ mistake: 0 }, 46),
  },
  band_straight_arm_pulldown: {
    ...outBack(STRAIGHT_ARMS(122), STRAIGHT_ARMS(18)),
    trace: 'gripR',
    fromBehind: true,
    gear: [
      { kind: 'rod', from: [74, 200, -30], to: [74, 200, 30] },
      { kind: 'band', through: [[74, 199, -5], 'gripL'] },
      { kind: 'band', through: [[74, 199, 5], 'gripR'] },
    ],
    fault: armsOff({ mistake: 0 }, { bend: 62 }),
  },
  band_pull_apart: {
    ...outBack({ ...STAND, arms: { swing: 88, spread: 3, bend: 6 } }, { ...STAND, arms: { swing: 88, spread: 84, bend: 6 } }),
    trace: 'gripR',
    bestView: 'third',
    fromBehind: true,
    gear: [{ kind: 'band', through: ['gripL', 'gripR'] }],
    fault: arched({ mistake: 0 }, 46),
  },
  band_face_pull: {
    ...outBack({ ...STAND, arms: FORWARD }, { ...STAND, pelvis: [-2.5, 90.6, 0], lean: -2, arms: FACE }),
    trace: 'gripR',
    bestView: 'third',
    fromBehind: true,
    gear: [
      { kind: 'rod', from: [104, 1, 0], to: [104, 186, 0], r: 3 },
      { kind: 'band', through: [[102, 146, -3], 'gripL'] },
      { kind: 'band', through: [[102, 146, 3], 'gripR'] },
    ],
    fault: arched({ mistake: 1 }, 46),
  },
  ring_face_pull: {
    ...outBack(
      { ...backLine([46, 7], 60), arms: { swing: 92, spread: 3, bend: 4 }, legs: { at: [46, 7, 10] } },
      { ...backLine([46, 7], 72), arms: { swing: 98, spread: 76, bend: 106 }, legs: { at: [46, 7, 10] } }
    ),
    bestView: 'third',
    fromBehind: true,
    align: ['ankleR', 'hipR', 'shoulderR'],
    gear: [
      { kind: 'strap', through: [[46, 212, -16], 'gripL'] },
      { kind: 'strap', through: [[46, 212, 16], 'gripR'] },
    ],
    fault: armsOff({ mistake: 0, joint: 'gripR' }, { swing: -46, spread: -46, bend: 14 }),
  },
  wall_angel: {
    ...upDown(
      { pelvis: [-1, 86, 0], lean: 0, arms: { swing: 180, spread: 118, turn: -90, bend: 94 }, legs: { at: [19, 7, 10] } },
      { pelvis: [-1, 86, 0], lean: 0, arms: { swing: 180, spread: 26, turn: -90, bend: 12 }, legs: { at: [19, 7, 10] } }
    ),
    trace: 'gripR',
    load: 'gripR',
    bestView: 'front',
    gear: [{ kind: 'box', min: [-17, 0, -72], max: [-12.5, 196, 72] }],
    fault: arched({ mistake: 0 }, 50),
  },
};
