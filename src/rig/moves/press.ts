import {
  STAND,
  arched,
  armsOff,
  bench,
  cableStation,
  chair,
  dipBars,
  downUp,
  fault,
  flare,
  flow,
  outBack,
  pike,
  pushup,
  sag,
  supine,
  upDown,
  wall,
} from '../kit';
import type { Gear, JointName, MoveSpec, Pose, Reach } from '../types';

const LINE: JointName[] = ['ankleR', 'hipR', 'shoulderR'];
const PUSH = { angle: 'elbow', align: LINE, load: 'shoulderR' } as const;

/* ---------- Push-ups ---------- */

const standard = pushup();
const knee = pushup({ knees: true, behind: 12 });
const incline = pushup({ low: 62, behind: 10, surface: 45, width: 28, foot: -62 });
const WALL_HANDS: Reach = { at: [66.5, 117, 24], pole: [-0.4, -1, 0.6], flat: true, fingers: [0, 1, 0] };
const wallPush = pushup({ from: [0, 7], stance: 9, foot: 0, low: 125, wrist: WALL_HANDS.at });
const knuckles = pushup({ grip: true, low: 23, width: 26, behind: 11, pole: [-0.5, -1, 0.5] });
const diamond = pushup({ width: 5, low: 23, behind: 15, pole: [-0.35, -1, 0.5] });
const decline = pushup({ from: [-78, 60], low: 24, behind: 9, width: 30 });
const pseudo = pushup({ low: 21, behind: 31, width: 26, pole: [-0.4, -1, 0.35] });
const wide = pushup({ width: 47, behind: 7, pole: [-0.5, -0.35, 1] });
const ring = pushup({ grip: true, surface: 16, low: 31, width: 29, behind: 8 });
const band = pushup({ width: 31, behind: 12 });
const archerWide = pushup({ width: 48, behind: 9, low: 24, pole: [-0.5, -0.4, 1] });

/** The chest slides toward the right hand while the left arm stays long */
const ARCHER_LOW: Pose = { ...archerWide.bottom, pelvis: [archerWide.bottom.pelvis[0] - 0.5, archerWide.bottom.pelvis[1], 8], turn: 5 };

const extension = pushup({ low: 31, behind: -21, width: 17, pole: [-0.2, -1, 0.05] });

/** The knee travels out to the side toward the elbow, never under the body */
const spiderLegs = (ankle: Reach['at']): Pose['legs'] => ({ L: { at: [-78, 17, -6] }, R: { at: ankle, pole: [0, 1, 0.5] } });
const spider: Pose = { ...standard.bottom, legs: spiderLegs([-9, 16, 50]), foot: { L: -78, R: -165 } };
const SPIDER_TOP: Pose = { ...standard.top, legs: spiderLegs([-78, 17, 6]), foot: -78 };

const clapHands = (at: Reach['at']): Reach => ({ ...standard.hands, at });
const CLAP_AIR: Pose = {
  ...standard.top,
  pelvis: [0, 50, 0],
  lean: 65,
  arms: clapHands([34, 32, 4]),
};
const CLAP_LAND: Pose = { ...standard.top, pelvis: [2.9, 37.5, 0], lean: 75.8 };

/* Hindu push-up: dive from an inverted V, under an imaginary bar, up to the cobra */
const HINDU_HANDS: Reach = { at: [53, 3.5, 22], pole: [-0.5, -1, 0.4], flat: true };
const HINDU = { legs: { at: [-55, 16, 12] }, foot: -66, arms: HINDU_HANDS } as const;
const HINDU_V: Pose = { ...HINDU, pelvis: [-7.5, 80, 0], lean: 142, neck: 8 };
const HINDU_DIVE: Pose = { ...HINDU, pelvis: [19, 44, 0], lean: 122, neck: -12 };
const HINDU_COBRA: Pose = { ...HINDU, pelvis: [27.5, 19, 0], lean: 35, curve: -46, neck: -14 };

/* ---------- Dips ---------- */

const CHAIR_HANDS: Reach = { at: [-14, 48.5, 21], pole: [-1, 0.1, 0.12], flat: true, fingers: [1, 0, 0] };
const CHAIR_DIP: Pose = { pelvis: [-1, 56.2, 0], lean: -4, neck: 2, arms: CHAIR_HANDS, legs: { at: [64, 8, 8] }, foot: 18 };
const CHAIR_LOW: Pose = { ...CHAIR_DIP, pelvis: [5, 32, 0], lean: -2 };

