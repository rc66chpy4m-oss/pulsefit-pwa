import {
  ALL_FOURS,
  STAND,
  arched,
  armsOff,
  fault,
  flow,
  headOff,
  isometric,
  kneesAhead,
  onToes,
  outBack,
  pullupBar,
  pushup,
  stagger,
  shrugged,
  standWide,
  toward,
  upDown,
  wall,
  worldPole,
} from '../kit';
import type { Angles, Gear, MoveSpec, Pose, Reach, Side, V3 } from '../types';
import { HIKE, LOCKED, clean } from './shoulders';

const DEG = Math.PI / 180;
const last = (poses: Pose[]) => poses[poses.length - 1];
/** Number of poses, each one built from its 0..1 position */
const series = (count: number, build: (t: number) => Pose): Pose[] => Array.from({ length: count }, (_, i) => build((i + 1) / count));

/* ---------- From standing to the floor ---------- */

const palms = (at: V3, fingers: V3): Reach => ({ at, flat: true, fingers, pole: [-0.5, -0.8, 0.6] });
const DOWN: V3 = [0, -1, 0];
const AHEAD: V3 = [1, 0, 0];
const SKY: V3 = [0, 1, 0];

const high = pushup({ width: 19, behind: 13 });
const HAND_X = high.hands.at[0];
const FLOOR_PALMS = palms([HAND_X, 3.5, 19], AHEAD);
const feet = (right: V3, left: V3, lean: number, pitch: { R: number; L: number } = { R: 0, L: 0 }): Pick<Pose, 'legs' | 'foot'> => ({
  legs: { R: { at: right, pole: kneesAhead(lean, 0.25) }, L: { at: left, pole: kneesAhead(lean, 0.25) } },
  foot: pitch,
});
const TALL: Pose = { ...STAND, arms: palms([4, 83.5, 23], DOWN), ...feet([0, 7, 11], [0, 7, -11], 1) };
const CROUCH: Pose = { pelvis: [-17, 60, 0], lean: 48, neck: -14, arms: palms([33, 46, 20], [0.7, -0.7, 0]), ...feet([0, 7, 11], [0, 7, -11], 48) };
const HANDS_DOWN: Pose = { pelvis: [-20, 37, 0], lean: 75, neck: -12, arms: FLOOR_PALMS, ...feet([0, 7, 11], [0, 7, -11], 75) };
const PLANK: Pose = { ...high.top, pivot: undefined, arms: FLOOR_PALMS, ...feet([-78, 17, 6], [-78, 17, -6], high.top.lean, { R: -78, L: -78 }) };
const ONE_BACK: Pose = { ...HANDS_DOWN, pelvis: [-3, 42.5, 0], lean: 75, ...feet([-78, 17, 6], [0, 7, -11], 75, { R: -78, L: 0 }) };
const RIGHT_MOVING: Pose = { ...HANDS_DOWN, pelvis: [-11, 41, 0], ...feet([-40, 19, 8], [0, 7, -11], 75, { R: -56, L: 0 }) };
const LEFT_MOVING: Pose = { ...ONE_BACK, pelvis: [0, 42.5, 0], ...feet([-78, 17, 6], [-40, 19, -8], 74, { R: -78, L: -56 }) };
const BOTH_MOVING: Pose = { ...HANDS_DOWN, pelvis: [-9, 47, 0], lean: 82, ...feet([-38, 20, 9], [-38, 20, -9], 82, { R: -60, L: -60 }) };
const tip = onToes(40, [0, 11]);
const REACH_UP: Pose = { ...TALL, pelvis: [5, 98, 0], arms: palms([6, 195, 20], SKY), ...feet(tip.at, [tip.at[0], tip.at[1], -11], 1, { R: tip.foot, L: tip.foot }) };
const ARMS_FRONT: Pose = { ...TALL, arms: palms([46, 148, 21], [0.8, 0.5, 0]) };
const JUMP: Pose = { ...REACH_UP, pelvis: [5, 120, 0], arms: palms([6, 217, 20], SKY), ...feet([5, 37, 11], [5, 37, -11], 1, { R: -56, L: -56 }) };
const TOUCH_DOWN: Pose = { ...REACH_UP, arms: palms([38, 172, 22], [0.6, 0.8, 0]) };
const RISING: Pose = { ...CROUCH, pelvis: [-6, 80, 0], lean: 18, arms: palms([46, 128, 21], [0.9, 0.3, 0]), ...feet([0, 7, 11], [0, 7, -11], 18) };
const LANDING: Pose = { ...CROUCH, pelvis: [-14, 68, 0], lean: 30, arms: palms([50, 112, 22], [1, -0.1, 0]), ...feet([0, 7, 11], [0, 7, -11], 30) };

/** Hips drop while in plank */
const plankSag = (pose: Pose): Pose => {
  const legs = pose.legs as { L: Reach; R: Reach };
  const back = Math.min(1, Math.max(0, (-20 - (legs.L.at[0] + legs.R.at[0]) / 2) / 58));
  return { ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] - 13 * back, 0], lean: pose.lean - 15 * back, curve: -28 * back };
};

