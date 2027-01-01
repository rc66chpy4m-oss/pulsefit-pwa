import {
  STAND,
  arched,
  armsOff,
  bodyLine,
  bodySwing,
  downUp,
  fault,
  flow,
  hinge,
  isometric,
  kneesAhead,
  outBack,
  toward,
  upDown,
  wall,
} from '../kit';
import type { Gear, MoveSpec, Pose, Reach, Side, V3 } from '../types';

/* ---------- Upside down ---------- */

const PIKE = { arms: { at: [35, 3.5, 24], flat: true, pole: [-0.4, -1, 0.7] }, legs: { at: [-46, 15, 9] }, foot: -62 } as const;
const PIKE_TOP: Pose = { ...PIKE, pelvis: [-13, 88.5, 0], lean: 150, neck: -6 };
const PIKE_LOW: Pose = { ...PIKE, pelvis: [17, 69, 0], lean: 150, neck: -4 };

/** Chest facing -x, heels on the wall behind */
const HAND_WALL = 15;
const INVERTED: Reach = { at: [0, 3.5, 20], flat: true, fingers: [-1, 0, 0], pole: [0.35, -0.7, 0.6] };
const HANDSTAND: Pose = { pelvis: [-1, 104.5, 0], lean: 180, shrug: 3, neck: -8, arms: INVERTED, legs: { swing: -4 }, foot: 46 };
const KICK_UP: Pose = {
  ...HANDSTAND,
  pelvis: [-23, 92, 0],
  lean: 150,
  shrug: 0,
  legs: { L: { swing: 128, bend: 6 }, R: { swing: 34, bend: 14 } },
  foot: { L: 40, R: 46 },
};
const HANDSTAND_LOW: Pose = { ...HANDSTAND, pelvis: [0, 77.5, 0], lean: 188, shrug: 0, neck: -4, legs: { swing: 4 } };

/* Wall walk: opposite hand and foot move together, in small steps */
const CLIMB = 16;
const footHeight = (s: number) => 17 + (159 * s) / CLIMB;
/** Near the top the knees stay slightly bent, so that each foot can step */
const stepping = (s: number) => 82 - 4.5 * Math.min(1, Math.max(0, (s - 5) / 7));
function climbLine(s: number, toHip = stepping(s)) {
  const rise = (51 + (5 * s) / CLIMB - footHeight(s)) / (toHip + 45);
  const elevation = (Math.asin(rise) * 180) / Math.PI;
  return { ...bodyLine([12, footHeight(s)], elevation, toHip), pivot: undefined, hands: 12 + (toHip + 45) * Math.cos(Math.asin(rise)) };
}
function climbPose(right: number, left: number, airborne?: Side): Pose {
  const s = (right + left) / 2;
  const straight = right === left && !airborne ? 83 : undefined;
  const { hands: _, ...line } = climbLine(s, straight);
  const foot = (at: number, side: Side): V3 => [12 + (airborne === side ? 7 : 0), footHeight(at), side === 'R' ? 7 : -7];
  const hand = (at: number, side: Side): Reach => ({
    at: [climbLine(at, straight).hands, 3.5 + (airborne === side ? 6 : 0), side === 'R' ? 20 : -20],
    flat: true,
    fingers: [1, 0, 0],
    pole: [-0.3, -0.8, 0.6],
  });
  return {
    ...line,
    neck: -10,
    // The left hand travels with the right foot
    arms: { L: hand(right, 'L'), R: hand(left, 'R') },
    legs: { L: { at: foot(left, 'L') }, R: { at: foot(right, 'R') } },
    foot: -78 - (102 * s) / CLIMB,
  };
}
const rightAt = (k: number) => Math.min(CLIMB, k % 2 === 1 ? k : Math.max(0, k - 1));
const leftAt = (k: number) => Math.min(CLIMB, k % 2 === 0 ? k : k - 1);
/** Poses from step `a` to step `b`, each one preceded by the limb in the air */
function climb(a: number, b: number): Pose[] {
  const poses: Pose[] = [];
  const way = a < b ? 1 : -1;
  for (let k = a; k !== b; k += way) {
    const [r0, l0, r1, l1] = [rightAt(k), leftAt(k), rightAt(k + way), leftAt(k + way)];
    poses.push(climbPose((r0 + r1) / 2, (l0 + l1) / 2, r0 !== r1 ? 'R' : 'L'), climbPose(r1, l1));
  }
  return poses;
}
const UP_HALF = climb(0, 8);
const UP_REST = climb(8, CLIMB + 1);
const DOWN_ALL = climb(CLIMB + 1, 0);
const last = (poses: Pose[]) => poses[poses.length - 1];

