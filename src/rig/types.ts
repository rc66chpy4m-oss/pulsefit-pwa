import type { BreathCue, MuscleZone } from '../types';

/**
 * World space in centimeters for a 180 cm person: x = the way the body faces, y = up,
 * z = the body's right side. The floor is y = 0.
 */
export type V3 = readonly [number, number, number];
export type Side = 'L' | 'R';

/** Hand or foot fixed to a point in the world. Written for the right side; the left is mirrored. */
export interface Reach {
  at: V3;
  /** Direction the elbow or knee points to, in the body's frame: [front, up, outward] */
  pole?: V3;
  /** Arms: palm flat on a surface (`at` is the wrist) instead of holding something */
  flat?: boolean;
}

/** Free limb, in degrees relative to the trunk. */
export interface Angles {
  /** 0 along the trunk, 90 straight ahead, 180 overhead */
  swing: number;
  /** Away from the body's midline */
  spread?: number;
  /** Rotation around the limb's own axis */
  turn?: number;
  /** Elbow or knee flexion, 0 = straight */
  bend?: number;
}

export type Limb = Reach | Angles;
export type Pair<T> = T | { L: T; R: T };

export interface Pose {
  pelvis: V3;
  /** Point the hips rotate around between key poses, e.g. the toes of a push-up */
  pivot?: V3;
  /** Trunk pitch: 0 upright, 90 face down, -90 on the back */
  lean: number;
  /** Trunk side bend */
  tilt?: number;
  /** Heading around the vertical axis */
  turn?: number;
  /** Spine: + rounds, - arches */
  curve?: number;
  /** Shoulders relative to the hips */
  twist?: number;
  /** Head pitch relative to the chest, + = chin down */
  neck?: number;
  /** Shoulder height in cm, + = shrugged */
  shrug?: number;
  arms: Pair<Limb>;
  legs: Pair<Limb>;
  /** Planted foot: pitch of the sole from the floor. Free foot: how far the toes point. */
  foot?: Pair<number>;
}

export type JointName =
  | 'head' | 'neck' | 'waist' | 'pelvis'
  | 'shoulderL' | 'shoulderR' | 'elbowL' | 'elbowR' | 'wristL' | 'wristR' | 'gripL' | 'gripR'
  | 'hipL' | 'hipR' | 'kneeL' | 'kneeR' | 'ankleL' | 'ankleR' | 'toeL' | 'toeR';

export type Gear =
  | { kind: 'dumbbells'; hold: 'across' | 'along' }
  | { kind: 'pullup-bar'; at: readonly [x: number, y: number]; halfWidth: number };

/**
 * hold = no movement, lower = with gravity (inhale), lift = against it (exhale).
 * The breathing cue is derived from this, so it cannot contradict the movement.
 */
export type PhaseKind = 'hold' | 'lower' | 'lift';

export interface Phase {
  label: string;
  cue: string;
  kind: PhaseKind;
  seconds: number;
  /** Pose reached at the end. Omit for a hold; the last moving phase returns to the start. */
  to?: Pose;
}

export interface Fault {
  /** Corrupts the correct pose; bones and contacts are still solved afterwards */
  apply: (pose: Pose, effort: number) => Pose;
  joint: JointName;
  view: 'side' | 'front' | 'third';
  good: string;
  bad: string;
}

export interface Movement {
  id: string;
  start: Pose;
  phases: [Phase, Phase, Phase, Phase];
  gear?: Gear[];
  primary: MuscleZone[];
  secondary: MuscleZone[];
  /** Joint whose angle is displayed */
  angle?: 'elbow' | 'knee' | 'hip';
  /** Joints that should stay on one line */
  align?: JointName[];
  /** Joint whose trajectory is drawn */
  trace?: JointName;
  /** Set for pulling exercises: the working muscles are on the back */
  fromBehind?: boolean;
  thirdView: 'top' | 'quarter';
  fault: Fault;
  /** Joint that carries the load: rising must be a lift phase. Checked by verify-movements. */
  load: JointName;
}

export const BREATH_OF: Record<PhaseKind, BreathCue> = {
  hold: 'steady',
  lower: 'inhale',
  lift: 'exhale',
};
