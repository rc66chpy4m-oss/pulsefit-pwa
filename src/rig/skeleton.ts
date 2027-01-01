import type { Angles, JointName, Limb, Pair, Pose, Reach, Side, V3 } from './types';
import { RAD, add, clamp, cross, len, mix, mix3, mul, offset, perpendicular, rotateToward, sub, unit } from './vec';

/** Segment lengths in centimeters. They never change: limbs cannot stretch. */
export const BONES = {
  lowerSpine: 22,
  upperSpine: 27,
  neckToHead: 18,
  shoulderHalf: 17,
  hipHalf: 8.5,
  upperArm: 29,
  forearm: 25,
  hand: 7,
  thigh: 43,
  shin: 41,
} as const;

/** Ankle height when the foot is flat on the floor */
export const ANKLE = 7;

export interface Frame {
  front: V3;
  up: V3;
  right: V3;
}

export interface LimbState {
  side: Side;
  /** Unit vectors along the upper and lower segments */
  upper: V3;
  lower: V3;
  /** Side of the upper segment the joint folds toward (biceps side, hamstring side) */
  fold: V3;
  /** Distance between a fixed target and the hand or foot. 0 unless the target is out of reach. */
  miss: number;
  /** Flexion of the elbow or knee in degrees */
  bend: number;
}

export interface Skeleton {
  joints: Record<JointName, V3>;
  chest: Frame;
  hips: Frame;
  headUp: V3;
  headFront: V3;
  arms: Record<Side, LimbState & { flat: boolean; handDir: V3 }>;
  legs: Record<Side, LimbState & { heel: V3; toe: V3; shinFront: V3; footSide: V3 }>;
}

const isReach = (limb: Limb): limb is Reach => 'at' in limb;
const isPair = <T,>(value: Pair<T>): value is { L: T; R: T } =>
  typeof value === 'object' && value !== null && 'L' in value && 'R' in value;
export const pick = <T,>(value: Pair<T>, side: Side): T => (isPair(value) ? value[side] : value);

function bodyFrame(pose: Pose): Frame {
  // Local axes, then roll, side bend, pitch and heading
  let front: V3 = [1, 0, 0];
  let up: V3 = [0, 1, 0];
  let right: V3 = [0, 0, 1];
  const roll = pose.roll ?? 0;
  [front, right] = [rotateToward(front, right, roll), rotateToward(right, mul(front, -1), roll)];
  const tilt = pose.tilt ?? 0;
  [up, right] = [rotateToward(up, right, tilt), rotateToward(right, mul(up, -1), tilt)];

  const pitch = (v: V3): V3 => {
    const c = Math.cos(pose.lean * RAD);
    const s = Math.sin(pose.lean * RAD);
    return [v[0] * c + v[1] * s, -v[0] * s + v[1] * c, v[2]];
  };
  const heading = (v: V3): V3 => {
    const c = Math.cos((pose.turn ?? 0) * RAD);
    const s = Math.sin((pose.turn ?? 0) * RAD);
    return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  };
  front = heading(pitch(front));
  up = heading(pitch(up));
  right = heading(pitch(right));
  return { front, up, right };
}

const flex = (frame: Frame, degrees: number): Frame => ({
  front: rotateToward(frame.front, mul(frame.up, -1), degrees),
  up: rotateToward(frame.up, frame.front, degrees),
  right: frame.right,
});

interface Solved {
  upper: V3;
  lower: V3;
  fold: V3;
  mid: V3;
  end: V3;
  miss: number;
}