/* Scapular push-up: arms stay straight, only the shoulder blades move */
const scapular = (elevation: number, protract: number): Pose => ({
  ...bodyLine([-78, 17], elevation),
  protract,
  neck: 2,
  arms: { at: [42, 3.5, 20], flat: true, pole: [-0.5, -0.8, 0.8] },
  legs: { at: [-78, 17, 6] },
  foot: -78,
});

/* ---------- Standing presses and raises ---------- */

const held = (at: V3, pole: V3 = [0.35, -1, 0.35]): Pose => ({ ...STAND, arms: { at, pole } });
const TOP: V3 = [2, 195.3, 18];
const raise = (swing: number, spread: number, bend = 12): Pose => ({ ...STAND, arms: { swing, spread, bend } });
const LOADED = { trace: 'gripR', load: 'gripR' } as const;
const FLY = (spread: number): Pose => hinge([-22, 80], 64, { swing: 64, spread, turn: -90, bend: 16 });
const ROTATED = (turn: number): Pose => ({ ...STAND, arms: { swing: 0, spread: 4, turn, bend: 88 } });

/* Halo: both hands circle the head, close to it */
const halo = (x: number, y: number, z: number, along: 'x' | 'z'): Pose => ({
  ...STAND,
  arms: {
    L: { at: along === 'z' ? [x, y, z - 4] : [x + Math.sign(z) * 4, y, z], pole: [0.5, -0.6, 0.8] },
    R: { at: along === 'z' ? [x, y, z + 4] : [x - Math.sign(z) * 4, y, z], pole: [0.5, -0.6, 0.8] },
  },
});
const HALO_FRONT = halo(25, 138, 0, 'z');
const HALO_RIGHT = halo(2, 149, 24, 'x');
const HALO_BACK = halo(-21, 148, 0, 'z');
const HALO_LEFT = halo(2, 149, -24, 'x');
const corner = (x: number, y: number, z: number): Pose => ({
  ...STAND,
  arms: { L: { at: [x, y, z - 3.4], pole: [0.5, -0.6, 0.8] }, R: { at: [x, y, z + 3.4], pole: [0.5, -0.6, 0.8] } },
});

/* Clean and press, kettlebell in the right hand */
const clean = (at: V3, body: Partial<Pose>, pole: V3 = [0.1, -1, 0.6]): Pose => ({
  ...STAND,
  ...body,
  arms: { L: { swing: 4, spread: 22, bend: 14 }, R: { at, pole } },
});
const HIKE = clean([-5, 49, 4], { pelvis: [-25, 79, 0], lean: 58, neck: -14, legs: { at: [0, 7, 15], pole: kneesAhead(58) } });
const CLEAN_MID = clean([19, 99, 13], { pelvis: [-4, 89.5, 0], lean: 8, legs: { at: [0, 7, 15] } });
const RACK = clean([14, 133.5, 9], { pelvis: [-0.5, 89.9, 0], legs: { at: [0, 7, 15] } });
const LOCKED = clean([2, 194.3, 18], { pelvis: [-0.5, 89.9, 0], legs: { at: [0, 7, 15] } });

const SOLES: Gear = { kind: 'band', through: ['gripL', 'soles', 'gripR'] };

