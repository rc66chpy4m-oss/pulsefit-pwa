import type { Ball } from './anatomy';
import type { Skeleton } from './skeleton';
import type { Anchor, Gear, JointName, Side, V3 } from './types';
import { add, clamp, cross, dot, mix3, mul, offset, sub, unit } from './vec';

export type PartStyle = 'metal' | 'weight' | 'plate' | 'pad' | 'pad-top' | 'band' | 'cable' | 'strap' | 'handle';

/** One drawable piece of equipment: a solid hull, or a line */
export interface GearPart {
  style: PartStyle;
  solid?: Ball[];
  line?: V3[];
  /** Point used to sort it among the limbs, or the hands that hold it */
  depth: V3 | 'hands';
  /** + brings it forward */
  bias?: number;
}

const SIDES: readonly Side[] = ['L', 'R'];
const UP: V3 = [0, 1, 0];

export function anchorPoint(anchor: Anchor, s: Skeleton): V3 {
  if (typeof anchor !== 'string') return anchor;
  const { joints } = s;
  if (anchor === 'hands') return mix3(joints.gripL, joints.gripR, 0.5);
  if (anchor === 'soles') return add(mix3(joints.ankleL, joints.ankleR, 0.5), [4, -6, 0]);
  if (anchor === 'back') return offset(joints.neck, s.chest.up, -12, s.chest.front, -11, s.chest.front, 0);
  return joints[anchor as JointName];
}

/** Circle of points around an axis: weight plates */
function wheel(center: V3, axis: V3, radius: number, halfWidth: number): Ball[] {
  const a = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : UP));
  const b = cross(axis, a);
  const balls: Ball[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    for (const side of [-halfWidth, halfWidth]) {
      balls.push({ at: offset(center, a, Math.cos(angle) * radius, b, Math.sin(angle) * radius, axis, side), r: 0.8 });
    }
  }
  return balls;
}

function barbell(gear: Extract<Gear, { kind: 'barbell' }>, s: Skeleton): GearPart[] {
  const { joints, chest, hips } = s;
  let center: V3;
  let axis: V3 = chest.right;
  let depth: V3 | 'hands' = 'hands';
  if (gear.on === 'hands') {
    center = mix3(joints.gripL, joints.gripR, 0.5);
    axis = unit(sub(joints.gripR, joints.gripL), chest.right);
  } else if (gear.on === 'back') {
    center = offset(joints.neck, chest.up, -5, chest.front, -9.5, chest.front, 0);
    depth = center;
  } else if (gear.on === 'front') {
    center = offset(joints.neck, chest.up, -5.5, chest.front, 10.5, chest.front, 0);
  } else {
    center = offset(joints.pelvis, hips.front, 12, hips.up, 1, hips.up, 0);
    axis = hips.right;
    depth = center;
  }
  const radius = gear.plate ?? 21;
  const end = (distance: number): V3 => add(center, mul(axis, distance));
  return [
    { style: 'metal', solid: [{ at: end(-70), r: 1.5 }, { at: end(70), r: 1.5 }], depth, bias: -1 },
    { style: 'plate', solid: wheel(end(-58), axis, radius, 2.2), depth: end(-58) },
    { style: 'plate', solid: wheel(end(58), axis, radius, 2.2), depth: end(58) },
  ];
}

function kettlebell(gear: Extract<Gear, { kind: 'kettlebell' }>, s: Skeleton): GearPart[] {
  const { joints, chest, arms } = s;
  const side = gear.side;
  const grip = side ? joints[`grip${side}`] : mix3(joints.gripL, joints.gripR, 0.5);
  const arm = arms[side ?? 'R'];
  const sign = side === 'L' ? -1 : 1;
  let toBell: V3;
  if (gear.hold === 'rack') {
    // Rests on the outside of the forearm once it points up, hangs from the hand before that
    const resting = unit(offset(mul(arm.lower, -0.75), chest.right, sign * 0.75, chest.front, 0.35, chest.up, 0));
    const t = clamp((arm.lower[1] + 0.7) / 0.9, 0, 1);
    toBell = unit(mix3(arm.lower, resting, t * t * (3 - 2 * t)));
  } else if (gear.hold === 'horns') {
    toBell = unit(offset(mul(chest.up, 1), chest.front, 0.25, chest.up, 0, chest.up, 0));
  } else {
    toBell = side ? arm.lower : unit(add(arms.L.lower, arms.R.lower), arm.lower);
  }
  const center = add(grip, mul(toBell, 12.5));
  const lateral = unit(cross(toBell, chest.front), chest.right);
  const shoulder = (k: number): V3 => offset(grip, toBell, 6.5, lateral, 5.6 * k, lateral, 0);
  const corner = (k: number): V3 => offset(grip, toBell, 0.6, lateral, 4.4 * k, lateral, 0);
  return [
    { style: 'weight', solid: [{ at: center, r: 8.6 }], depth: center, bias: 1 },
    { style: 'handle', line: [shoulder(-1), corner(-1), corner(1), shoulder(1)], depth: 'hands', bias: -1 },
  ];
}

