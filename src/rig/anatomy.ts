import type { MuscleZone } from '../types';
import type { LimbState, Skeleton } from './skeleton';
import { BONES } from './skeleton';
import type { Side, V3 } from './types';
import { add, mul, offset } from './vec';

export interface Ball {
  at: V3;
  r: number;
}

/** A filled silhouette: each list of balls becomes one smooth hull */
export type Solid = Ball[][];

export type HostId = 'torso' | 'armL' | 'armR' | 'legL' | 'legR';

export interface MuscleShape {
  host: HostId;
  solid: Ball[];
  /** Outward direction: the muscle fades when it faces away from the viewer */
  normal: V3;
}

const ball = (at: V3, r: number): Ball => ({ at, r });
const along = (from: V3, direction: V3, distance: number): V3 => add(from, mul(direction, distance));

/* ---------- Body ---------- */

/** `breath` is 0..1: the rib cage opens slightly, which keeps static holds alive */
export function torsoSolid(s: Skeleton, breath: number): Solid {
  const { chest, joints } = s;
  const ribs = offset(joints.waist, chest.up, 14, chest.front, breath * 0.7, chest.front, 0);
  const swell = breath * 0.55;
  const collar = along(joints.neck, chest.up, -5);
  const pair = (origin: V3, half: number, r: number) =>
    [1, -1].map((sign) => ball(along(origin, chest.right, sign * half), r));
  return [
    [...pair(ribs, 7.5, 10 + swell), ...pair(collar, 13.5, 6.2)],
    [...pair(ribs, 7, 9.8 + swell), ball(joints.waist, 10), ball(along(joints.waist, s.hips.up, -8), 9.6)],
  ];
}

export function shortsSolid(s: Skeleton): Solid {
  const { hips, joints } = s;
  const top = along(joints.pelvis, hips.up, 9);
  const pair = (origin: V3, half: number, r: number) =>
    [1, -1].map((sign) => ball(along(origin, hips.right, sign * half), r));
  return [[...pair(top, 3.4, 9.7), ...pair(joints.pelvis, 6, 10)]];
}

export function headSolid(s: Skeleton): Solid {
  const { joints, headUp, headFront } = s;
  return [
    [ball(along(joints.neck, s.chest.up, -2), 5), ball(along(joints.head, headUp, -7), 4.6)],
    [
      ball(offset(joints.head, headUp, 0.4, headFront, 1.8, headFront, 0), 8.2),
      ball(offset(joints.head, headUp, -4.8, headFront, 3, headFront, 0), 6.2),
    ],
  ];
}

/** Covers the face from behind and frames it from the front, so the heading is always readable */
export const hairBall = (s: Skeleton): Ball =>
  ball(offset(s.joints.head, s.headUp, 2.2, s.headFront, -0.9, s.headFront, 0), 9.5);

export function armSolid(s: Skeleton, side: Side): Solid {
  const j = s.joints;
  const arm = s.arms[side];
  const elbow = j[`elbow${side}`];
  const wrist = j[`wrist${side}`];
  const belly = offset(elbow, arm.lower, BONES.forearm * 0.28, arm.fold, 0.5, arm.fold, 0);
  const hand = arm.flat
    ? [ball(wrist, 2.7), ball(along(wrist, arm.handDir, 8.5), 2)]
    : [ball(wrist, 2.7), ball(along(wrist, arm.lower, 5.6), 3.3)];
  return [
    [ball(j[`shoulder${side}`], 6.3), ball(along(j[`shoulder${side}`], arm.upper, 13), 4.9), ball(elbow, 3.9)],
    [ball(elbow, 3.9), ball(belly, 4.3), ball(wrist, 2.7)],
    hand,
  ];
}

export function legSolid(s: Skeleton, side: Side): Solid {
  const j = s.joints;
  const leg = s.legs[side];
  const knee = j[`knee${side}`];
  const ankle = j[`ankle${side}`];
  const calf = offset(knee, leg.lower, BONES.shin * 0.3, leg.shinFront, -1.6, leg.shinFront, 0);
  return [
    [ball(j[`hip${side}`], 9), ball(along(j[`hip${side}`], leg.upper, 20), 7.9), ball(knee, 5.8)],
    [ball(knee, 5.6), ball(calf, 5.7), ball(ankle, 3.4)],
    [
      ball(ankle, 3.5),
      ball(leg.heel, 3.3),
      ball(along(leg.toe, leg.footSide, 2.4), 2.3),
      ball(along(leg.toe, leg.footSide, -2.4), 2.3),
    ],
  ];
}

