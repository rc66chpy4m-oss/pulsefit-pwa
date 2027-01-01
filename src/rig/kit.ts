import { ANKLE, mixPose } from './skeleton';
import type { Angles, Fault, Four, Gear, JointName, Limb, MoveSpec, PhaseKind, Pose, Reach, Side, V3, ViewName } from './types';
import { RAD } from './vec';

/* ---------- Rhythms ---------- */

type Rhythm = Pick<MoveSpec, 'keys' | 'kinds' | 'load'>;

/** Squats, push-ups, presses on the way down first */
export const downUp = (top: Pose, bottom: Pose): Rhythm => ({
  keys: [top, bottom, bottom, top],
  kinds: ['hold', 'lower', 'hold', 'lift'],
});
/** Pulls, curls, raises: the effort comes first */
export const upDown = (low: Pose, high: Pose): Rhythm => ({
  keys: [low, high, high, low],
  kinds: ['hold', 'lift', 'hold', 'lower'],
});
/** Same order of breathing, but the resistance is a band, a cable or the other arm */
export const outBack = (start: Pose, end: Pose): Rhythm => ({
  keys: [start, end, end, start],
  kinds: ['hold', 'exhale', 'hold', 'inhale'],
  load: null,
});
/** Static holds: get in position, hold, breathe, release */
export const isometric = (rest: Pose, held: Pose): Rhythm => ({
  keys: [rest, held, held, rest],
  kinds: ['hold', 'enter', 'hold', 'release'],
  load: null,
});
/** Anything else: one pose and one breath per coaching step */
export const flow = (keys: Four<Pose>, kinds: Four<PhaseKind>): Rhythm => ({ keys, kinds, load: null });

/* ---------- Bodies ---------- */

/** Hip to ankle on a straight leg, and hip to shoulder line */
export const LEG = 83.9;
export const TRUNK = 45;
const KNEE_TO_HIP = 43;
const FLAT_ARM = 53.6;
const GRIP_ARM = 60.6;

const direction = (degrees: number): readonly [number, number] => [Math.cos(degrees * RAD), Math.sin(degrees * RAD)];

/** Straight body rising from a fixed point (toes, knees) at a given elevation */
export function bodyLine(from: readonly [number, number], elevation: number, toHip = LEG): Pick<Pose, 'pelvis' | 'lean' | 'pivot'> {
  const [cx, cy] = direction(elevation);
  return { pelvis: [from[0] + cx * toHip, from[1] + cy * toHip, 0], lean: 90 - elevation, pivot: [from[0], from[1], 0] };
}

/** Same line, face up: the feet are in front and the head goes backward */
export function backLine(from: readonly [number, number], elevation: number, toHip = LEG): Pick<Pose, 'pelvis' | 'lean' | 'pivot'> {
  const [cx, cy] = direction(elevation);
  return { pelvis: [from[0] - cx * toHip, from[1] + cy * toHip, 0], lean: elevation - 90, pivot: [from[0], from[1], 0] };
}

/** Center of the shoulders of a straight trunk */
export function shouldersOf(pose: Pick<Pose, 'pelvis' | 'lean'>): readonly [number, number] {
  return [pose.pelvis[0] + TRUNK * Math.sin(pose.lean * RAD), pose.pelvis[1] + TRUNK * Math.cos(pose.lean * RAD)];
}

/** Elevation at which the arms are straight on a given hand position */
function lockout(from: readonly [number, number], hand: V3, toHip: number, lowest: number, reach: number): number {
  let low = lowest;
  let high = Math.min(100, lowest + 60);
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    const [x, y] = shouldersOf(bodyLine(from, middle, toHip));
    if (Math.hypot(x - hand[0], y - hand[1], 17 - hand[2]) < reach) low = middle;
    else high = middle;
  }
  return low;
}

interface PushupOptions {
  /** Ankles for toe support, or knees when `knees` is set: [x, y] */
  from?: readonly [number, number];
  knees?: boolean;
  stance?: number;
  foot?: number;
  /** Shoulder height at the bottom */
  low?: number;
  /** How far the hands are behind the shoulders at the bottom */
  behind?: number;
  /** Half distance between the hands */
  width?: number;
  /** Height of the surface under the hands */
  surface?: number;
  /** On the fists or on handles instead of flat palms */
  grip?: boolean;
  /** Exact position of the right wrist, when it is not under the shoulders */
  wrist?: V3;
  pole?: V3;
  neck?: readonly [number, number];
}