const BAR = 100;
const PALMS: Reach = { at: [0, BAR + 3.5, 27], pole: [-1, 0, 0.3], flat: true, fingers: [1, 0, 0] };
const DIP_TOP: Pose = { pelvis: [-5, 111.5, 0], lean: 5, arms: PALMS, legs: { swing: 4, bend: 38 }, foot: 34 };
const DIP_LOW: Pose = { ...DIP_TOP, pelvis: [-3, 94, 0], lean: 20, legs: { swing: 8, bend: 62 } };
const LEAN_TOP: Pose = { ...DIP_TOP, pelvis: [-20, 115.6, 0], lean: 25, legs: { swing: 6, bend: 52 } };
const LEAN_LOW: Pose = {
  ...LEAN_TOP,
  pelvis: [-16, 98, 0],
  lean: 40,
  arms: { ...PALMS, pole: [-0.7, 0, 0.9] },
  legs: { swing: 12, bend: 74 },
};
const HIGH = 120;
const STRAIGHT_BAR: Reach = { at: [0, HIGH + 3.5, 25], pole: [-1, 0, 0.35], flat: true, fingers: [1, 0, 0] };
const BAR_TOP: Pose = { pelvis: [-10, 132, 0], lean: 14, arms: STRAIGHT_BAR, legs: { swing: 22, bend: 4 }, foot: 34 };
const BAR_LOW: Pose = { ...BAR_TOP, pelvis: [-26, 118, 0], lean: 52, legs: { swing: 54, bend: 4 } };
const RING_HANDS: Reach = { at: [0, BAR, 23], pole: [-1, 0, 0.25] };
const RING_TOP: Pose = { pelvis: [-4, 115.3, 0], lean: 4, arms: RING_HANDS, legs: { swing: 8, bend: 12 }, foot: 34 };
const RING_LOW: Pose = { ...RING_TOP, pelvis: [0, 94, 0], lean: 22, legs: { swing: 16, bend: 52 } };

/* ---------- Bench and floor presses ---------- */

const BENCH = bench(-76, 12);
const press = (x: number, y: number, z: number, pole: Reach['pole'] = [-0.5, -0.6, 0.9]): Reach => ({ at: [x, y, z], pole });
const onBench = (arms: Pose['arms']): Pose => supine(44, 40, arms);
const onFloor = (arms: Pose['arms']): Pose => supine(0, 40, arms);

/** Trunk at 32 degrees, seat at bench height */
const onIncline = (arms: Pose['arms']): Pose => ({
  pelvis: [0, 55, 0],
  lean: -58,
  neck: 6,
  arms,
  legs: { at: [44, 7, 19] },
});
const INCLINE: Gear[] = [
  { kind: 'pad', from: [-8, 41, 0], to: [-62, 75, 0], half: 14 },
  { kind: 'pad', from: [-4, 40.5, 0], to: [18, 41.5, 0], half: 14 },
  { kind: 'rod', from: [-40, 58, 0], to: [-44, 2, 0], r: 2.2 },
  { kind: 'rod', from: [10, 37, 0], to: [12, 2, 0], r: 2.2 },
];

/* Flies: nearly straight arms travelling on an arc */
const fly = (spread: number): Pose['arms'] => ({ swing: 90, spread, turn: -90, bend: 20 });

/* ---------- Standing and seated presses ---------- */

const STAGGERED = { legs: { L: { at: [18, 7, -10] }, R: { at: [-24, 10, 11] } }, foot: { L: 0, R: -14 } } as const;
const standingPress = (arms: Pose['arms'], lean = 6): Pose => ({ ...STAGGERED, pelvis: [-3, 87.5, 0], lean, arms });

const PUSHDOWN: Pose = { ...STAND, pelvis: [-3, 90.4, 0], lean: 6, arms: { swing: 8, spread: 4, bend: 98 } };
const PUSHDOWN_LOW: Pose = { ...PUSHDOWN, arms: { swing: 4, spread: 5, bend: 6 } };
const ROPE: Pose = { ...STAND, pelvis: [-7, 89.9, 0], lean: 13, arms: { swing: 14, spread: 2, bend: 104 } };
const ROPE_LOW: Pose = { ...ROPE, arms: { swing: 9, spread: 12, bend: 4 } };