export const SHOULDER_MOVES: Record<string, MoveSpec> = {
  pike_pushup: {
    ...downUp(PIKE_TOP, PIKE_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    thirdView: 'quarter',
    fault: toward({ mistake: 0, view: 'side', joint: 'head' }, { ...PIKE_LOW, pelvis: [-7, 66, 0], lean: 156 }),
  },
  wall_handstand_hold: {
    ...isometric(KICK_UP, HANDSTAND),
    fromBehind: true,
    align: ['ankleR', 'hipR', 'shoulderR'],
    gear: [wall(HAND_WALL, 210)],
    fault: toward({ mistake: 0, view: 'side', joint: 'waist' }, { ...HANDSTAND, pelvis: [-13, 99, 0], lean: 164, curve: -46, shrug: 0, legs: { swing: -4 } }),
  },
  handstand_pushup_wall: {
    ...downUp(HANDSTAND, HANDSTAND_LOW),
    angle: 'elbow',
    load: 'shoulderR',
    fromBehind: true,
    gear: [wall(HAND_WALL, 210)],
    fault: fault({ mistake: 0, view: 'front', joint: 'elbowR' }, (pose) => ({ ...pose, arms: { ...INVERTED, pole: [0, 0, 1] } })),
  },
  wall_walk: {
    ...flow([climbPose(0, 0), last(UP_HALF), last(UP_REST), climbPose(0, 0)], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 1: UP_HALF.slice(0, -1), 2: UP_REST.slice(0, -1), 3: DOWN_ALL.slice(0, -1) },
    seconds: [0.8, 3.6, 3.8, 5.4],
    thirdView: 'quarter',
    gear: [{ kind: 'box', min: [-9, 0, -50], max: [-4, 206, 50] }],
    fault: arched({ mistake: 0 }, 46),
  },
  scapular_pushup: {
    ...downUp(scapular(20, 5), scapular(15.6, -4.5)),
    align: ['ankleR', 'hipR'],
    trace: 'neck',
    load: 'neck',
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'elbowR' }, (pose, effort) => ({ ...pose, ...bodyLine([-78, 17], 18 - 10 * effort), protract: 0 })),
  },

  db_overhead_press: {
    ...upDown(held([11, 146, 26]), held(TOP)),
    ...LOADED,
    angle: 'elbow',
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: arched({ mistake: 0 }, 50),
  },
  db_arnold_press: {
    ...upDown(held([20, 143, 11], [0.6, -1, 0.1]), held(TOP)),
    ...LOADED,
    via: { 1: [held([8, 158, 33], [0.1, -1, 0.9])], 3: [held([8, 158, 33], [0.1, -1, 0.9])] },
    angle: 'elbow',
    bestView: 'front',
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: arched({ mistake: 0 }, 50),
  },
  bb_overhead_press: {
    ...upDown(held([14, 139, 24], [0.5, -1, 0.3]), held([1, 194.5, 24])),
    ...LOADED,
    via: { 1: [{ ...held([17, 158, 24], [0.5, -1, 0.3]), lean: -3 }], 3: [{ ...held([17, 158, 24], [0.5, -1, 0.3]), lean: -3 }] },
    angle: 'elbow',
    gear: [{ kind: 'barbell', on: 'hands', plate: 19 }],
    fault: arched({ mistake: 0 }, 52),
  },
  kb_clean_press: {
    ...flow([HIKE, RACK, LOCKED, RACK], ['lower', 'lift', 'lift', 'lower']),
    via: { 0: [CLEAN_MID], 1: [CLEAN_MID] },
    seconds: [1.3, 0.9, 1.3, 1.3],
    ...LOADED,
    gear: [{ kind: 'kettlebell', hold: 'rack', side: 'R' }],
    fault: arched({ mistake: 1 }, 50),
  },
  db_lateral_raise: {
    ...upDown(raise(10, 9), raise(45, 84)),
    ...LOADED,
    bestView: 'front',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: armsOff({ mistake: 1, view: 'front', joint: 'gripR' }, { spread: 34 }),
  },
  db_front_raise: {
    ...upDown(raise(7, 4, 8), raise(90, 2, 8)),
    ...LOADED,
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: bodySwing({ mistake: 0 }, 16),
  },
  db_reverse_fly: {
    ...upDown(FLY(5), FLY(82)),
    ...LOADED,
    bestView: 'front',
    fromBehind: true,
    align: ['hipR', 'shoulderR'],
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...FLY(82), pelvis: [-8, 88, 0], lean: 24, arms: { swing: 24, spread: 82, turn: -90, bend: 16 } }),
  },
  band_lateral_raise: {
    ...outBack(raise(8, 14), raise(45, 82)),
    trace: 'gripR',
    bestView: 'front',
    gear: [SOLES],
    fault: fault({ mistake: 0, view: 'front', joint: 'shoulderR' }, (pose, effort) => ({ ...pose, shrug: 9 * effort, neck: -4 })),
  },
  band_external_rotation: {
    ...outBack(ROTATED(-22), ROTATED(52)),
    trace: 'gripR',
    bestView: 'third',
    gear: [{ kind: 'band', through: ['gripL', 'gripR'] }],
    fault: armsOff({ mistake: 0, view: 'front' }, { spread: 34 }),
  },
  kb_halo: {
    ...flow([HALO_FRONT, HALO_RIGHT, HALO_BACK, HALO_LEFT], ['inhale', 'exhale', 'exhale', 'inhale']),
    via: {
      0: [corner(18, 144, -18)],
      1: [corner(18, 144, 18)],
      2: [corner(-15, 150, 17)],
      3: [corner(-15, 150, -17)],
    },
    seconds: [1.1, 1.1, 1.1, 1.1],
    alternate: true,
    bestView: 'third',
    gear: [{ kind: 'kettlebell', hold: 'horns' }],
    fault: arched({ mistake: 0 }, 48),
  },
};