/** Top and bottom of any push-up: contacts stay fixed, the body pivots as one piece. */
export function pushup(options: PushupOptions = {}): { top: Pose; bottom: Pose; hands: Reach } {
  const { knees = false, stance = 6, low = 20.5, behind = 13, width = 30, surface = 0, grip = false, neck = [2, -3] } = options;
  const from = options.from ?? (knees ? [-38, 6] : [-78, 17]);
  const toHip = knees ? KNEE_TO_HIP : LEG;
  const pole: V3 = options.pole ?? [-0.5, -0.8, 0.8];
  const lowest = Math.asin((low - from[1]) / (toHip + TRUNK)) / RAD;
  const bottomLine = bodyLine(from, lowest, toHip);
  const handHeight = surface + (grip ? 3 : 3.5);
  const hands: Reach = {
    at: options.wrist ?? [shouldersOf(bottomLine)[0] - behind, handHeight, width],
    pole,
    flat: !grip,
  };
  const legs: Reach = knees ? { at: [from[0] - 40.3, 11, stance] } : { at: [from[0], from[1], stance] };
  const foot = options.foot ?? (knees ? 165 : -78);
  const topLine = bodyLine(from, lockout(from, hands.at, toHip, lowest, grip ? GRIP_ARM : FLAT_ARM), toHip);
  return {
    hands,
    top: { ...topLine, neck: neck[0], arms: hands, legs, foot },
    bottom: { ...bottomLine, neck: neck[1], arms: hands, legs, foot },
  };
}

/** Knees pointing straight ahead over planted feet, however far the trunk leans */
export const kneesAhead = (lean: number, out = 0.12): V3 => [Math.cos(lean * RAD), Math.sin(lean * RAD), out];

/** Same idea for any direction: [forward, up] in the world, plus how far out */
export const worldPole = (lean: number, x: number, y: number, out: number): V3 => {
  const [c, s] = direction(lean);
  return [x * c - y * s, x * s + y * c, out];
};

export const FEET: Reach = { at: [0, ANKLE, 10] };
export const ARMS_DOWN: Angles = { swing: 2, spread: 8, bend: 12 };

/** Upright on both feet */
export const STAND: Pose = { pelvis: [-0.5, 90.8, 0], lean: 1, arms: ARMS_DOWN, legs: FEET };

/** Planted foot with the heel raised (+) or dropped (-) while the toes stay where they were */
export function onToes(degrees: number, [x, z]: readonly [number, number], ground = 0): { at: V3; foot: number } {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return { at: [x + 14.5 - 14.5 * c + 4.8 * s, ground + ANKLE - 4.8 + 14.5 * s + 4.8 * c, z], foot: -degrees };
}

/** Upright with the feet apart: the hips drop so that both legs stay straight */
export const standWide = (arms: Pose['arms'], stance: number, toesOut = 7, bend = 0.6): Pose => ({
  pelvis: [-0.5, ANKLE + Math.sqrt((84 - bend) ** 2 - (stance - 8.5) ** 2), 0],
  lean: 1,
  arms,
  legs: { at: [0, ANKLE, stance], pole: [1, 0, Math.sin(toesOut * RAD)] },
  toesOut,
});

/** Shoulders on the floor, hips raised by `rise` degrees around them */
export function bridge(rise: number, legs: Pose['legs'], foot: Pose['foot'] = 0): Pose {
  const [cx, cy] = direction(rise);
  return {
    pelvis: [-TRUNK + cx * TRUNK, 10 + cy * TRUNK, 0],
    pivot: [-TRUNK, 10, 0],
    lean: -90 - rise,
    neck: 6 + rise,
    arms: { swing: -rise, spread: 14, bend: 3 },
    legs,
    foot,
  };
}

/** On the back, knees bent, feet flat. `top` is the height of the surface. */
export const supine = (top = 0, feet = 42, arms: Pose['arms'] = ARMS_DOWN): Pose => ({
  pelvis: [0, top + 10, 0],
  lean: -90,
  neck: 6,
  arms,
  legs: { at: [feet, ANKLE, top > 0 ? 20 : 11] },
});

/**
 * Face down on the floor, hips flat, chest raised by `lift` degrees and legs by `legs`.
 * Arms: swing 180 - lift sweeps them parallel to the floor, from overhead (spread 0) to along the body (spread 180).
 */
