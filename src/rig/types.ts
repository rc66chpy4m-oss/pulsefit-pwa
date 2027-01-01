import type { BreathCue, MuscleZone } from '../types';

/**
 * World space in centimeters for a 180 cm person: x = the way the body faces, y = up,
 * z = the body's right side. The floor is y = 0.
 */
export type V3 = readonly [number, number, number];
export type Side = 'L' | 'R';

/** Hand or foot fixed to a point. Written for the right side; the left is mirrored. */
export interface Reach {
  at: V3;
  /**
   * Measured from the neck or the hips and moving with them, instead of from the world origin: [front, up, outward].
   * Arms can also follow the ankle of the same side, along the world axes.
   */
  on?: 'chest' | 'hips' | 'ankle';
  /** Direction the elbow or knee points to, in the body's frame: [front, up, outward] */
  pole?: V3;
  /** Arms: palm flat on a surface (`at` is the wrist) instead of holding something */
  flat?: boolean;
  /** Flat hands: where the fingers point. Default: where the head points, along the floor */
  fingers?: V3;
}

/** Free limb, in degrees relative to the trunk. */
export interface Angles {
  /** 0 along the trunk, 90 straight ahead, 180 overhead */
  swing: number;
  /** Away from the body's midline */
  spread?: number;
  /** Rotation around the limb's own axis. Arms: -90 folds the elbow toward the midline */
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
  /** Trunk side bend, + = toward the right */
  tilt?: number;
  /** Heading around the vertical axis, + = turns right */
  turn?: number;
  /** Rotation of the whole trunk around the spine, + = turns right (lying: rolls onto the right side) */
  roll?: number;
  /** Spine: + rounds, - arches */
  curve?: number;
  /** Shoulders relative to the hips, + = turns right */
  twist?: number;
  /** Head pitch relative to the chest, + = chin down */
  neck?: number;
  /** Shoulder height in cm, + = shrugged */
  shrug?: number;
  /** Shoulder blades in cm, + = spread apart (shoulders forward), - = squeezed together */
  protract?: number;
  arms: Pair<Limb>;
  legs: Pair<Limb>;
  /** Planted foot: pitch of the sole from the floor. Free foot: how far the toes point. */
  foot?: Pair<number>;
  /** Planted feet: how far the toes turn out. Default: 7 */
  toesOut?: number;
}

export type JointName =
  | 'head' | 'neck' | 'waist' | 'pelvis'
  | 'shoulderL' | 'shoulderR' | 'elbowL' | 'elbowR' | 'wristL' | 'wristR' | 'gripL' | 'gripR'
  | 'hipL' | 'hipR' | 'kneeL' | 'kneeR' | 'ankleL' | 'ankleR' | 'toeL' | 'toeR';

/** A joint, a spot on the body, or a fixed point in the world */
export type Anchor = JointName | 'hands' | 'back' | 'soles' | V3;

export type Gear =
  | { kind: 'dumbbells'; hold: 'across' | 'along'; side?: Side }
  /** One dumbbell in both hands, hanging from the palms */
  | { kind: 'dumbbell'; along: 'trunk' | 'forearm' }
  | { kind: 'barbell'; on: 'hands' | 'back' | 'front' | 'hips'; plate?: number }
  /** `rack` hangs while the forearm points down, then rolls onto it: swings, cleans, presses */
  | { kind: 'kettlebell'; hold: 'hang' | 'rack' | 'horns'; side?: Side }
  | { kind: 'band' | 'cable' | 'strap'; through: Anchor[] }
  /** `held` keeps it behind the hands that wrap around it */
  | { kind: 'rod'; from: Anchor; to: Anchor; r?: number; held?: boolean }
  | { kind: 'rings'; top: number }
  /** Upholstered surface between two points: bench, seat, backrest */
  | { kind: 'pad'; from: V3; to: V3; half: number; r?: number }
  | { kind: 'box'; min: V3; max: V3 }
  /** Plate that moves with both feet */
  | { kind: 'footplate' };

/**
 * lower = with gravity (inhale), lift = against it (exhale), inhale / exhale = moves that do not
 * fight gravity, enter / release = getting in and out of a static hold.
 * The breathing cue is derived from this, so it cannot contradict the movement.
 */
export type PhaseKind = 'hold' | 'lower' | 'lift' | 'inhale' | 'exhale' | 'enter' | 'release';

export const BREATH_OF: Record<PhaseKind, BreathCue> = {
  hold: 'steady',
  lower: 'inhale',
  lift: 'exhale',
  inhale: 'inhale',
  exhale: 'exhale',
  enter: 'steady',
  release: 'steady',
};

export type Four<T> = readonly [T, T, T, T];
export type ViewName = 'side' | 'front' | 'third';

export interface Fault {
  /** Corrupts the correct pose; bones and contacts are still solved afterwards */
  apply: (pose: Pose, effort: number) => Pose;
  joint: JointName;
  view: ViewName;
  /** Which of the three written mistakes this shows; its text becomes the caption */
  mistake: 0 | 1 | 2;
}

/**
 * How an exercise moves. Names, breathing text and captions come from its coaching guide, tempo and
 * muscles from the catalog: nothing is written twice.
 */
export interface MoveSpec {
  /** Pose reached at the end of each of the four coaching steps */
  keys: Four<Pose>;
  kinds: Four<PhaseKind>;
  /** Only when the catalog tempo is not written as three durations */
  seconds?: Four<number>;
  /** Poses crossed on the way to a key */
  via?: Partial<Record<0 | 1 | 2 | 3, Pose[]>>;
  /** Every other rep is done on the other side */
  alternate?: boolean;
  gear?: Gear[];
  /** Joint whose angle is displayed */
  angle?: 'elbow' | 'knee' | 'hip';
  /** Joints that should stay on one line */
  align?: JointName[];
  /** Joint whose trajectory is drawn */
  trace?: JointName;
  /** Camera the tutorial opens on. Default: side */
  bestView?: ViewName;
  /** Shows the back: the working muscles are there, or a wall is in front */
  fromBehind?: boolean;
  /** Default: from above when lying, three-quarter otherwise */
  thirdView?: 'top' | 'quarter';
  /** Joint that carries the load, for verify-movements. null = the resistance is not gravity */
  load?: JointName | null;
  fault: Fault;
}

export interface Phase {
  kind: PhaseKind;
  seconds: number;
  /** Poses crossed, ending with the key pose. Empty = no movement */
  path: Pose[];
}

/** A MoveSpec completed with what the catalog knows about the exercise */
export interface Movement extends MoveSpec {
  id: string;
  phases: Four<Phase>;
  primary: MuscleZone[];
  secondary: MuscleZone[];
  lying: boolean;
  thirdView: 'top' | 'quarter';
}