/** One dumbbell held by its upper head with both palms */
function sharedDumbbell(gear: Extract<Gear, { kind: 'dumbbell' }>, s: Skeleton): GearPart[] {
  const hands = mix3(s.joints.gripL, s.joints.gripR, 0.5);
  const axis = gear.along === 'trunk' ? mul(s.chest.up, -1) : unit(add(s.arms.L.lower, s.arms.R.lower), s.arms.R.lower);
  const at = (distance: number, r: number): Ball => ({ at: add(hands, mul(axis, distance)), r });
  return [
    { style: 'metal', solid: [at(0, 1.5), at(16, 1.5)], depth: at(8, 0).at },
    { style: 'weight', solid: [at(-1, 6), at(3, 6)], depth: at(0, 0).at, bias: -1 },
    { style: 'weight', solid: [at(13, 6), at(17, 6)], depth: at(15, 0).at },
  ];
}

function box(min: V3, max: V3): GearPart[] {
  const corners: Ball[] = [];
  for (const x of [min[0], max[0]])
    for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) corners.push({ at: [x, y, z], r: 0.8 });
  const center = mix3(min, max, 0.5);
  return [
    { style: 'pad', solid: corners, depth: center, bias: -4 },
    { style: 'pad-top', solid: corners.filter((corner) => corner.at[1] === max[1]), depth: center, bias: -3.9 },
  ];
}

/** Point of a wall, bench or table closest to the body. null = too thin to hide anything */
export function closestOn(gear: Gear, point: V3): V3 | null {
  if (gear.kind === 'box') {
    return [0, 1, 2].map((i) => clamp(point[i], gear.min[i], gear.max[i])) as unknown as V3;
  }
  if (gear.kind !== 'pad') return null;
  const along = sub(gear.to, gear.from);
  const t = clamp(dot(sub(point, gear.from), along) / Math.max(1e-6, dot(along, along)), 0, 1);
  const on = mix3(gear.from, gear.to, t);
  return [on[0], on[1], clamp(point[2], on[2] - gear.half, on[2] + gear.half)];
}

/** Pieces of one item for the current pose. Their number never changes for a given item. */
export function gearParts(gear: Gear, s: Skeleton): GearPart[] {
  switch (gear.kind) {
    case 'dumbbells':
      // Drawn inside the arm, between the fingers
      return [];
    case 'dumbbell':
      return sharedDumbbell(gear, s);
    case 'barbell':
      return barbell(gear, s);
    case 'kettlebell':
      return kettlebell(gear, s);
    case 'band':
    case 'cable':
    case 'strap': {
      const line = gear.through.map((anchor) => anchorPoint(anchor, s));
      return [{ style: gear.kind, line, depth: mix3(line[0], line[line.length - 1], 0.5), bias: 2 }];
    }
    case 'rod': {
      const a = anchorPoint(gear.from, s);
      const b = anchorPoint(gear.to, s);
      const r = gear.r ?? 1.7;
      return [{ style: 'metal', solid: [{ at: a, r }, { at: b, r }], depth: gear.held ? 'hands' : mix3(a, b, 0.5), bias: -1 }];
    }
    case 'rings':
      return SIDES.flatMap((side): GearPart[] => {
        const grip = s.joints[`grip${side}`];
        return [
          { style: 'strap', line: [grip, [grip[0], gear.top, grip[2]]], depth: grip, bias: -8 },
          { style: 'handle', line: ringLoop(grip), depth: grip, bias: -7 },
        ];
      });
    case 'pad': {
      const r = gear.r ?? 3.6;
      const solid = [gear.from, gear.to].flatMap((point): Ball[] =>
        [1, -1].map((sign) => ({ at: [point[0], point[1], point[2] + sign * (gear.half - r)], r }))
      );
      return [{ style: 'pad', solid, depth: mix3(gear.from, gear.to, 0.5), bias: -4 }];
    }
    case 'box':
      return box(gear.min, gear.max);
    case 'footplate': {
      const solid = SIDES.flatMap((side): Ball[] => {
        const { heel, toe, footSide } = s.legs[side];
        const along = unit(sub(toe, heel));
        const under = mul(unit(cross(along, footSide)), 4.5);
        const out = side === 'R' ? 9 : -9;
        return [add(heel, mul(along, -9)), add(toe, mul(along, 9))].map((point) => ({ at: add(add(point, under), [0, 0, out]), r: 2 }));
      });
      return [{ style: 'plate', solid, depth: mix3(solid[0].at, solid[3].at, 0.5), bias: -3 }];
    }
  }
}

function ringLoop(grip: V3): V3[] {
  return Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    return [grip[0] + Math.sin(angle) * 8, grip[1] + 8 - Math.cos(angle) * 8, grip[2]] as V3;
  });
}