export const prone = (arms: Pose['arms'], lift = 0, legs = 0): Pose => ({
  pelvis: [0, 10.5, 0],
  lean: 90 - lift / 2,
  curve: -lift,
  neck: lift > 0 ? 6 : 0,
  arms,
  legs: { swing: 1 - legs, spread: 3, bend: 2 },
  foot: 62,
});

/** On the back with the lower back flat and the chest raised by `lift` degrees. Legs: swing 90 = vertical thighs. */
export const onBack = (lift: number, arms: Pose['arms'], legs: Pose['legs'], foot: Pose['foot'] = 30): Pose => ({
  pelvis: [0, 10, 0],
  lean: -90 + lift / 2,
  curve: lift,
  neck: 6,
  arms,
  legs,
  foot,
});

/** Hands under the shoulders, knees under the hips */
export const KNEELING_LEG: Angles = { swing: 81, bend: 90 };
export const ALL_FOURS: Pose = {
  pelvis: [0, 49, 0],
  lean: 81,
  neck: -6,
  arms: { at: [44.5, 3.5, 17], flat: true, fingers: [1, 0, 0] },
  legs: KNEELING_LEG,
  foot: 74,
};

/** Hanging from a bar, arms long */
export const hang = (bar: number, width: number, change: Partial<Pose> = {}): Pose => ({
  pelvis: [-3, bar - 105, 0],
  lean: 0,
  neck: -4,
  arms: { at: [0, bar, width], pole: [0.2, -1, 0.6] },
  legs: { swing: 5, bend: 9, spread: 1 },
  foot: 38,
  ...change,
});

/** Position of each side after k short steps out of n, right side first: they never drift more than one step apart */
export const stagger = (k: number, n: number): { R: number; L: number } => ({
  R: Math.min(n, k % 2 === 1 ? k : Math.max(0, k - 1)),
  L: Math.min(n, k % 2 === 0 ? k : k - 1),
});

/** Walking on the spot, as on a treadmill: two poses per step, right foot first */
export function walk(base: Pose, steps: number, stride = 17, lift = 10, stance = 8): Pose[] {
  const poses: Pose[] = [];
  const [x, y] = base.pelvis;
  const pair = (side: Side, moving: V3, standing: V3, feet: readonly [number, number]): Pick<Pose, 'legs' | 'foot'> => {
    const other: V3 = [standing[0], standing[1], -standing[2]];
    return side === 'R'
      ? { legs: { R: { at: moving }, L: { at: other } }, foot: { R: feet[0], L: feet[1] } }
      : { legs: { R: { at: standing }, L: { at: [moving[0], moving[1], -moving[2]] } }, foot: { R: feet[1], L: feet[0] } };
  };
  for (let i = 0; i < steps; i++) {
    const side: Side = i % 2 === 0 ? 'R' : 'L';
    poses.push({ ...base, pelvis: [x, y, 0], ...pair(side, [3, ANKLE + lift, stance], [0, ANKLE, stance], [-16, 0]) });
    poses.push({ ...base, pelvis: [x, y - 2.5, 0], ...pair(side, [stride, 8, stance], [-stride, 12, stance], [10, -32]) });
  }
  return poses;
}

/** Sitting on the floor, legs straight in front */
export const SIT: Pose = { pelvis: [0, 11, 0], lean: -3, arms: ARMS_DOWN, legs: { at: [83, 10, 9] }, foot: 78 };

/** Upright on both knees */
export const KNEEL: Pose = { pelvis: [0, 49.5, 0], lean: 0, arms: ARMS_DOWN, legs: { at: [-40.5, 8, 10] }, foot: 168 };

/** Hips back, flat back. Arms hang vertically when their swing equals the lean. */
export const hinge = (pelvis: readonly [number, number], lean: number, arms: Pose['arms'], stance = 10): Pose => ({
  pelvis: [pelvis[0], pelvis[1], 0],
  lean,
  neck: -lean * 0.24,
  arms,
  legs: { at: [0, ANKLE, stance], pole: kneesAhead(lean) },
});

/* ---------- Equipment ---------- */

export const bench = (from: number, to: number, top = 44): Gear[] => [
  { kind: 'pad', from: [from, top - 3.6, 0], to: [to, top - 3.6, 0], half: 14 },
  ...[from + 8, to - 8].map((x): Gear => ({ kind: 'rod', from: [x, top - 8, 0], to: [x, 2, 0], r: 2.2 })),
];