/* Inchworm: toes stay in place while the hands walk out */
const INCH = 94;
function inch(out: number, right: number, left: number, up?: Side): Pose {
  const heel = onToes(78 * Math.pow(out, 0.8), [0, 8]);
  const angle = (97 - 79.4 * out) * DEG;
  const pelvis: V3 = [heel.at[0] + 82.8 * Math.cos(angle), heel.at[1] + 82.8 * Math.sin(angle), 0];
  const handAt = (u: number) => 31 + u * (HAND_X + INCH - 31);
  // Shoulders: 45 cm from the hips and just under arm's length from the hands
  const hand = [handAt((right + left) / 2), 3.5] as const;
  const [dx, dy] = [hand[0] - pelvis[0], hand[1] - pelvis[1]];
  const d = Math.min(95.5, Math.hypot(dx, dy));
  const along = (45 * 45 - 51 * 51 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, 45 * 45 - along * along));
  const length = Math.hypot(dx, dy);
  const shoulder = [(dx * along - dy * off) / length, (dy * along + dx * off) / length] as const;
  const place = (u: number, side: Side): Reach => palms([handAt(u), up === side ? 11 : 3.5, side === 'R' ? 19 : -19], AHEAD);
  return {
    pelvis,
    lean: Math.atan2(shoulder[0], shoulder[1]) / DEG,
    neck: -4,
    arms: { R: place(right, 'R'), L: place(left, 'L') },
    legs: { at: heel.at },
    foot: heel.foot,
  };
}
const INCH_STEPS = 8;
const INCH_OUT: Pose[] = [];
for (let k = 0; k <= INCH_STEPS; k++) {
  const [from, to] = [stagger(k, INCH_STEPS), stagger(k + 1, INCH_STEPS)];
  const [right, left] = [(from.R + to.R) / 2 / INCH_STEPS, (from.L + to.L) / 2 / INCH_STEPS];
  INCH_OUT.push(
    inch((right + left) / 2, right, left, from.R !== to.R ? 'R' : 'L'),
    inch((to.R + to.L) / 2 / INCH_STEPS, to.R / INCH_STEPS, to.L / INCH_STEPS)
  );
}
const INCH_FOLD = inch(0, 0, 0);
const INCH_TALL: Pose = { ...STAND, arms: { R: palms([4, 83.5, 23], DOWN), L: palms([4, 83.5, -23], DOWN) }, legs: { at: [0, 7, 8] }, foot: 0 };
const INCH_LEAN: Pose = { ...INCH_TALL, pelvis: [-6, 90.4, 0], lean: 40, arms: { R: palms([24, 75, 21], [0.2, -1, 0]), L: palms([24, 75, -21], [0.2, -1, 0]) } };
const INCH_MID: Pose = { ...INCH_FOLD, pelvis: [-11, 90, 0], lean: 78, arms: { R: palms([34, 48, 20], [0.5, -0.8, 0]), L: palms([34, 48, -20], [0.5, -0.8, 0]) } };

/* ---------- Jumps and steps on the spot ---------- */

const jack = (stance: number, spread: number, hop = 0): Pose => {
  const base = standWide({ swing: 10, spread, bend: 10 }, stance, 12, 2.5);
  const { at, foot } = onToes(14, [0, stance]);
  return { ...base, pelvis: [1, base.pelvis[1] + 2.5 + hop, 0], legs: { at: [at[0], at[1] + hop, stance], pole: [1, 0, 0.2] }, foot: foot - hop * 3 };
};
const JACK_CLOSED = jack(8, 9);
const JACK_OPEN = jack(40, 164);

const RUN_ARMS = (front: Side): Pose['arms'] => {
  const ahead: Angles = { swing: 48, spread: 6, bend: 96 };
  const behind: Angles = { swing: -34, spread: 10, bend: 92 };
  return front === 'L' ? { L: ahead, R: behind } : { L: behind, R: ahead };
};
const run = (knee: Side): Pose => {
  const stand = onToes(24, [-3, 8]);
  const lifted: V3 = [35, 53, 8];
  return {
    pelvis: [0, 93, 0], lean: 3, arms: RUN_ARMS(knee === 'R' ? 'L' : 'R'),
    legs: knee === 'R' ? { R: { at: lifted }, L: { at: [stand.at[0], stand.at[1], -8] } } : { L: { at: [lifted[0], lifted[1], -8] }, R: { at: stand.at } },
    foot: knee === 'R' ? { R: -12, L: stand.foot } : { L: -12, R: stand.foot },
  };
};
const RUN_MID: Pose = { ...run('R'), pelvis: [0, 96, 0], arms: { L: { swing: 8, spread: 8, bend: 94 }, R: { swing: 8, spread: 8, bend: 94 } }, legs: { R: { at: [6, 28, 8] }, L: { at: [6, 28, -8] } }, foot: { R: -30, L: -30 } };
const RUN_START: Pose = { ...STAND, arms: { L: { swing: 8, spread: 8, bend: 88 }, R: { swing: 8, spread: 8, bend: 88 } }, legs: { R: { at: [0, 7, 8] }, L: { at: [0, 7, -8] } }, foot: { R: 0, L: 0 } };

const skater = (side: Side): Pose => {
  const s = side === 'R' ? 1 : -1;
  const stance: Reach = { at: [0, 7, 42 * s], pole: kneesAhead(36, 0.1) };
  const free: Reach = { at: [-37, 20, 14 * s], pole: kneesAhead(36, 0.1) };
  const reach: Angles = { swing: 74, spread: -8, bend: 30 };
  const back: Angles = { swing: 4, spread: 30, bend: 40 };
  return {
    pelvis: [-14, 64, 33 * s], lean: 36, neck: -12, twist: -14 * s,
    arms: side === 'R' ? { R: back, L: reach } : { R: reach, L: back },
    legs: side === 'R' ? { R: stance, L: free } : { L: stance, R: free },
    foot: side === 'R' ? { R: 0, L: -48 } : { L: 0, R: -48 },
  };
};
const SKATE_AIR = (to: Side): Pose => {
  const s = to === 'R' ? 1 : -1;
  const lead: Reach = { at: [2, 29, 36 * s] };
  const trail: Reach = { at: [-10, 30, -28 * s] };
  const arm: Angles = { swing: 30, spread: 34, bend: 40 };
  return { pelvis: [-3, 102, 0], lean: 14, arms: { L: arm, R: arm }, legs: to === 'R' ? { R: lead, L: trail } : { L: lead, R: trail }, foot: -30 };
};