const SEATED: Pose = { pelvis: [0, 55, 0], lean: -7, arms: press(22, 92, 25), legs: { at: [43, 7, 15] } };

const OVERHEAD: Pose = { ...STAND, arms: { swing: 174, spread: -9, bend: 8 } };
const KICK: Pose = {
  pelvis: [-17, 84, 0],
  lean: 62,
  neck: -14,
  arms: { swing: -4, spread: 5, bend: 88 },
  legs: { at: [0, 7, 9] },
};

export const PRESS: Record<string, MoveSpec> = {
  wall_pushup: {
    ...downUp({ ...wallPush.top, arms: WALL_HANDS }, { ...wallPush.bottom, arms: WALL_HANDS }),
    gear: [wall(70)],
    angle: 'elbow',
    align: LINE,
    fromBehind: true,
    load: null,
    fault: flare({ view: 'front' }, [0, 12, 12]),
  },
  incline_pushup: {
    ...downUp(incline.top, incline.bottom),
    ...PUSH,
    gear: [{ kind: 'box', min: [20, 0, -46], max: [66, 45, 46] }],
    fault: sag({ mistake: 2 }),
  },
  knee_pushup: {
    ...downUp(knee.top, knee.bottom),
    ...PUSH,
    align: ['kneeR', 'hipR', 'shoulderR'],
    fault: pike({ mistake: 0 }, 13),
  },
  knuckle_pushup: { ...downUp(knuckles.top, knuckles.bottom), ...PUSH, fault: sag({ mistake: 2 }) },
  standard_pushup: { ...downUp(standard.top, standard.bottom), ...PUSH, fault: flare() },
  diamond_pushup: { ...downUp(diamond.top, diamond.bottom), ...PUSH, fault: flare({ mistake: 2 }, [0, 0, 0]) },
  decline_pushup: {
    ...downUp(decline.top, decline.bottom),
    ...PUSH,
    gear: chair(-104, -66, 'from', 43),
    fault: sag({ mistake: 1 }),
  },
  archer_pushup: {
    ...downUp(archerWide.top, ARCHER_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    alternate: true,
    fault: fault({ mistake: 1, view: 'third', joint: 'elbowL' }, (pose) => ({
      ...pose,
      pelvis: [pose.pelvis[0], pose.pelvis[1], pose.pelvis[2] * 0.1],
      turn: 0,
    })),
  },
  pseudo_planche_pushup: { ...downUp(pseudo.top, pseudo.bottom), ...PUSH, fault: sag({ mistake: 1 }) },
  ring_pushup: {
    ...downUp(ring.top, ring.bottom),
    ...PUSH,
    gear: [{ kind: 'rings', top: 190 }],
    thirdView: 'quarter',
    fault: sag({ mistake: 0 }),
  },
  band_pushup: {
    ...downUp(band.top, band.bottom),
    ...PUSH,
    gear: [{ kind: 'band', through: ['wristL', 'back', 'wristR'] }],
    thirdView: 'quarter',
    fault: sag({ mistake: 1 }),
  },
  wide_pushup: { ...downUp(wide.top, wide.bottom), ...PUSH, fault: sag({ mistake: 1 }) },
  spiderman_pushup: {
    ...downUp(SPIDER_TOP, spider),
    angle: 'elbow',
    load: 'shoulderR',
    alternate: true,
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({
      ...pose,
      pelvis: [pose.pelvis[0], pose.pelvis[1] + 17 * effort, pose.pelvis[2]],
      lean: pose.lean + 20 * effort,
    })),
  },
  clap_pushup: {
    ...flow([standard.top, standard.bottom, CLAP_AIR, CLAP_LAND], ['hold', 'lower', 'lift', 'inhale']),
    seconds: [0.7, 1.4, 0.4, 0.6],
    angle: 'elbow',
    align: LINE,
    load: 'shoulderR',
    fault: sag({ mistake: 1 }),
  },
  hindu_pushup: {
    ...flow([HINDU_V, HINDU_DIVE, HINDU_COBRA, HINDU_V], ['hold', 'inhale', 'exhale', 'inhale']),
    trace: 'neck',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] * 0.72 + 4, 0] })),
  },
  floor_tricep_extension: {
    ...downUp(extension.top, extension.bottom),
    ...PUSH,
    fault: flare({ mistake: 0 }, [0, 0, 0]),
  },

  chair_dips: {
    ...downUp(CHAIR_DIP, CHAIR_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    gear: chair(-52, -14, 'from'),
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose) => ({ ...pose, pelvis: [pose.pelvis[0] + 17, pose.pelvis[1], 0], lean: pose.lean - 12 })),
  },
  parallel_bar_dips: {
    ...downUp(DIP_TOP, DIP_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    gear: dipBars(BAR, 27),
    fault: fault({ mistake: 0, view: 'side', joint: 'elbowR' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] - 15 * effort, 0] })),
  },
  chest_lean_dips: {
    ...downUp(LEAN_TOP, LEAN_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    gear: dipBars(BAR, 27),
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose) => ({ ...pose, pelvis: [pose.pelvis[0] + 20, pose.pelvis[1] - 4, 0], lean: pose.lean - 29 })),
  },
  straight_bar_dips: {
    ...downUp(BAR_TOP, BAR_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    gear: [
      { kind: 'rod', from: [0, HIGH, -52], to: [0, HIGH, 52] },
      { kind: 'rod', from: [0, HIGH, -50], to: [0, 1, -50] },
      { kind: 'rod', from: [0, HIGH, 50], to: [0, 1, 50] },
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'kneeR' }, (pose) => ({ ...pose, legs: { swing: -38, bend: 30 } })),
  },
  ring_dips: {
    ...downUp(RING_TOP, RING_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    gear: [{ kind: 'rings', top: 260 }],
    fault: fault({ mistake: 0, view: 'front', joint: 'gripR' }, (pose) => ({ ...pose, arms: { ...RING_HANDS, at: [0, BAR, 46] } })),
  },

  db_bench_press: {
    ...downUp(onBench(press(-43, 114, 17)), onBench(press(-35, 76, 35))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...BENCH, { kind: 'dumbbells', hold: 'across' }],
    fault: flare({}, [-10, 0, 10]),
  },
  db_incline_press: {
    ...downUp(onIncline(press(-35, 140, 16)), onIncline(press(-25, 101, 34, [-0.5, -0.7, 0.8]))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...INCLINE, { kind: 'dumbbells', hold: 'across' }],
    fault: flare({ mistake: 1, view: 'front' }, [-8, 6, 12]),
  },
  db_floor_press: {
    ...downUp(onFloor(press(-43, 70, 17)), onFloor(press(-36, 37, 34, [-0.5, -0.8, 0.7]))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: arched({ mistake: 1 }, 52),
  },
  bb_bench_press: {
    ...downUp(onBench(press(-45, 112.6, 33)), onBench(press(-32, 68, 33, [-0.5, -0.7, 0.7]))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...BENCH, { kind: 'barbell', on: 'hands' }],
    fault: flare({ mistake: 2 }, [-11, 0, 4]),
  },
  bb_close_grip_bench: {
    ...downUp(onBench(press(-43, 114, 15, [-0.5, -1, 0.15])), onBench(press(-28, 68, 15, [-0.5, -1, 0.15]))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...BENCH, { kind: 'barbell', on: 'hands', plate: 18 }],
    fault: flare({ mistake: 0 }, [0, 0, 0]),
  },
  bb_incline_bench: {
    ...downUp(onIncline(press(-36, 138, 32)), onIncline(press(-21, 97, 32, [-0.5, -0.7, 0.7]))),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [...INCLINE, { kind: 'barbell', on: 'hands' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0] + 2, pose.pelvis[1] + 14 * effort, 0], lean: pose.lean - 18 * effort })),
  },
  db_fly: {
    ...downUp(onBench(fly(4)), onBench(fly(78))),
    trace: 'gripR',
    load: 'gripR',
    gear: [...BENCH, { kind: 'dumbbells', hold: 'along' }],
    thirdView: 'quarter',
    fault: armsOff({ mistake: 0, view: 'front' }, { bend: 62 }),
  },
  db_incline_fly: {
    ...downUp(onIncline({ swing: 118, spread: 4, turn: -90, bend: 20 }), onIncline({ swing: 104, spread: 76, turn: -90, bend: 22 })),
    trace: 'gripR',
    load: 'gripR',
    gear: [...INCLINE, { kind: 'dumbbells', hold: 'along' }],
    fault: armsOff({ mistake: 0, view: 'front' }, { bend: -20, spread: 14 }),
  },
  db_pullover: {
    ...downUp(onBench({ swing: 92, spread: -14, bend: 14 }), onBench({ swing: 166, spread: -14, bend: 18 })),
    trace: 'gripR',
    load: 'gripR',
    gear: [...BENCH, { kind: 'dumbbell', along: 'forearm' }],
    thirdView: 'quarter',
    fault: armsOff({ mistake: 0 }, { bend: 62, swing: -6 }),
  },

  db_overhead_tricep: {
    ...downUp(OVERHEAD, { ...OVERHEAD, arms: { swing: 172, spread: -4, bend: 139 } }),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [{ kind: 'dumbbell', along: 'forearm' }],
    fault: armsOff({ mistake: 0, view: 'front' }, { spread: 44 }),
  },
  db_tricep_kickback: {
    ...upDown(KICK, { ...KICK, arms: { swing: -8, spread: 5, bend: 8 } }),
    angle: 'elbow',
    trace: 'gripR',
    load: 'gripR',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: armsOff({ mistake: 0 }, { swing: 44 }),
  },
  band_tricep_pushdown: {
    ...outBack(PUSHDOWN, PUSHDOWN_LOW),
    fromBehind: true,
    angle: 'elbow',
    trace: 'gripR',
    gear: [
      { kind: 'band', through: [[30, 206, 0], 'gripL'] },
      { kind: 'band', through: [[30, 206, 0], 'gripR'] },
      { kind: 'rod', from: [30, 207, -26], to: [30, 207, 26] },
    ],
    fault: armsOff({ mistake: 0 }, { swing: 40 }),
  },
  cable_tricep_pushdown: {
    ...outBack(ROPE, ROPE_LOW),
    fromBehind: true,
    angle: 'elbow',
    trace: 'gripR',
    gear: cableStation(44, 196),
    fault: armsOff({ mistake: 0 }, { swing: 38 }),
  },
  band_chest_press: {
    ...outBack(standingPress(press(13, 126, 30, [-0.9, -0.35, 0.8])), standingPress(press(61, 129, 13, [-0.4, -0.7, 0.7]))),
    angle: 'elbow',
    gear: [
      { kind: 'band', through: [[-74, 128, -12], 'gripL'] },
      { kind: 'band', through: [[-74, 128, 12], 'gripR'] },
      { kind: 'rod', from: [-74, 1, 0], to: [-74, 176, 0], r: 3 },
    ],
    fault: arched({ mistake: 0 }, 46),
  },
  cable_fly: {
    ...outBack(
      standingPress({ swing: 78, spread: 72, turn: -90, bend: 24 }, 12),
      standingPress({ swing: 72, spread: -10, turn: -90, bend: 16 }, 12)
    ),
    trace: 'gripR',
    gear: [...cableStation(-34, 168, 'gripL', -104), ...cableStation(-34, 168, 'gripR', 104)],
    fault: armsOff({ mistake: 0, view: 'front' }, { bend: 66 }),
  },
  machine_chest_press: {
    ...outBack(SEATED, { ...SEATED, arms: press(54, 97, 20) }),
    angle: 'elbow',
    gear: [
      { kind: 'pad', from: [-12, 41, 0], to: [24, 41.5, 0], half: 18 },
      { kind: 'pad', from: [-15, 52, 0], to: [-23, 116, 0], half: 16 },
      { kind: 'rod', from: [4, 176, -38], to: 'gripL', r: 2 },
      { kind: 'rod', from: [4, 176, 38], to: 'gripR', r: 2 },
      { kind: 'rod', from: [-32, 1, 0], to: [-32, 178, 0], r: 3 },
      { kind: 'rod', from: [-32, 177, -38], to: [-32, 177, 38], r: 2.4 },
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'shoulderR' }, (pose) => ({ ...pose, lean: pose.lean + 15, curve: 26, neck: 20 })),
  },
};