/** Seat between two x positions; the backrest stands on the `back` side */
export function chair(from: number, to: number, back: 'from' | 'to' | 'none' = 'from', top = 45): Gear[] {
  const items: Gear[] = [{ kind: 'box', min: [from, top - 4, -20], max: [to, top, 20] }];
  for (const x of [from + 3, to - 3])
    for (const z of [-17, 17]) items.push({ kind: 'rod', from: [x, top - 5, z], to: [x, 1, z], r: 1.5 });
  if (back !== 'none') {
    const x = back === 'from' ? from - 1.5 : to + 1.5;
    items.push({ kind: 'box', min: [x - 1.5, top + 8, -20], max: [x + 1.5, top + 44, 20] });
  }
  return items;
}

export const wall = (x: number, height = 178): Gear => ({ kind: 'box', min: [x, 0, -58], max: [x + 5, height, 58] });

export const pullupBar = (x: number, y: number, halfWidth = 46): Gear[] => [
  { kind: 'rod', from: [x, y, -halfWidth], to: [x, y, halfWidth], held: true },
  ...[-halfWidth, halfWidth].map((z): Gear => ({ kind: 'rod', from: [x, y, z * 0.94], to: [x, y + 12, z * 0.94], r: 1.3 })),
];

export const dipBars = (top: number, halfGap: number): Gear[] =>
  [-halfGap, halfGap].flatMap((z): Gear[] => [
    { kind: 'rod', from: [-42, top, z], to: [42, top, z], r: 1.9 },
    { kind: 'rod', from: [-36, top, z], to: [-36, 1, z], r: 1.5 },
    { kind: 'rod', from: [36, top, z], to: [36, 1, z], r: 1.5 },
  ]);

/** Cable column with its pulley and the cable running to the hands */
export const cableStation = (x: number, height: number, to: 'hands' | 'gripR' | 'gripL' = 'hands', z = 0): Gear[] => [
  { kind: 'rod', from: [x, 1, z], to: [x, 208, z], r: 3.4 },
  { kind: 'cable', through: [[x, height, z], to] },
];

/* ---------- Common mistakes ---------- */

const mapPair = (pair: Pose['arms'], change: (limb: Limb) => Limb): Pose['arms'] =>
  typeof pair === 'object' && 'L' in pair ? { L: change(pair.L), R: change(pair.R) } : change(pair as Limb);

const mapReach = (pair: Pose['arms'], change: (reach: Reach) => Reach): Pose['arms'] =>
  mapPair(pair, (limb) => ('at' in limb ? change(limb) : limb));
const mapAngles = (pair: Pose['arms'], change: (angles: Angles) => Angles): Pose['arms'] =>
  mapPair(pair, (limb) => ('at' in limb ? limb : change(limb)));

type Options = { mistake?: 0 | 1 | 2; view?: ViewName; joint?: JointName };

/** Elbows out at 90 degrees; `shift` moves the hands where that usually puts them */
export const flare = ({ mistake = 0, view = 'third', joint = 'elbowR' }: Options = {}, shift: V3 = [14, 0, 8]): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({
    ...pose,
    arms: mapReach(pose.arms, (reach) => ({
      ...reach,
      at: [reach.at[0] + shift[0], reach.at[1] + shift[1], reach.at[2] + Math.sign(reach.at[2] || 1) * shift[2]],
      pole: [-0.35, 0.1, 1],
    })),
  }),
});

/** Hips drop below the line while shoulders and feet stay where they are */
export const sag = ({ mistake = 0, view = 'side', joint = 'pelvis' }: Options = {}, depth = 10): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({
    ...pose,
    pelvis: [pose.pelvis[0], pose.pelvis[1] - depth, pose.pelvis[2]],
    lean: pose.lean - depth * 1.2,
    curve: (pose.curve ?? 0) - depth * 2.2,
    neck: -8,
  }),
});

/** Hips pushed up and back */
export const pike = (options: Options = {}, height = 14): Fault => sag({ joint: 'pelvis', ...options }, -height);

export const shrugged = ({ mistake = 0, view = 'front', joint = 'shoulderR' }: Options = {}, height = 7): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({ ...pose, shrug: (pose.shrug ?? 0) + height, neck: (pose.neck ?? 0) - 6 }),
});