export function shortLegSolid(s: Skeleton, side: Side): Solid {
  const hip = s.joints[`hip${side}`];
  const { upper } = s.legs[side];
  return [[ball(hip, 9.5), ball(along(hip, upper, 19), 8.6)]];
}

/* ---------- Muscles ---------- */

/** Strip along a limb segment, shifted toward one of its faces */
function strip(from: V3, limb: LimbState, direction: V3, length: number, a: number, b: number, side: V3, shift: number, ra: number, rb: number): Ball[] {
  return [
    ball(offset(from, direction, length * a, side, shift, limb.fold, 0), ra),
    ball(offset(from, direction, length * b, side, shift, limb.fold, 0), rb),
  ];
}

const SIDES: readonly Side[] = ['L', 'R'];
const signOf = (side: Side): number => (side === 'R' ? 1 : -1);
const bothSides = (build: (side: Side, sign: number) => MuscleShape): MuscleShape[] =>
  SIDES.map((side) => build(side, signOf(side)));

/** Shapes of a muscle group on the current pose. `swell` is 0..1. */
export function muscleShapes(zone: MuscleZone, s: Skeleton, swell: number): MuscleShape[] {
  const { joints: j, chest, hips } = s;
  const grow = 1 + swell * 0.1;
  const ribs = along(j.waist, chest.up, 14);
  const back = mul(chest.front, -1);

  switch (zone) {
    case 'chest':
      return bothSides((_, sign) => ({
        host: 'torso',
        normal: chest.front,
        solid: [
          ball(offset(ribs, chest.front, 6, chest.up, 2.5, chest.right, sign * 4.2), 4.8 * grow),
          ball(offset(ribs, chest.front, 4.4, chest.up, 6, chest.right, sign * 13), 3.6 * grow),
        ],
      }));
    case 'upper_back':
      return bothSides((_, sign) => ({
        host: 'torso',
        normal: back,
        solid: [
          ball(offset(j.neck, back, 3.6, chest.up, -5, chest.right, sign * 3), 3.4 * grow),
          ball(offset(ribs, back, 6, chest.up, 3, chest.right, sign * 9), 4 * grow),
        ],
      }));
    case 'lats':
      return bothSides((_, sign) => ({
        host: 'torso',
        normal: offset(mul(back, 0.7), chest.right, sign * 0.7, back, 0, back, 0),
        solid: [
          ball(offset(ribs, back, 4, chest.up, 3, chest.right, sign * 11), 5 * grow),
          ball(offset(j.waist, back, 5.4, chest.up, -2, chest.right, sign * 5), 3.2 * grow),
        ],
      }));
    case 'lower_back':
      return bothSides((_, sign) => ({
        host: 'torso',
        normal: mul(hips.front, -1),
        solid: [
          ball(offset(j.waist, hips.front, -6.4, hips.up, 3, hips.right, sign * 3), 3 * grow),
          ball(offset(j.pelvis, hips.front, -6.4, hips.up, 9, hips.right, sign * 3), 3 * grow),
        ],
      }));
    case 'core':
      return [
        {
          host: 'torso',
          normal: hips.front,
          solid: [
            ball(offset(j.waist, chest.front, 5.6, chest.up, 5, chest.right, 0), 4.4 * grow),
            ball(offset(j.pelvis, hips.front, 5.8, hips.up, 8, hips.right, 0), 3.8 * grow),
          ],
        },
      ];
    case 'obliques':
      return bothSides((_, sign) => ({
        host: 'torso',
        normal: mul(hips.right, sign),
        solid: [
          ball(offset(j.waist, chest.front, 2, chest.up, 5, chest.right, sign * 7.4), 3.2 * grow),
          ball(offset(j.pelvis, hips.front, 3, hips.up, 9, hips.right, sign * 7), 3 * grow),
        ],
      }));
    case 'shoulders':
      return bothSides((side, sign) => ({
        host: `arm${side}`,
        normal: mul(chest.right, sign),
        solid: [
          ball(offset(j[`shoulder${side}`], chest.right, sign * 1, chest.up, 0.8, chest.up, 0), 5 * grow),
          ball(along(j[`shoulder${side}`], s.arms[side].upper, 8), 3.6 * grow),
        ],
      }));
    case 'biceps':
      return bothSides((side) => {
        const arm = s.arms[side];
        return {
          host: `arm${side}`,
          normal: arm.fold,
          solid: strip(j[`shoulder${side}`], arm, arm.upper, BONES.upperArm, 0.36, 0.8, arm.fold, 1.5, 3.4 * grow, 2.6 * grow),
        };
      });
    case 'triceps':
      return bothSides((side) => {
        const arm = s.arms[side];
        return {
          host: `arm${side}`,
          normal: mul(arm.fold, -1),
          solid: strip(j[`shoulder${side}`], arm, arm.upper, BONES.upperArm, 0.26, 0.78, mul(arm.fold, -1), 1.6, 3.5 * grow, 2.5 * grow),
        };
      });
    case 'forearms':
      return bothSides((side) => {
        const arm = s.arms[side];
        return {
          host: `arm${side}`,
          normal: [0, 0, 0],
          solid: strip(j[`elbow${side}`], arm, arm.lower, BONES.forearm, 0.14, 0.72, arm.fold, 0.4, 3.3 * grow, 2.1 * grow),
        };
      });
    case 'wrists':
      return bothSides((side) => ({ host: `arm${side}`, normal: [0, 0, 0], solid: [ball(j[`wrist${side}`], 3.2)] }));
    case 'glutes':
      return bothSides((side, sign) => ({
        host: `leg${side}`,
        normal: offset(mul(hips.front, -0.9), hips.right, sign * 0.4, hips.up, 0, hips.up, 0),
        solid: [
          ball(offset(j[`hip${side}`], hips.front, -3.6, hips.up, 2.5, hips.up, 0), 5.2 * grow),
          ball(offset(j[`hip${side}`], hips.front, -3.6, s.legs[side].upper, 4, hips.up, 0), 4.6 * grow),
        ],
      }));
    case 'hips':
      return bothSides((side) => ({
        host: `leg${side}`,
        normal: hips.front,
        solid: [
          ball(offset(j[`hip${side}`], hips.front, 4.2, hips.up, 4, hips.up, 0), 3.4 * grow),
          ball(offset(j[`hip${side}`], s.legs[side].fold, -3.6, s.legs[side].upper, 10, hips.up, 0), 3.2 * grow),
        ],
      }));
    case 'quads':
      return bothSides((side) => {
        const leg = s.legs[side];
        const front = mul(leg.fold, -1);
        return {
          host: `leg${side}`,
          normal: front,
          solid: strip(j[`hip${side}`], leg, leg.upper, BONES.thigh, 0.2, 0.86, front, 2.3, 5.2 * grow, 3.2 * grow),
        };
      });
    case 'adductors':
      return bothSides((side, sign) => {
        const leg = s.legs[side];
        const inner = mul(hips.right, -sign);
        return {
          host: `leg${side}`,
          normal: offset(mul(leg.fold, -0.5), inner, 0.85, hips.up, 0, hips.up, 0),
          solid: strip(j[`hip${side}`], leg, leg.upper, BONES.thigh, 0.14, 0.72, inner, 3, 4.6 * grow, 2.8 * grow),
        };
      });
    case 'hamstrings':
      return bothSides((side) => {
        const leg = s.legs[side];
        return {
          host: `leg${side}`,
          normal: leg.fold,
          solid: strip(j[`hip${side}`], leg, leg.upper, BONES.thigh, 0.22, 0.84, leg.fold, 2.6, 4.7 * grow, 2.9 * grow),
        };
      });
    case 'calves':
      return bothSides((side) => {
        const leg = s.legs[side];
        const behind = mul(leg.shinFront, -1);
        return {
          host: `leg${side}`,
          normal: behind,
          solid: strip(j[`knee${side}`], leg, leg.lower, BONES.shin, 0.14, 0.56, behind, 2, 4 * grow, 2.6 * grow),
        };
      });
    case 'ankles':
      return bothSides((side) => ({ host: `leg${side}`, normal: [0, 0, 0], solid: [ball(j[`ankle${side}`], 4)] }));
  }
}