/** Places elbow or knee so the limb ends exactly on the target, with both segments at full length. */
function reachTarget(root: V3, target: V3, pole: V3, l1: number, l2: number): Solved {
  const toTarget = sub(target, root);
  const wanted = len(toTarget);
  const axis = unit(toTarget, [0, -1, 0]);
  const distance = clamp(wanted, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = perpendicular(pole, axis, [0, 0, 1]);
  const mid = offset(root, axis, along, side, height, side, 0);
  const end = offset(root, axis, distance, side, 0, side, 0);
  const upper = unit(sub(mid, root));
  const lower = unit(sub(end, mid));
  return { upper, lower, fold: perpendicular(lower, upper, mul(side, -1)), mid, end, miss: Math.abs(wanted - distance) };
}

function swingLimb(root: V3, angles: Angles, frame: Frame, sign: number, foldSign: number, l1: number, l2: number): Solved {
  const s = angles.swing * RAD;
  const a = (angles.spread ?? 0) * RAD;
  const upper = unit(
    offset(
      mul(frame.front, Math.sin(s) * Math.cos(a)),
      frame.up, -Math.cos(s) * Math.cos(a),
      frame.right, sign * Math.sin(a),
      frame.up, 0
    )
  );
  // Elbows fold forward, knees fold backward
  const straightFold = offset(mul(frame.front, Math.cos(s) * foldSign), frame.up, Math.sin(s) * foldSign, frame.up, 0, frame.up, 0);
  const fold = rotateToward(straightFold, mul(cross(upper, straightFold), sign), angles.turn ?? 0);
  const lower = unit(rotateToward(upper, fold, angles.bend ?? 0));
  const mid = add(root, mul(upper, l1));
  return { upper, lower, fold, mid, end: add(mid, mul(lower, l2)), miss: 0 };
}

const inFrame = (frame: Frame, v: V3, sign: number): V3 =>
  offset(mul(frame.front, v[0]), frame.up, v[1], frame.right, v[2] * sign, frame.up, 0);

const flipped = (v: V3): V3 => [v[0], v[1], -v[2]];

/** World position of a fixed hand or foot */
function targetOf(reach: Reach, sign: number, shared: boolean, neck: V3, chest: Frame, pelvis: V3, hips: Frame, ankle: V3 = pelvis): V3 {
  if (reach.on === 'chest') return add(neck, inFrame(chest, reach.at, sign));
  if (reach.on === 'hips') return add(pelvis, inFrame(hips, reach.at, sign));
  if (reach.on === 'ankle') return add(ankle, [reach.at[0], reach.at[1], reach.at[2] * sign]);
  return shared && sign < 0 ? flipped(reach.at) : reach.at;
}

const flexion = (upper: V3, lower: V3): number =>
  Math.acos(clamp(upper[0] * lower[0] + upper[1] * lower[1] + upper[2] * lower[2], -1, 1)) / RAD;

const ELBOW_POLE: V3 = [-0.3, -0.7, 0.65];
const KNEE_POLE: V3 = [1, 0, 0.12];

export function solvePose(pose: Pose): Skeleton {
  const body = bodyFrame(pose);
  const curve = pose.curve ?? 0;
  const hips = flex(body, -curve / 2);
  const ribs = flex(body, curve / 2);
  const twist = pose.twist ?? 0;
  const chest: Frame = {
    up: ribs.up,
    front: rotateToward(ribs.front, ribs.right, twist),
    right: rotateToward(ribs.right, mul(ribs.front, -1), twist),
  };

  const pelvis = pose.pelvis;
  const waist = add(pelvis, mul(hips.up, BONES.lowerSpine));
  const neck = add(waist, mul(chest.up, BONES.upperSpine));
  const headUp = rotateToward(chest.up, chest.front, pose.neck ?? 0);
  const headFront = rotateToward(chest.front, mul(chest.up, -1), pose.neck ?? 0);
  const head = add(neck, mul(headUp, BONES.neckToHead));
  const shoulderBase = offset(neck, chest.up, -4 + (pose.shrug ?? 0), chest.front, pose.protract ?? 0, chest.up, 0);

  const joints = { head, neck, waist, pelvis } as Record<JointName, V3>;
  const arms = {} as Skeleton['arms'];
  const legs = {} as Skeleton['legs'];

  for (const side of ['L', 'R'] as const) {
    const sign = side === 'R' ? 1 : -1;

    const leg = pick(pose.legs, side);
    const hip = add(pelvis, mul(hips.right, sign * BONES.hipHalf));
    const planted = isReach(leg);
    const l = planted
      ? reachTarget(
          hip,
          targetOf(leg, sign, !isPair(pose.legs), neck, chest, pelvis, hips),
          inFrame(hips, leg.pole ?? KNEE_POLE, sign),
          BONES.thigh,
          BONES.shin
        )
      : swingLimb(hip, leg, hips, sign, -1, BONES.thigh, BONES.shin);

    const arm = pick(pose.arms, side);
    const shoulder = add(shoulderBase, mul(chest.right, sign * BONES.shoulderHalf));
    const flat = isReach(arm) && Boolean(arm.flat);
    const armLower = flat ? BONES.forearm : BONES.forearm + BONES.hand;
    const a = isReach(arm)
      ? reachTarget(
          shoulder,
          targetOf(arm, sign, !isPair(pose.arms), neck, chest, pelvis, hips, l.end),
          inFrame(chest, arm.pole ?? ELBOW_POLE, sign),
          BONES.upperArm,
          armLower
        )
      : swingLimb(shoulder, arm, chest, sign, 1, BONES.upperArm, armLower);
    const wrist = add(a.mid, mul(a.lower, BONES.forearm));
    // Flat hands point the way the head points, flattened on the surface
    const fingers = isReach(arm) ? arm.fingers : undefined;
    const handDir = !flat
      ? a.lower
      : fingers
        ? unit(sign < 0 && !isPair(pose.arms) ? flipped(fingers) : fingers)
        : unit([chest.up[0], 0, chest.up[2]], body.front);
    joints[`shoulder${side}`] = shoulder;
    joints[`elbow${side}`] = a.mid;
    joints[`wrist${side}`] = wrist;
    joints[`grip${side}`] = add(wrist, mul(handDir, BONES.hand));
    arms[side] = { side, upper: a.upper, lower: a.lower, fold: a.fold, miss: a.miss, bend: flexion(a.upper, a.lower), flat, handDir };

    // Front of the shin: where the toes point when the ankle is at 90 degrees
    const shinFront = unit(sub(mul(l.upper, Math.sin(flexion(l.upper, l.lower) * RAD)), mul(l.fold, Math.cos(flexion(l.upper, l.lower) * RAD))));
    const footAngle = pick(pose.foot ?? 0, side);
    let toeDir: V3;
    let soleUp: V3;
    if (planted) {
      const yaw = ((pose.turn ?? 0) + sign * (pose.toesOut ?? 7)) * RAD;
      const ahead: V3 = [Math.cos(yaw), 0, Math.sin(yaw)];
      toeDir = rotateToward(ahead, [0, 1, 0], footAngle);
      soleUp = rotateToward([0, 1, 0], mul(ahead, -1), footAngle);
    } else {
      toeDir = rotateToward(shinFront, l.lower, footAngle);
      soleUp = rotateToward(mul(l.lower, -1), shinFront, footAngle);
    }
    joints[`hip${side}`] = hip;
    joints[`knee${side}`] = l.mid;
    joints[`ankle${side}`] = l.end;
    const heel = offset(l.end, toeDir, -4.5, soleUp, -3.6, soleUp, 0);
    const toe = offset(l.end, toeDir, 14.5, soleUp, -4.8, soleUp, 0);
    joints[`toe${side}`] = toe;
    legs[side] = { side, upper: l.upper, lower: l.lower, fold: l.fold, miss: l.miss, bend: flexion(l.upper, l.lower), heel, toe, shinFront, footSide: cross(toeDir, soleUp) };
  }

  return { joints, chest, hips, headUp, headFront, arms, legs };
}

/* ---------- Other side ---------- */

function swapSides(pair: Pair<Limb>): Pair<Limb> {
  if (!isPair(pair)) return pair;
  // Positions given for one side are absolute; those relative to the trunk already point outward
  const flip = (limb: Limb): Limb =>
    isReach(limb)
      ? { ...limb, at: limb.on ? limb.at : flipped(limb.at), fingers: limb.fingers && flipped(limb.fingers) }
      : limb;
  return { L: flip(pair.R), R: flip(pair.L) };
}

/** Same pose done with the other side */
export function mirrorPose(pose: Pose): Pose {
  const foot = pose.foot ?? 0;
  return {
    ...pose,
    pelvis: flipped(pose.pelvis),
    tilt: -(pose.tilt ?? 0),
    turn: -(pose.turn ?? 0),
    roll: -(pose.roll ?? 0),
    twist: -(pose.twist ?? 0),
    arms: swapSides(pose.arms),
    legs: swapSides(pose.legs),
    foot: isPair(foot) ? { L: foot.R, R: foot.L } : foot,
  };
}

/* ---------- Blending key poses ---------- */

function mixLimb(a: Limb, b: Limb, t: number, fallbackPole: V3): Limb {
  if (isReach(a) && isReach(b)) {
    if (a.on !== b.on) throw new Error('A fixed hand or foot cannot change its reference within a movement');
    return {
      ...a,
      at: mix3(a.at, b.at, t),
      pole: mix3(a.pole ?? fallbackPole, b.pole ?? fallbackPole, t),
      fingers: a.fingers && b.fingers ? mix3(a.fingers, b.fingers, t) : a.fingers,
    };
  }
  if (!isReach(a) && !isReach(b)) {
    return {
      swing: mix(a.swing, b.swing, t),
      spread: mix(a.spread ?? 0, b.spread ?? 0, t),
      turn: mix(a.turn ?? 0, b.turn ?? 0, t),
      bend: mix(a.bend ?? 0, b.bend ?? 0, t),
    };
  }
  throw new Error('A limb cannot switch between a fixed target and free angles within a movement');
}

/** Limb of one side in absolute terms: a shared target is written for the right side */
function limbOf(pair: Pair<Limb>, side: Side): Limb {
  const limb = pick(pair, side);
  if (side === 'R' || isPair(pair) || !isReach(limb)) return limb;
  return { ...limb, at: limb.on ? limb.at : flipped(limb.at), fingers: limb.fingers && flipped(limb.fingers) };
}

function mixLimbs(a: Pair<Limb>, b: Pair<Limb>, t: number, fallbackPole: V3): Pair<Limb> {
  if (!isPair(a) && !isPair(b)) return mixLimb(a, b, t, fallbackPole);
  return {
    L: mixLimb(limbOf(a, 'L'), limbOf(b, 'L'), t, fallbackPole),
    R: mixLimb(limbOf(a, 'R'), limbOf(b, 'R'), t, fallbackPole),
  };
}

function mixFeet(a: Pair<number>, b: Pair<number>, t: number): Pair<number> {
  if (!isPair(a) && !isPair(b)) return mix(a, b, t);
  return { L: mix(pick(a, 'L'), pick(b, 'L'), t), R: mix(pick(a, 'R'), pick(b, 'R'), t) };
}

/** Hips travel in a straight line, or on an arc when the body rotates around a fixed point. */
function mixPelvis(a: Pose, b: Pose, t: number): V3 {
  const pivot = a.pivot;
  if (!pivot) return mix3(a.pelvis, b.pelvis, t);
  const from = sub(a.pelvis, pivot);
  const to = sub(b.pelvis, pivot);
  const angle = mix(Math.atan2(from[1], from[0]), Math.atan2(to[1], to[0]), t);
  const radius = mix(Math.hypot(from[0], from[1]), Math.hypot(to[0], to[1]), t);
  return [pivot[0] + Math.cos(angle) * radius, pivot[1] + Math.sin(angle) * radius, mix(a.pelvis[2], b.pelvis[2], t)];
}

/** Blends what drives the body (angles, hand and foot targets), never joint positions. */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const number = (key: 'tilt' | 'turn' | 'roll' | 'curve' | 'twist' | 'neck' | 'shrug' | 'protract') => mix(a[key] ?? 0, b[key] ?? 0, t);
  return {
    pelvis: mixPelvis(a, b, t),
    pivot: a.pivot,
    lean: mix(a.lean, b.lean, t),
    tilt: number('tilt'),
    turn: number('turn'),
    roll: number('roll'),
    toesOut: mix(a.toesOut ?? 7, b.toesOut ?? 7, t),
    curve: number('curve'),
    twist: number('twist'),
    neck: number('neck'),
    shrug: number('shrug'),
    protract: number('protract'),
    arms: mixLimbs(a.arms, b.arms, t, ELBOW_POLE),
    legs: mixLimbs(a.legs, b.legs, t, KNEE_POLE),
    foot: mixFeet(a.foot ?? 0, b.foot ?? 0, t),
  };
}