/* Bear crawl, on the spot: opposite hand and foot step forward while the others roll back */
const crawl = (hands: readonly [number, number], toes: readonly [number, number], up?: Side): Pose => ({
  pelvis: [0, 54.5, 0],
  lean: 87,
  neck: -6,
  arms: {
    R: { at: [44.5 + hands[0], up === 'R' ? 11 : 3.5, 17], flat: true, fingers: AHEAD },
    L: { at: [44.5 + hands[1], up === 'L' ? 11 : 3.5, -17], flat: true, fingers: AHEAD },
  },
  legs: {
    R: { at: [-38 + toes[0], up === 'L' ? 23 : 15.5, 9], pole: [1, 1, 0] },
    L: { at: [-38 + toes[1], up === 'R' ? 23 : 15.5, -9], pole: [1, 1, 0] },
  },
  foot: -66,
});
const CRAWL_REST = crawl([0, 0], [0, 0]);
/** Right hand and left foot in front, then the other way round */
const CRAWL_R = crawl([11, -11], [-9, 9]);
const CRAWL_L = crawl([-11, 11], [9, -9]);
const CRAWL_TO_R = crawl([0, 0], [0, 0], 'R');
const CRAWL_TO_L = crawl([0, 0], [0, 0], 'L');

/* ---------- Joint circles ---------- */

const loose = (change: Partial<Pose>, at: V3 = [4, 83.5, 23], fingers: V3 = DOWN): Pose => ({ ...STAND, legs: { at: [0, 7, 11] }, ...change, arms: palms(at, fingers) });
const roll = (t: number): Pose => {
  const protract = 3.4 * Math.cos(t * 4 * Math.PI);
  const shrug = 4.2 * Math.sin(t * 4 * Math.PI);
  return loose({ protract, shrug }, [3 + protract, 84.5 + shrug, 22]);
};
const armCircle = (t: number): Pose => {
  const a = t * 2 * Math.PI;
  const behind = Math.max(0, -Math.sin(a));
  const r = 51 - 4 * behind;
  return loose({}, [r * Math.sin(a), 135.8 - r * Math.cos(a), 22 + 15 * behind], [Math.sin(a), -Math.cos(a), 0]);
};
const hipCircle = (t: number): Pose => {
  const a = t * 2 * Math.PI;
  const [x, z] = [7.5 * Math.cos(a), 7.5 * Math.sin(a)];
  const hand = (side: 1 | -1): Reach => ({ at: [x + 3, 99, z + 19 * side], flat: true, fingers: [0.7, -0.4, -0.5 * side], pole: [-0.5, -0.1, 1] });
  return { ...STAND, pelvis: [x, 88.8, z], lean: -x * 1.1, tilt: -z * 1.1, legs: { at: [0, 7, 13] }, arms: { R: hand(1), L: hand(-1) } };
};
const extremities = (t: number): Pose => {
  const a = t * 4 * Math.PI;
  return {
    ...STAND,
    pelvis: [-0.5, 90.4, -4],
    arms: { at: [25, 113, 19], flat: true, fingers: [0.75, 0.6 * Math.sin(a), 0.6 * Math.cos(a)], pole: [-0.3, -1, 0.3] },
    legs: { R: { at: [12 + 2 * Math.cos(a), 18 + 2 * Math.sin(a), 11] }, L: { at: [0, 7, -6] } },
    foot: { R: -18 + 26 * Math.sin(a), L: 0 },
  };
};

/* ---------- On all fours ---------- */

/** Spine rounded (+) or arched (-): thighs stay vertical and hands stay in place */
const spine = (curve: number, neck: number): Pose => ({ ...ALL_FOURS, curve, neck, legs: { swing: 81 - curve / 2, bend: 90 } });
/** Knees and feet fixed to the floor while the hips move */
const KNEES_DOWN = { legs: { at: [-40.5, 9, 8.5], pole: [1, 0.6, 0] }, foot: 168 } as const;
const WRISTS: Pose = { ...ALL_FOURS, ...KNEES_DOWN };
const wristLean = (x: number, z = 0): Pose => ({ ...WRISTS, pelvis: [x, 48.6 - x * 0.1, z], lean: 81 + x * 0.1 });

const NEEDLE: Pose = {
  ...ALL_FOURS,
  ...KNEES_DOWN,
  pelvis: [-2, 48, 0],
  lean: 111,
  curve: 6,
  neck: 4,
  twist: -52,
  arms: { L: { at: [56, 3.5, -19], flat: true, fingers: AHEAD }, R: { at: [37, 6, -42], flat: true, fingers: [0, 0, -1], pole: [0.2, -0.3, 1] } },
};
const NEEDLE_REST: Pose = { ...ALL_FOURS, ...KNEES_DOWN, arms: { L: { at: [46, 3.5, -17], flat: true, fingers: AHEAD }, R: { at: [44.5, 3.5, 17], flat: true, fingers: [1, 0, -0.1] } } };