export const rounded = ({ mistake = 0, view = 'side', joint = 'waist' }: Options = {}, degrees = 52): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({ ...pose, curve: (pose.curve ?? 0) + degrees, neck: (pose.neck ?? 0) + 12 }),
});

export const arched = ({ mistake = 0, view = 'side', joint = 'waist' }: Options = {}, degrees = 44): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({ ...pose, curve: (pose.curve ?? 0) - degrees }),
});

/** Lying on the back: the waist lifts off the floor while hands and feet stay at the same height */
export const backOff = ({ mistake = 0, view = 'side', joint = 'waist' }: Options = {}, degrees = 46): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose, effort) => {
    const arch = degrees * effort;
    const shift = (by: number) => (angles: Angles): Angles => ({ ...angles, swing: angles.swing + by });
    return {
      ...pose,
      curve: (pose.curve ?? 0) - arch,
      neck: (pose.neck ?? 0) + arch / 2,
      arms: mapAngles(pose.arms, shift(-arch / 2)),
      legs: mapAngles(pose.legs, shift(arch / 2)),
    };
  },
});

/** Knees collapse inward over planted feet */
export const kneesIn = ({ mistake = 0, view = 'front', joint = 'kneeR' }: Options = {}, amount = 1.3): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({ ...pose, legs: mapReach(pose.legs, (reach) => ({ ...reach, pole: [1, 0, -amount] })) }),
});

export const heelsUp = ({ mistake = 0, view = 'side', joint = 'ankleR' }: Options = {}): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose, effort) => ({
    ...pose,
    pelvis: [pose.pelvis[0] + 6 * effort, pose.pelvis[1], pose.pelvis[2]],
    foot: -32 * effort,
    legs: mapReach(pose.legs, (reach) => ({ ...reach, at: [reach.at[0], reach.at[1] + 8 * effort, reach.at[2]] })),
  }),
});

/** Head thrown forward (+) or back (-) */
export const headOff = ({ mistake = 0, view = 'side', joint = 'head' }: Options = {}, degrees = 36): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({ ...pose, neck: (pose.neck ?? 0) + degrees }),
});

/** Uses the whole body to throw the weight */
export const bodySwing = ({ mistake = 0, view = 'side', joint = 'pelvis' }: Options = {}, arms = 34): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose, effort) => ({
    ...pose,
    pelvis: [pose.pelvis[0] + 9 * effort, pose.pelvis[1] - 0.8 * effort, pose.pelvis[2]],
    lean: pose.lean - 19 * effort,
    curve: (pose.curve ?? 0) - 14 * effort,
    arms: mapAngles(pose.arms, (angles) => ({ ...angles, swing: angles.swing + arms * effort })),
  }),
});

/** Changes the free arms: elbows drifting, arms too wide... */
export const armsOff = ({ mistake = 0, view = 'side', joint = 'elbowR' }: Options, change: Partial<Angles>): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({
    ...pose,
    arms: mapAngles(pose.arms, (angles) => ({
      swing: angles.swing + (change.swing ?? 0),
      spread: (angles.spread ?? 0) + (change.spread ?? 0),
      turn: (angles.turn ?? 0) + (change.turn ?? 0),
      bend: Math.max(0, (angles.bend ?? 0) + (change.bend ?? 0)),
    })),
  }),
});

/** Same, for free legs */
export const legsOff = ({ mistake = 0, view = 'side', joint = 'kneeR' }: Options, change: Partial<Angles>): Fault => ({
  mistake,
  view,
  joint,
  apply: (pose) => ({
    ...pose,
    legs: mapAngles(pose.legs, (angles) => ({
      swing: angles.swing + (change.swing ?? 0),
      spread: (angles.spread ?? 0) + (change.spread ?? 0),
      turn: (angles.turn ?? 0) + (change.turn ?? 0),
      bend: Math.max(0, (angles.bend ?? 0) + (change.bend ?? 0)),
    })),
  }),
});

/** Drifts toward a wrong pose as the effort grows */
export const toward = (options: Required<Options>, wrong: Pose): Fault => ({
  ...options,
  apply: (pose, effort) => mixPose(pose, wrong, Math.min(1, effort * 1.1)),
});

/** Anything specific to one exercise */
export const fault = (options: Required<Options>, apply: Fault['apply']): Fault => ({ ...options, apply });