const CHILD: Pose = {
  pelvis: [-38, 27, 0],
  lean: 97,
  curve: 30,
  neck: 2,
  arms: { at: [53.5, 3.5, 18], flat: true, fingers: AHEAD, pole: [-0.5, -0.4, 0.8] },
  legs: { at: [-41, 8, 11], pole: kneesAhead(82, 0.3) },
  foot: 168,
};
const CHILD_FULL: Pose = { ...CHILD, pelvis: [-37.5, 28.6, 0], curve: 38 };

const dogHeel = onToes(66, [-51, 9]);
const dogFlat = onToes(12, [-51, 9]);
const DOG_ARMS: Reach = { at: [44.5, 3.5, 19], flat: true, fingers: AHEAD, pole: [-0.4, -0.8, 0.6] };
const DOG_REST: Pose = { pelvis: [0, 49, 0], lean: 81, neck: -6, arms: DOG_ARMS, legs: { at: dogHeel.at, pole: [1, 1, 0] }, foot: dogHeel.foot };
const DOG: Pose = { pelvis: [-10, 83, 0], lean: 149, neck: 2, arms: DOG_ARMS, legs: { at: dogFlat.at, pole: kneesAhead(149) }, foot: dogFlat.foot };

/* ---------- Lunge flow ---------- */

const wgs = (pelvis: readonly [number, number], lean: number, right: Reach, left: V3, change: Partial<Pose> = {}): Pose => ({
  pelvis: [pelvis[0], pelvis[1], 0],
  lean,
  neck: -6,
  arms: { R: right, L: { at: left, flat: true, fingers: AHEAD } },
  legs: { R: { at: [54, 7, 17], pole: kneesAhead(lean, 0.3) }, L: { at: [-64, 15, -9], pole: kneesAhead(lean) } },
  foot: { R: 0, L: -66 },
  ...change,
});
const inner = (at: V3, fingers: V3 = AHEAD, pole?: V3): Reach => ({ at, flat: true, fingers, pole });
const WGS_LUNGE = wgs([14, 34], 66, inner([60, 3.5, 2]), [58, 3.5, -19]);
const WGS_ELBOW = wgs([14, 31], 80, inner([75, 4, 3], AHEAD, [1, -0.6, 0]), [60, 3.5, -21], { curve: 12 });
/** The hand sweeps out to the side on its way up */
const WGS_SWEEP = wgs([14, 34], 67, inner([58, 56, 62], [0, 0.4, 1]), [58.5, 3.5, -19.5], { twist: 36 });
const WGS_SKY = wgs([14, 34], 68, inner([49, 117, 13], SKY), [59, 3.5, -20], { twist: 70 });
const WGS_BACK = wgs([-8, 60], 108, inner([47, 3.5, 6]), [45, 3.5, -20], { foot: { R: 26, L: -66 }, neck: 4 });

/* ---------- Half kneeling, walls, doors ---------- */

const ANKLE_WALL = 27;
const ankleDrill = (x: number, y: number): Pose => ({
  pelvis: [x, y, 0],
  lean: 7,
  neck: -4,
  arms: { at: [ANKLE_WALL - 3.5, 99, 18], flat: true, fingers: SKY, pole: [-0.5, -1, 0.5] },
  legs: { R: { at: [0, 7, 9] }, L: { at: [-79, 9, -9] } },
  foot: { R: 0, L: 168 },
});
const ANKLE_BACK = ankleDrill(-34, 48.8);
const ANKLE_FORWARD = ankleDrill(-19, 46);

const kneel = (x: number, y: number, left: V3, change: Partial<Pose> = {}): Pose => ({
  pelvis: [x, y, 0],
  lean: 1,
  arms: { R: { at: [32, 56, 15], flat: true, fingers: [1, -0.1, 0], pole: [-0.5, -0.8, 0.5] }, L: { at: left, flat: true, fingers: left[1] > 120 ? SKY : left[1] > 90 ? [0.9, 0.5, 0] : [0.5, -0.5, 0.4], pole: [-0.5, -0.2, 1] } },
  legs: { R: { at: [43, 7, 10] }, L: { at: [-41, 9, -9] } },
  foot: { R: 0, L: 168 },
  ...change,
});
const HIP_START = kneel(0, 49, [3, 58, -19]);
const HIP_ARM: Pose = kneel(5, 48.4, [50, 102, -22], { curve: 13, lean: 0, tilt: 3 });
const HIP_TUCK = kneel(1, 49, [3, 58, -19], { curve: 16, lean: 0 });
const HIP_OPEN = kneel(9, 47.3, [7, 145, -17], { curve: 10, lean: -1, tilt: 7 });

const doorway = (x: number, twist: number): Pose => ({
  pelvis: [x, 88.6, 0],
  lean: 4,
  twist,
  // The far arm, so that the door never hides the body
  arms: { L: { at: [0, 161, -46], flat: true, fingers: SKY, pole: [-0.35, -0.7, 1] }, R: { swing: 4, spread: 10, bend: 14 } },
  legs: { R: { at: [20, 7, 9] }, L: { at: [-16, 9, -9] } },
  foot: { R: 0, L: -10 },
});
const JAMB: Gear = { kind: 'box', min: [3.5, 0, -60], max: [13, 205, -39] };

/* ---------- Seated and lying stretches ---------- */

const reachToes = (lean: number, hand: V3, curve = 0): Pose => ({
  pelvis: [0, 11, 0],
  lean,
  curve,
  neck: 4,
  arms: { at: hand, flat: true, fingers: [1, -0.2, 0], pole: [-0.4, -0.7, 0.7] },
  legs: { R: { at: [83, 10, 9] }, L: { at: [40, 7, -2], pole: [0.1, 0, 1] } },
  foot: { R: 80, L: 24 },
});

/** On the right side, chest facing the side camera, head to the left of the picture */
const book = (twist: number, top: V3, knee = -10): Pose => ({
  pelvis: [0, 17.5, 0],
  lean: -80,
  roll: 90,
  twist,
  neck: 4,
  arms: { R: { at: [-45, 5, 58], pole: [0, -1, 0] }, L: { at: top, pole: [0, -0.4, 1] } },
  legs: { R: { swing: 82, bend: 90 }, L: { swing: 82, spread: knee, bend: 90 } },
  foot: 20,
});
/** The top arm draws a half circle around its shoulder while the chest turns */
const page = (t: number): Pose => {
  const twist = 80 * t;
  const angle = (-27 + 220 * t) * DEG;
  return book(-twist, [-45 - 6 * t, 25 + 17 * Math.cos(twist * DEG) + 58 * Math.sin(angle), -17 * Math.sin(twist * DEG) + 58 * Math.cos(angle)]);
};
const PAGES = series(9, page);

const switchLegs = (drop: number): Pose => ({
  pelvis: [0, 12.5, 0],
  lean: -15,
  twist: drop * 14,
  neck: 6,
  arms: { at: [-17, 3.5, 20], flat: true, fingers: [-0.8, 0, 0.6], pole: [-1, 0, 0.3] },
  legs: {
    R: { at: [44, 8, 31], pole: [0.25 * (1 - Math.abs(drop)), 1 - Math.abs(drop), drop] },
    L: { at: [44, 8, -31], pole: [0.25 * (1 - Math.abs(drop)), 1 - Math.abs(drop), -drop] },
  },
  foot: 6,
});

const pigeon = (lean: number, hand: number, curve = 0): Pose => ({
  pelvis: [0, 15, 0],
  lean,
  curve,
  neck: 2,
  arms: { at: [hand, 3.5, 20], flat: true, fingers: AHEAD, pole: [-0.5, -0.5, 0.8] },
  legs: { R: { at: [26, 7, -15], pole: worldPole(lean - curve / 2, 0.7, 0.3, 1) }, L: { at: [-82, 8, -9] } },
  foot: { R: 10, L: 168 },
});

const DEEP_ARMS: Reach = { on: 'chest', at: [21, -12, 3], flat: true, fingers: [0.2, 1, 0], pole: [0.2, -1, 1.1] };
const DEEP_TOP: Pose = { ...standWide(DEEP_ARMS, 18, 22) };
const DEEP: Pose = { ...DEEP_TOP, pelvis: [-18, 25, 0], lean: 32, neck: -12, legs: { at: [0, 7, 18], pole: kneesAhead(32, 0.55) } };

const pendulum = (swing: number, bend: number): Pose => ({
  ...STAND,
  pelvis: [-0.5, 90.5, 0],
  lean: -swing * 0.05,
  arms: { L: { at: [12, 126, -42], flat: true, fingers: [0.5, 0.8, 0], pole: [-0.5, -0.8, 0.3] }, R: { swing: 8, spread: 26, bend: 20 } },
  legs: { L: { at: [0, 7, -7] }, R: { swing, bend } },
  foot: { L: 0, R: -8 },
});

/* ---------- Hanging ---------- */

const hangTip = onToes(44, [-6, 9]);
const HANG_ON_TOES: Pose = {
  pelvis: [-0.5, 99, 0], lean: 0, neck: -2, shrug: 0.8, arms: { at: [0, 205, 24], pole: [0.2, -1, 0.6] },
  legs: { at: hangTip.at }, foot: hangTip.foot,
};
const HANG_FREE: Pose = { ...HANG_ON_TOES, pelvis: [-2, 93.6, 0], shrug: 6.5, neck: 6, legs: { at: [-27, 27, 9] }, foot: -72 };

/* ---------- With equipment ---------- */

const PULLED = clean([20, 126, 21], { pelvis: [1, 90.2, 0], lean: -2, legs: { at: [0, 7, 15] } }, [-0.5, 0.5, 1]);

/** Turkish get-up, kettlebell straight above the right shoulder */
const getUp = (pelvis: V3, lean: number, bell: V3, support: V3, left: V3, foot: number, change: Partial<Pose> = {}): Pose => ({
  pelvis,
  lean,
  neck: 6,
  arms: { R: { at: bell }, L: { at: support, pole: [0, -0.3, 1] } },
  legs: { R: { at: [38, 7, 12] }, L: { at: left } },
  foot: { R: 0, L: foot },
  ...change,
});
const TGU_LYING = getUp([0, 10, 0], -90, [-45, 70, 18], [-17, 5, -57], [82, 10, -17], 76);
const TGU_SIT = getUp([0, 11.5, 0], -27, [-20, 111.5, 18], [-33, 5, -36], [82, 10, -17], 76);
const TGU_BRIDGE = getUp([5, 33, 0], -50, [-29, 122, 18], [-33, 5, -36], [28, 13, -19], 12);
const TGU_SWEEP = getUp([-3, 45, 0], -8, [-9, 149.5, 18], [-26, 37, -32], [-24, 18, -14], -60);
const TGU_KNEEL = getUp([-4, 49.5, 0], 0, [-3, 154.5, 18], [2, 37, -27], [-45, 9, -10], -192);
const TGU_RISE = getUp([21, 75, 0], 8, [27, 179.5, 18], [30, 62, -27], [-4, 17, -10], -40);
const TGU_STAND = getUp([37.5, 90.6, 0], 1, [38.5, 196, 18], [41, 76.5, -27], [38, 7, -10], 0);

const RACK: Reach = { on: 'chest', at: [12, 5, 25], pole: [0.5, -1, 0.3] };
const PRESSED: Reach = { on: 'chest', at: [1, 55.5, 18], pole: [0.5, -1, 0.3] };
const THRUST_TOP = standWide(RACK, 14, 12);
const THRUST_LOW: Pose = { ...THRUST_TOP, pelvis: [-20, 42, 0], lean: 28, neck: -8, legs: { at: [0, 7, 14], pole: kneesAhead(28, 0.32) } };
const THRUST_LOCK: Pose = { ...THRUST_TOP, arms: PRESSED };

const renegade = pushup({ grip: true, surface: 6, low: 28, width: 18, behind: 10 });
const RENEGADE = (right: V3): Pose => ({
  ...renegade.top,
  pivot: undefined,
  arms: { L: { ...renegade.hands, at: [renegade.hands.at[0], renegade.hands.at[1], -18] }, R: { at: right, pole: [-1, -0.6, 0.15] } },
  legs: { at: [-78, 17, 18] },
});

const passThrough = (swing: number, spread: number): Pose => ({ ...STAND, legs: { at: [0, 7, 11] }, arms: { swing, spread, bend: 3 } });

export const FULL_MOVES: Record<string, MoveSpec> = {
  silent_burpee: {
    ...flow([TALL, HANDS_DOWN, PLANK, REACH_UP], ['inhale', 'inhale', 'exhale', 'exhale']),
    via: {
      0: [ARMS_FRONT],
      1: [CROUCH],
      2: [RIGHT_MOVING, ONE_BACK, LEFT_MOVING],
      3: [LEFT_MOVING, ONE_BACK, RIGHT_MOVING, HANDS_DOWN, CROUCH, ARMS_FRONT],
    },
    seconds: [0.9, 1.3, 1.8, 3],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, plankSag),
  },
  burpee_jump: {
    ...flow([TALL, HANDS_DOWN, PLANK, JUMP], ['inhale', 'inhale', 'exhale', 'exhale']),
    via: { 0: [TOUCH_DOWN, LANDING], 1: [CROUCH], 2: [BOTH_MOVING], 3: [BOTH_MOVING, HANDS_DOWN, CROUCH, RISING, REACH_UP] },
    seconds: [1, 0.8, 0.55, 1.5],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, plankSag),
  },
  jumping_jacks: {
    ...outBack(JACK_CLOSED, JACK_OPEN),
    via: { 1: [jack(24, 82, 5)], 3: [jack(24, 82, 5)] },
    seconds: [0.16, 0.42, 0.16, 0.42],
    bestView: 'front',
    trace: 'gripR',
    fault: fault({ mistake: 0, view: 'side', joint: 'ankleR' }, (pose) => ({ ...pose, foot: 20, pelvis: [pose.pelvis[0] - 3, pose.pelvis[1] - 1, 0] })),
  },
  high_knees: {
    ...flow([RUN_START, run('R'), run('L'), RUN_START], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 2: [RUN_MID], 3: [RUN_MID, run('R'), RUN_MID, run('L'), RUN_MID, run('R')] },
    seconds: [0.3, 0.32, 0.36, 1.5],
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose, effort) => ({ ...pose, lean: pose.lean - 20 * effort, pelvis: [pose.pelvis[0] + 5 * effort, pose.pelvis[1], 0] })),
  },
  skater_hops: {
    ...flow([skater('R'), SKATE_AIR('L'), skater('L'), skater('R')], ['hold', 'exhale', 'inhale', 'exhale']),
    via: { 3: [{ ...skater('L') }, SKATE_AIR('R')] },
    seconds: [0.45, 0.42, 0.42, 1.25],
    bestView: 'front',
    fault: fault({ mistake: 0, view: 'front', joint: 'kneeR' }, (pose) => {
      const legs = pose.legs as { L: Reach; R: Reach };
      return { ...pose, legs: { L: { ...legs.L, pole: [1, 0, -0.55] }, R: { ...legs.R, pole: [1, 0, -0.55] } } };
    }),
  },
  inchworm: {
    ...flow([INCH_TALL, INCH_FOLD, last(INCH_OUT), INCH_TALL], ['hold', 'inhale', 'exhale', 'inhale']),
    via: { 1: [INCH_LEAN, INCH_MID], 2: INCH_OUT.slice(0, -1), 3: [...INCH_OUT.slice(0, -1).reverse(), INCH_FOLD, INCH_MID, INCH_LEAN] },
    seconds: [0.6, 1.3, 2.8, 4],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose) => {
      const flat = Math.min(1, Math.max(0, (62 - pose.pelvis[1]) / 18));
      return { ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] - 13 * flat, 0], lean: pose.lean - 15 * flat, curve: -28 * flat };
    }),
  },
  bear_crawl: {
    ...flow([CRAWL_REST, CRAWL_R, CRAWL_L, CRAWL_REST], ['hold', 'exhale', 'inhale', 'hold']),
    via: { 1: [CRAWL_TO_R], 2: [CRAWL_TO_L], 3: [CRAWL_TO_R, CRAWL_R, CRAWL_TO_L, CRAWL_L] },
    seconds: [0.6, 0.8, 1, 2.6],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [pose.pelvis[0], pose.pelvis[1] + 20 * effort, 0], lean: pose.lean + 24 * effort })),
  },

  joint_circles: {
    ...flow([roll(1), armCircle(1), hipCircle(1), extremities(1)], ['inhale', 'exhale', 'inhale', 'exhale']),
    via: {
      0: [roll(0), ...series(16, roll).slice(0, -1)],
      1: series(14, armCircle).slice(0, -1),
      2: [hipCircle(0), ...series(12, hipCircle).slice(0, -1)],
      3: [extremities(0), ...series(16, extremities).slice(0, -1)],
    },
    seconds: [3, 3.2, 3.4, 3.4],
    fault: shrugged({ mistake: 2 }, 8),
  },
  cat_cow: {
    ...flow([spine(0, -6), spine(-52, -22), spine(66, 34), spine(0, -6)], ['hold', 'inhale', 'exhale', 'inhale']),
    seconds: [0.7, 3, 3.2, 1.8],
    thirdView: 'quarter',
    trace: 'waist',
    fault: headOff({ mistake: 0 }, -46),
  },
  worlds_greatest_stretch: {
    ...flow([WGS_LUNGE, WGS_ELBOW, WGS_SKY, WGS_BACK], ['inhale', 'inhale', 'exhale', 'exhale']),
    via: { 0: [{ ...WGS_LUNGE }], 1: [{ ...WGS_ELBOW }], 2: [WGS_LUNGE, WGS_SWEEP, { ...WGS_SKY }], 3: [WGS_SWEEP, WGS_LUNGE, { ...WGS_BACK }] },
    seconds: [2.6, 2.4, 3.8, 4],
    alternate: true,
    thirdView: 'quarter',
    fault: fault({ mistake: 1, view: 'front', joint: 'kneeR' }, (pose) => {
      const legs = pose.legs as { L: Reach; R: Reach };
      return { ...pose, legs: { L: legs.L, R: { ...legs.R, pole: kneesAhead(pose.lean, -0.8) } } };
    }),
  },
  ankle_wall_mobility: {
    ...outBack(ANKLE_BACK, ANKLE_FORWARD),
    alternate: true,
    fromBehind: true,
    trace: 'kneeR',
    gear: [wall(ANKLE_WALL, 168)],
    fault: fault({ mistake: 0, view: 'side', joint: 'ankleR' }, (pose, effort) => {
      const lifted = onToes(30 * effort, [0, 9]);
      const legs = pose.legs as { L: Reach; R: Reach };
      return { ...pose, legs: { L: legs.L, R: { at: lifted.at } }, foot: { R: lifted.foot, L: 168 } };
    }),
  },
  doorway_chest_stretch: {
    ...isometric(doorway(-3, 0), doorway(11, 24)),
    bestView: 'third',
    gear: [JAMB],
    fault: arched({ mistake: 0 }, 48),
  },
  hip_flexor_stretch: {
    ...flow([HIP_START, HIP_TUCK, HIP_OPEN, HIP_START], ['hold', 'enter', 'enter', 'release']),
    via: { 2: [HIP_ARM], 3: [HIP_ARM] },
    seconds: [0.9, 1.3, 1.9, 4.4],
    alternate: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'waist' }, { ...HIP_OPEN, pelvis: [22, 41.5, 0], curve: -48, lean: -8 }),
  },
  hamstring_stretch: {
    ...flow([reachToes(2, [40, 24, 15]), reachToes(-3, [38, 25, 15]), reachToes(44, [73, 24, 12]), reachToes(2, [40, 24, 15])], ['hold', 'enter', 'enter', 'release']),
    seconds: [0.9, 1.1, 1.8, 4.4],
    alternate: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'waist' }, reachToes(36, [72, 22, 12], 74)),
  },
  open_book: {
    ...outBack(page(0), last(PAGES)),
    via: { 1: PAGES.slice(0, -1), 3: PAGES.slice(0, -1).reverse() },
    trace: 'gripL',
    fault: fault({ mistake: 0, view: 'side', joint: 'kneeL' }, (pose, effort) => ({ ...pose, legs: { R: { swing: 82, bend: 90 }, L: { swing: 82, spread: -10 + 52 * effort, bend: 90 } } })),
  },
  wrist_prep: {
    ...flow([wristLean(0), wristLean(13), wristLean(13), wristLean(0)], ['hold', 'inhale', 'hold', 'exhale']),
    via: { 3: [wristLean(4), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => wristLean(4 + 5 * Math.sin((k * Math.PI) / 4), 5 * Math.cos((k * Math.PI) / 4)))] },
    seconds: [0.9, 2, 1.6, 4],
    thirdView: 'quarter',
    trace: 'shoulderR',
    fault: toward({ mistake: 0, view: 'side', joint: 'wristR' }, { ...wristLean(26), lean: 88 }),
  },
  child_pose_breathing: {
    ...flow([CHILD, CHILD_FULL, { ...CHILD_FULL }, CHILD], ['hold', 'inhale', 'hold', 'exhale']),
    seconds: [0.8, 4, 1, 6],
    fault: shrugged({ mistake: 1, view: 'third' }, 9),
  },
  dead_hang: {
    ...isometric(HANG_ON_TOES, HANG_FREE),
    fromBehind: true,
    gear: pullupBar(0, 205),
    fault: headOff({ mistake: 1 }, -44),
  },

  deep_squat_hold: {
    ...isometric(DEEP_TOP, DEEP),
    angle: 'knee',
    bestView: 'third',
    fault: fault({ mistake: 0, view: 'side', joint: 'ankleR' }, (pose, effort) => {
      const lifted = onToes(34 * effort, [0, 18]);
      return { ...pose, pelvis: [pose.pelvis[0] + 8 * effort, pose.pelvis[1] + 2, 0], legs: { at: lifted.at, pole: kneesAhead(32, 0.55) }, foot: lifted.foot };
    }),
  },
  hip_90_90: {
    ...flow([switchLegs(0), switchLegs(1), switchLegs(-1), switchLegs(0)], ['hold', 'exhale', 'exhale', 'inhale']),
    via: { 2: [switchLegs(0)] },
    seconds: [0.7, 1.6, 2.8, 1.5],
    bestView: 'front',
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose) => ({ ...pose, curve: 52, neck: 20, pelvis: [pose.pelvis[0], 11, 0] })),
  },
  pigeon_stretch: {
    ...isometric(pigeon(30, 37), pigeon(78, 86, 14)),
    alternate: true,
    thirdView: 'quarter',
    fault: toward({ mistake: 0, view: 'side', joint: 'waist' }, pigeon(58, 70, 70)),
  },
  downward_dog: {
    ...isometric(DOG_REST, DOG),
    align: ['hipR', 'shoulderR', 'wristR'],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose, effort) => ({ ...pose, curve: 56 * effort, neck: 16 })),
  },
  thread_the_needle: {
    ...outBack(NEEDLE_REST, NEEDLE),
    alternate: true,
    thirdView: 'quarter',
    bestView: 'third',
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...NEEDLE, pelvis: [-26, 38, 0], lean: 100 }),
  },
  leg_swings: {
    ...flow([pendulum(5, 30), pendulum(66, 8), pendulum(-34, 22), pendulum(5, 30)], ['hold', 'exhale', 'inhale', 'exhale']),
    via: { 2: [pendulum(8, 36)] },
    seconds: [0.3, 0.75, 1.2, 0.6],
    trace: 'ankleR',
    gear: [{ kind: 'box', min: [-50, 0, -52], max: [60, 178, -46] }],
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose) => {
      const { swing } = (pose.legs as { R: Angles }).R;
      return { ...pose, lean: -swing * 0.32, curve: swing > 0 ? swing * 0.6 : swing * 1.1 };
    }),
  },
  band_dislocates: {
    ...flow([passThrough(10, 28), passThrough(180, 32), passThrough(318, 36), passThrough(10, 28)], ['hold', 'inhale', 'exhale', 'inhale']),
    via: { 3: [passThrough(180, 32)] },
    seconds: [0.5, 1.7, 1.5, 3],
    trace: 'gripR',
    bestView: 'third',
    gear: [{ kind: 'band', through: ['gripL', 'gripR'] }],
    fault: armsOff({ mistake: 0, view: 'front' }, { bend: 62 }),
  },

  kb_snatch: {
    ...flow([HIKE, PULLED, LOCKED, PULLED], ['inhale', 'exhale', 'exhale', 'inhale']),
    seconds: [0.8, 0.5, 0.7, 0.7],
    trace: 'gripR',
    gear: [{ kind: 'kettlebell', hold: 'rack', side: 'R' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose) => ({ ...pose, curve: Math.max(0, pose.lean) * 0.95, neck: 10 })),
  },
  kb_turkish_getup: {
    ...flow([TGU_LYING, TGU_SIT, TGU_KNEEL, TGU_STAND], ['inhale', 'exhale', 'inhale', 'exhale']),
    via: { 0: [TGU_RISE, TGU_KNEEL, TGU_SWEEP, TGU_BRIDGE, TGU_SIT], 2: [TGU_BRIDGE, TGU_SWEEP], 3: [TGU_RISE] },
    seconds: [5.4, 1.8, 2.8, 2],
    thirdView: 'quarter',
    gear: [{ kind: 'kettlebell', hold: 'rack', side: 'R' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'elbowR' }, (pose, effort) => {
      const arms = pose.arms as { L: Reach; R: Reach };
      const [x, y, z] = arms.R.at;
      return { ...pose, arms: { L: arms.L, R: { at: [x + 24 * effort, y - 20 * effort, z + 6 * effort] } } };
    }),
  },
  db_thruster: {
    ...flow([THRUST_TOP, THRUST_LOW, THRUST_LOCK, THRUST_TOP], ['hold', 'inhale', 'exhale', 'inhale']),
    via: { 2: [{ ...THRUST_TOP, pelvis: [-5, 82, 0], lean: 8 }] },
    seconds: [0.5, 1.5, 1.1, 1.1],
    angle: 'knee',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'neck' }, (pose) => ({ ...pose, lean: pose.lean * 1.9, curve: pose.lean * 0.9 })),
  },
  db_renegade_row: {
    ...upDown(RENEGADE(renegade.hands.at), RENEGADE([14, 46, 22])),
    alternate: true,
    load: 'gripR',
    trace: 'gripR',
    thirdView: 'quarter',
    gear: [{ kind: 'dumbbells', hold: 'along' }],
    fault: fault({ mistake: 0, view: 'front', joint: 'pelvis' }, (pose, effort) => ({ ...pose, roll: 26 * effort, pelvis: [pose.pelvis[0], pose.pelvis[1] + 3 * effort, -5 * effort] })),
  },
};
