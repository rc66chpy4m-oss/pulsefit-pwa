import {
  ALL_FOURS,
  ARMS_DOWN,
  KNEEL,
  KNEELING_LEG,
  STAND,
  arched,
  backOff,
  bench,
  bridge,
  chair,
  downUp,
  fault,
  flow,
  heelsUp,
  hinge,
  isometric,
  kneesAhead,
  kneesIn,
  onToes,
  outBack,
  rounded,
  standWide,
  toward,
  upDown,
} from '../kit';
import type { Angles, Gear, MoveSpec, Pose, Reach, V3 } from '../types';

const ANKLE_Y = 7;
const WEIGHTS: Gear[] = [{ kind: 'dumbbells', hold: 'along' }];

/* ---------- Squats ---------- */

interface Squat {
  stance?: number;
  /** Knees and toes turned out */
  out?: number;
  top?: Partial<Pose>;
}
/** Standing, then down: the whole foot stays on the floor and the shoulders stay over it */
function squat(depth: readonly [number, number], lean: number, arms: readonly [Pose['arms'], Pose['arms']], { stance = 13, out = 12, top }: Squat = {}): [Pose, Pose] {
  const up = standWide(arms[0], stance, out);
  return [
    { ...up, ...top },
    { ...up, pelvis: [depth[0], depth[1], 0], lean, neck: -lean * 0.3, arms: arms[1], legs: { at: [0, ANKLE_Y, stance], pole: kneesAhead(lean, Math.sin((out * 1.6 * Math.PI) / 180)) } },
  ];
}
/** Arms straight ahead whatever the lean of the trunk */
const ahead = (lean: number, bend = 6): Angles => ({ swing: lean + 88, spread: 2, bend });
const hanging = (lean: number, extra: Partial<Angles> = {}): Angles => ({ swing: lean, spread: 7, bend: 5, ...extra });
const KNEE = { angle: 'knee' } as const;

const CLASPED: Reach = { on: 'chest', at: [17, -9, 3], pole: [0.1, -1, 0.7] };
const HEAD_HELD: Reach = { on: 'chest', at: [17, -11, 3.5], pole: [0.15, -1, 0.4] };
const HORNS: Reach = { on: 'chest', at: [18, -15, 5], pole: [0.15, -1, 0.5] };
const RACKED: Reach = { on: 'chest', at: [14, -2, 21], flat: true, fingers: [-0.5, 0.4, -0.3], pole: [1, -0.25, 0.1] };
const ON_BACK: Reach = { on: 'chest', at: [-7, -5, 34], pole: [-0.55, -1, 0.2] };

const classic = squat([-22, 43], 38, [{ swing: 12, spread: 6, bend: 10 }, ahead(38)]);
const tempo = squat([-22, 40], 40, [CLASPED, CLASPED]);
const sumo = squat([-11, 47], 20, [CLASPED, CLASPED], { stance: 38, out: 38 });
const goblet = squat([-19, 37], 28, [HEAD_HELD, HEAD_HELD], { stance: 17, out: 22 });
const kbGoblet = squat([-20, 36], 30, [HORNS, HORNS], { stance: 17, out: 22 });
const back = squat([-25, 42], 44, [ON_BACK, ON_BACK], { stance: 16, out: 18 });
const front = squat([-18, 40], 24, [RACKED, RACKED], { stance: 16, out: 18 });

/* One leg */
const oneLeg = (pelvis: readonly [number, number], lean: number, arms: Pose['arms'], free: Angles): Pose => ({
  pelvis: [pelvis[0], pelvis[1], 3],
  lean,
  neck: -lean * 0.25,
  arms,
  legs: { R: { at: [0, ANKLE_Y, 5], pole: kneesAhead(lean) }, L: free },
  foot: { R: 0, L: 4 },
});
const WALL_HAND = (y: number): Pose['arms'] => ({ R: ahead(0), L: { at: [22, y, -44], flat: true, fingers: [0.6, 0.8, 0], pole: [-0.5, -0.8, 0.3] } });
const ASSISTED = oneLeg([-0.5, 90.4], 2, WALL_HAND(118), { swing: 34, spread: -2, bend: 4 });
const ASSISTED_LOW = oneLeg([-21, 31], 36, { ...(WALL_HAND(76) as { L: Reach; R: Angles }), R: ahead(36) }, { swing: 122, spread: -2, bend: 4 });
const PISTOL = oneLeg([-0.5, 90.4], 2, ahead(2), { swing: 34, spread: -2, bend: 4 });
const PISTOL_LOW = oneLeg([-21, 27], 42, ahead(42), { swing: 126, spread: -2, bend: 4 });
const SHRIMP_ARMS = (lean: number): Pose['arms'] => ({ R: ahead(lean), L: { on: 'ankle', at: [1, 12, 1], pole: [-1, 0, 0.4] } });
const SHRIMP: Pose = { ...oneLeg([-1, 90.2], 8, SHRIMP_ARMS(8), { swing: 2, bend: 138 }), foot: { R: 0, L: 60 } };
const SHRIMP_LOW: Pose = { ...oneLeg([-15, 45.5], 27, SHRIMP_ARMS(27), { swing: 5, bend: 142 }), foot: { R: 0, L: 60 } };

/* Jumps */
const LAND_ARMS: Angles = { swing: 14, spread: 8, bend: 16 };
const QUARTER: Pose = { ...classic[1], pelvis: [-13, 66, 0], lean: 27, arms: { swing: -18, spread: 8, bend: 12 } };
const LOADED: Pose = { ...classic[1], pelvis: [-20, 51, 0], lean: 40, arms: { swing: -14, spread: 8, bend: 12 } };
const takeoff = onToes(46, [0, 13]);
const TAKEOFF: Pose = { ...classic[0], pelvis: [6, 98.5, 0], lean: 3, arms: { swing: 120, spread: 8, bend: 12 }, legs: { at: takeoff.at }, foot: takeoff.foot };
const AIR: Pose = { ...classic[0], pelvis: [6, 123, 0], lean: 1, arms: { swing: 172, spread: 8, bend: 6 }, legs: { at: [6, 40, 13] }, foot: -58 };
const LANDED: Pose = { ...classic[1], pelvis: [-16, 60, 0], lean: 32, arms: LAND_ARMS };

/* ---------- Lunges ---------- */

const REAR = -41;
/** Hips between both feet; `low` is their height */
const split = (x: number, low: number, arms: Pose['arms'], lean = 3): Pose => ({
  pelvis: [x, low, 0],
  lean,
  arms,
  legs: { R: { at: [x + 38, ANKLE_Y, 9] }, L: { at: [x + REAR, 15, -9] } },
  foot: { R: 0, L: -54 },
});
const HANDS_ON_HIPS: Reach = { on: 'hips', at: [5, 9, 16], pole: [-0.35, 0.1, 1] };
const TOGETHER = (arms: Pose['arms']): Pose => ({ ...STAND, arms, legs: { R: { at: [0, ANKLE_Y, 9] }, L: { at: [0, ANKLE_Y, -9] } }, foot: { R: 0, L: 0 } });

const STEP_BACK = split(-38, 50, HANDS_ON_HIPS);
const STEP_BACK_WAY: Pose = { ...TOGETHER(HANDS_ON_HIPS), pelvis: [-13, 82, 0], legs: { R: { at: [0, ANKLE_Y, 9] }, L: { at: [-40, 18, -9] } }, foot: { R: 0, L: -34 } };
const LUNGING: readonly [Angles, Angles] = [{ swing: 4, spread: 9, bend: 12 }, { swing: 6, spread: 9, bend: 12 }];
/** The left toes stay in place and the heel comes up */
const rearToes = onToes(50, [-4, -9]);
const stepForward = (arms: readonly [Pose['arms'], Pose['arms']]): { start: Pose; way: Pose; low: Pose } => ({
  start: { ...TOGETHER(arms[0]), legs: { R: { at: [-4, ANKLE_Y, 9] }, L: { at: [-4, ANKLE_Y, -9] } }, pelvis: [-4.5, 90.6, 0] },
  way: { ...TOGETHER(arms[0]), pelvis: [13, 84, 0], legs: { R: { at: [44, 18, 9] }, L: { at: [-3, 9, -9] } }, foot: { R: 14, L: -14 } },
  low: { pelvis: [45, 50, 0], lean: 3, arms: arms[1], legs: { R: { at: [83, ANKLE_Y, 9] }, L: { at: rearToes.at } }, foot: { R: 0, L: rearToes.foot } },
});
const FORWARD = stepForward(LUNGING);
const WALKING = stepForward([{ swing: 1, spread: 8, bend: 5 }, { swing: 3, spread: 8, bend: 5 }]);
/** Coming back up, the left foot swings through while the ground rolls back under the right one */
const WALK_THROUGH: Pose = { ...WALKING.start, pelvis: [14, 80, 0], legs: { R: { at: [34, ANKLE_Y, 9] }, L: { at: [-6, 20, -9] } }, foot: { R: 0, L: -36 } };

const AIR_SPLIT = (front: 'L' | 'R', x: number): Pose => {
  const ahead: V3 = [x, 36, front === 'R' ? 9 : -9];
  const behind: V3 = [-x - 4, 40, front === 'R' ? -9 : 9];
  return {
    pelvis: [0, 108, 0], lean: 3, arms: { swing: 36, spread: 12, bend: 62 },
    legs: front === 'R' ? { R: { at: ahead }, L: { at: behind } } : { L: { at: ahead }, R: { at: behind } },
    foot: -48,
  };
};
const LUNGE_R: Pose = { ...split(0, 50, { swing: 12, spread: 12, bend: 66 }) };
const LUNGE_L: Pose = { ...LUNGE_R, legs: { L: { at: [38, ANKLE_Y, -9] }, R: { at: [REAR, 15, 9] } }, foot: { L: 0, R: -54 } };
const PUSH_OFF = (from: Pose): Pose => ({ ...from, pelvis: [0, 79, 0] });

/* Rear foot on a chair */
const bulgarian = (y: number, lean: number, arms: Pose['arms'], x = -6): Pose => ({
  pelvis: [x, y, 0],
  lean,
  neck: -lean * 0.3,
  arms,
  legs: { R: { at: [31, ANKLE_Y, 9] }, L: { at: [-63, 51, -9], pole: [0.25, -1, 0] } },
  foot: { R: 0, L: 168 },
});
const REAR_CHAIR = chair(-96, -58, 'none');

/* Side to side */
const sideArms = CLASPED;
const SIDE_START: Pose = { ...STAND, pelvis: [-0.5, 90.6, 0], arms: sideArms, legs: { R: { at: [0, 7, 10] }, L: { at: [0, 7, -10] } } };
const SIDE_WAY: Pose = { ...SIDE_START, pelvis: [-4, 80, 28], lean: 12, legs: { R: { at: [3, 18, 46] }, L: { at: [0, 7, -10] } } };
const SIDE_LOW: Pose = { ...SIDE_START, pelvis: [-19, 50, 59], lean: 36, neck: -10, legs: { R: { at: [0, 7, 74], pole: kneesAhead(36, 0.1) }, L: { at: [0, 7, -10], pole: kneesAhead(36) } } };
const cossack = (z: number, y: number, x: number, lean: number): Pose => ({
  pelvis: [x, y, z],
  lean,
  neck: -lean * 0.3,
  arms: ahead(lean, 10),
  legs: { R: { at: [0, 7, 50], pole: kneesAhead(lean, 0.35) }, L: { at: [0, 7, -50], pole: kneesAhead(lean) } },
  toesOut: 20,
});

/* ---------- Hips ---------- */

const BRIDGE_FEET = (x = 36): Pose['legs'] => ({ at: [x, ANKLE_Y, 10] });
const BRIDGE_LOW = bridge(0, BRIDGE_FEET());
const BRIDGE_HIGH = bridge(25, BRIDGE_FEET());
const SINGLE_LOW = bridge(0, { R: { at: [36, ANKLE_Y, 7] }, L: { swing: 46, bend: 4 } }, { R: 0, L: 30 });
const SINGLE_HIGH = bridge(25, { R: { at: [36, ANKLE_Y, 7] }, L: { swing: 1, bend: 4 } }, { R: 0, L: 30 });

const walkout = (rise: number, right: number, left: number, up?: 'R' | 'L'): Pose =>
  bridge(rise, { R: { at: [right, up === 'R' ? 15 : 7.5, 9] }, L: { at: [left, up === 'L' ? 15 : 7.5, -9] } }, 14 + (Math.max(right, left) - 36) * 0.5);
const OUT = [
  walkout(24, 47, 36, 'R'), walkout(23, 58, 36), walkout(21, 58, 47, 'L'), walkout(19, 58, 58),
  walkout(16, 68, 58, 'R'), walkout(13, 79, 58), walkout(11, 79, 68, 'L'), walkout(9, 79, 79),
];
const SLIDE_LONG = bridge(7, { at: [79, 8, 9] }, 30);
const SLIDE_SHORT = bridge(24, { at: [37, 8, 9] }, 14);

/** Shoulder blades on the edge of a bench */
const thrust = (rise: number, arms: Pose['arms'], neck: number): Pose => {
  const a = (rise * Math.PI) / 180;
  return { pelvis: [-46 + 45 * Math.cos(a), 50 + 45 * Math.sin(a), 0], pivot: [-46, 50, 0], lean: -90 - rise, neck, arms, legs: { at: [41, ANKLE_Y, 13] } };
};
const ON_BAR: Reach = { on: 'hips', at: [13, 3, 25], pole: [-0.5, -0.4, 1] };
const THRUST_BENCH: Gear[] = [
  { kind: 'pad', from: [-74, 39.4, 0], to: [-48, 39.4, 0], half: 46 },
  ...[-38, 38].flatMap((z) => [-70, -52].map((x): Gear => ({ kind: 'rod', from: [x, 36, z], to: [x, 1, z], r: 1.8 }))),
];

/* Hip hinges. Hands stay close to the legs, so the arms point slightly backward. */
const HOLD_FRONT: Angles = { swing: 9, spread: 4, bend: 4 };
const rdl = (lean: number, y: number, stance = 10): [Pose, Pose] => [
  { ...STAND, arms: HOLD_FRONT },
  hinge([-27, y], lean, { swing: lean - 7, spread: 5, bend: 4 }, stance),
];
const DB_RDL = rdl(70, 84);
const BB_RDL = rdl(66, 83.5, 12);
const PULL_BAR = (swing: number): Angles => ({ swing, spread: 9, bend: 3 });
const DEADLIFT_FLOOR = hinge([-30, 62], 62, PULL_BAR(63), 11);
const DEADLIFT_KNEE = hinge([-29, 76], 52, PULL_BAR(57), 11);
const LOCKOUT: Pose = { ...STAND, lean: -1, arms: PULL_BAR(9), legs: { at: [0, ANKLE_Y, 11] } };

const standingHinge = (lean: number, free: Angles): Pose => ({
  pelvis: [-0.5 - lean * 0.09, 90.6 - lean * 0.03, 3],
  lean,
  neck: -lean * 0.15,
  arms: hanging(lean),
  legs: { R: { at: [0, ANKLE_Y, 5], pole: kneesAhead(lean) }, L: free },
  foot: { R: 0, L: 10 },
});

const swingArms = (swing: number): Angles => ({ swing, spread: -14, bend: 4 });
const HIKE: Pose = { ...hinge([-27, 79], 60, swingArms(32), 17), legs: { at: [0, 7, 17], pole: kneesAhead(60) } };
const SNAP: Pose = { ...standWide(swingArms(58), 17), lean: -1 };
const FLOAT: Pose = { ...SNAP, arms: swingArms(88) };
const FALL: Pose = { ...SNAP, pelvis: [-3, 89, 0], lean: 5, arms: swingArms(36) };

const BEND_LEG = (swing: number): Pose['legs'] => ({ L: KNEELING_LEG, R: { swing, bend: 90 } });
const LIFTED: Pose = { ...ALL_FOURS, legs: BEND_LEG(-6), foot: { L: 74, R: 6 } };
const FOURS: Pose = { ...ALL_FOURS, legs: BEND_LEG(81), foot: 74 };

/** Straight from knees to head, turning around the knees */
const nordic = (fall: number, arms: Angles): Pose => {
  const a = (fall * Math.PI) / 180;
  return { ...KNEEL, pelvis: [43 * Math.sin(a), 6.5 + 43 * Math.cos(a), 0], pivot: [0, 6.5, 0], lean: fall, arms, legs: { at: [-40.9, 8, 10] } };
};

/* ---------- Calves ---------- */

const calf = (degrees: number, arms: Pose['arms'], ground = 0, stance = 9): Pose => {
  const { at, foot } = onToes(degrees, [0, stance], ground);
  return { pelvis: [at[0] - 0.5 + degrees * 0.03, at[1] + 83.7, 0], lean: 1, arms, legs: { at }, foot };
};
const CALF_STEP: Gear = { kind: 'box', min: [6, 0, -30], max: [44, 9.4, 30] };
const wallCalf = (degrees: number): Pose => {
  const { at, foot } = onToes(degrees, [0, 5], 9.4);
  return {
    pelvis: [at[0] - 0.5, at[1] + 83.7, 3],
    lean: 3,
    arms: { at: [47, 132 + degrees * 0.18, 18], flat: true, fingers: [0, 1, 0], pole: [-0.4, -1, 0.5] },
    legs: { R: { at }, L: { swing: 4, bend: 78 } },
    foot: { R: foot, L: 46 },
  };
};

/* ---------- Wall sit, step-up, bands ---------- */

const SIT_WALL: Gear = { kind: 'box', min: [-18, 0, -52], max: [-13, 178, 52] };
const WALL_STAND: Pose = { pelvis: [-1, 79, 0], lean: 0, arms: ARMS_DOWN, legs: { at: [41, ANKLE_Y, 10] } };
const WALL_SIT: Pose = { ...WALL_STAND, pelvis: [-1, 47.5, 0] };

const STEP = 40;
const STEP_ARMS: Angles = { swing: 8, spread: 9, bend: 24 };
const STEP_LOW: Pose = { pelvis: [-12, 88.5, 0], lean: 15, arms: STEP_ARMS, legs: { R: { at: [26, STEP + 7, 9] }, L: { at: [-19, 7.5, -9] } }, foot: { R: 0, L: -4 } };
const STEP_WAY: Pose = { ...STEP_LOW, pelvis: [13, 112, 0], lean: 16, legs: { R: { at: [26, STEP + 7, 9] }, L: { at: [-4, 42, -9] } }, foot: { R: 0, L: -30 } };
const STEP_HIGH: Pose = { ...STEP_LOW, pelvis: [25.5, STEP + 90.5, 0], lean: 2, legs: { R: { at: [26, STEP + 7, 9] }, L: { at: [26, STEP + 7, -9] } }, foot: { R: 0, L: 0 } };

/** Quarter squat moving sideways */
const lateral = (z: number, right: number, left: number, up?: 'R' | 'L'): Pose => ({
  pelvis: [-13, 70, z],
  lean: 26,
  neck: -8,
  arms: CLASPED,
  legs: { R: { at: [0, up === 'R' ? 13 : 7, right] }, L: { at: [0, up === 'L' ? 13 : 7, left] } },
});
const LAT_BASE = lateral(-11, 4, -26);
const LAT_OUT = lateral(0, 26, -26);
const LAT_IN = lateral(11, 26, -4);

const KICKBACK = (swing: number, bend: number): Pose => ({
  pelvis: [-4, 89.5, -2],
  lean: 16,
  neck: -4,
  arms: { at: [43, 91, 15], pole: [-0.3, -1, 0.5] },
  legs: { L: { at: [0, 7, -6] }, R: { swing, bend } },
  foot: { L: 0, R: 4 },
});

/* ---------- Machines ---------- */

const press = (reach: number): Pose => ({
  pelvis: [0, 33, 0],
  lean: -48,
  neck: 14,
  arms: { at: [7, 24, 23], pole: [-0.8, -0.6, 0.5] },
  legs: { at: [reach * 0.72, 33 + reach * 0.69, 13], pole: [0.15, 1, 0.3] },
  foot: 134,
});
const LEG_CURL = (bend: number): Pose => ({
  pelvis: [0, 62, 0],
  lean: 90,
  neck: -6,
  arms: { at: [66, 42, 17], pole: [-0.4, -0.6, 0.7] },
  legs: { swing: 2, bend },
  foot: 8,
});
const LEG_EXT = (bend: number): Pose => ({
  pelvis: [0, 58, 0],
  lean: -12,
  arms: { at: [-3, 46, 21], pole: [-1, 0, 0.3] },
  legs: { swing: 78, bend },
  foot: 4,
});
/** Padded roller that follows the ankles, on an arm turning around the knees */
const roller = (knee: V3): Gear[] => [
  { kind: 'rod', from: 'ankleL', to: 'ankleR', r: 4 },
  { kind: 'rod', from: knee, to: 'ankleR', r: 1.8 },
];

export const LEG_MOVES: Record<string, MoveSpec> = {
  bodyweight_squat: { ...downUp(...classic), ...KNEE, fault: kneesIn({ mistake: 0 }, 0.55) },
  tempo_squat: {
    ...downUp(...tempo),
    ...KNEE,
    trace: 'pelvis',
    fault: toward({ mistake: 2, view: 'side', joint: 'neck' }, { ...tempo[1], pelvis: [-31, 48, 0], lean: 74, legs: { at: [0, ANKLE_Y, 13], pole: kneesAhead(74, 0.3) } }),
  },
  sumo_squat: { ...downUp(...sumo), ...KNEE, bestView: 'front', fault: kneesIn({ mistake: 0 }, 0.05) },
  db_goblet_squat: {
    ...downUp(...goblet),
    ...KNEE,
    gear: [{ kind: 'dumbbell', along: 'trunk' }],
    fault: fault({ mistake: 0, view: 'side', joint: 'gripR' }, (pose, effort) => ({
      ...pose,
      lean: pose.lean + 12 * effort,
      arms: { ...HEAD_HELD, at: [17 + 24 * effort, -11 - 4 * effort, 3.5] },
    })),
  },
  kb_goblet_squat: {
    ...downUp(...kbGoblet),
    ...KNEE,
    gear: [{ kind: 'kettlebell', hold: 'horns' }],
    fault: heelsUp({ mistake: 2 }),
  },
  bb_back_squat: {
    ...downUp(...back),
    ...KNEE,
    gear: [{ kind: 'barbell', on: 'back' }],
    fault: rounded({ mistake: 2 }, 46),
  },
  bb_front_squat: {
    ...downUp(...front),
    ...KNEE,
    gear: [{ kind: 'barbell', on: 'front' }],
    fault: toward({ mistake: 0, view: 'side', joint: 'elbowR' }, { ...front[1], lean: 46, arms: { ...RACKED, pole: [0.1, -1, 0.1] } }),
  },
  wall_sit: {
    ...isometric(WALL_STAND, WALL_SIT),
    ...KNEE,
    gear: [SIT_WALL],
    fault: fault({ mistake: 0, view: 'side', joint: 'gripR' }, (pose, effort) => ({ ...pose, arms: { swing: 2 + 26 * effort, spread: 4, bend: 12 + 40 * effort } })),
  },
  jump_squat: {
    ...flow([QUARTER, LOADED, AIR, LANDED], ['inhale', 'hold', 'exhale', 'lower']),
    via: { 0: [classic[0]], 2: [TAKEOFF], 3: [{ ...TAKEOFF, arms: { swing: 90, spread: 10, bend: 20 } }] },
    seconds: [1.3, 0.35, 0.5, 0.6],
    trace: 'pelvis',
    fault: fault({ mistake: 0, view: 'side', joint: 'kneeR' }, (pose) => ({ ...pose, pelvis: pose.pelvis[1] < 84 ? [-1, 88, 0] : pose.pelvis, lean: Math.min(pose.lean, 8) })),
  },

  assisted_pistol_squat: {
    ...downUp(ASSISTED, ASSISTED_LOW),
    ...KNEE,
    gear: [{ kind: 'box', min: [-52, 0, -54], max: [84, 178, -48] }],
    fault: heelsUp({ mistake: 1 }),
  },
  pistol_squat: { ...downUp(PISTOL, PISTOL_LOW), ...KNEE, alternate: true, fault: heelsUp({ mistake: 0 }) },
  shrimp_squat: {
    ...downUp(SHRIMP, SHRIMP_LOW),
    ...KNEE,
    alternate: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'neck' }, { ...oneLeg([-20, 47], 66, SHRIMP_ARMS(66), { swing: 24, bend: 142 }), foot: { R: 0, L: 60 } }),
  },

  reverse_lunge: {
    ...downUp(TOGETHER(HANDS_ON_HIPS), STEP_BACK),
    via: { 1: [STEP_BACK_WAY], 3: [STEP_BACK_WAY] },
    ...KNEE,
    alternate: true,
    fault: toward({ mistake: 2, view: 'side', joint: 'neck' }, { ...STEP_BACK, lean: 44, curve: 40 }),
  },
  forward_lunge: {
    ...downUp(FORWARD.start, FORWARD.low),
    via: { 1: [FORWARD.way], 3: [FORWARD.way] },
    ...KNEE,
    alternate: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...FORWARD.low, pelvis: [34, 50, 0], legs: { R: { at: [50, ANKLE_Y, 9] }, L: { at: rearToes.at } } }),
  },
  db_walking_lunge: {
    ...downUp(WALKING.start, WALKING.low),
    via: { 1: [WALKING.way], 3: [WALK_THROUGH] },
    ...KNEE,
    alternate: true,
    gear: WEIGHTS,
    fault: toward({ mistake: 0, view: 'side', joint: 'neck' }, { ...WALKING.low, lean: 42, curve: 30, arms: { swing: 44, spread: 8, bend: 5 } }),
  },
  split_squat: {
    ...downUp(split(0, 81, CLASPED), split(0, 50, CLASPED)),
    ...KNEE,
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...split(0, 52, CLASPED), pelvis: [18, 52, 0], lean: 12 }),
  },
  bulgarian_split_squat: {
    ...downUp(bulgarian(80.5, 6, HANDS_ON_HIPS), bulgarian(50, 14, HANDS_ON_HIPS)),
    ...KNEE,
    gear: REAR_CHAIR,
    fault: toward({ mistake: 1, view: 'side', joint: 'kneeR' }, { ...bulgarian(50, 14, HANDS_ON_HIPS, -8), legs: { R: { at: [8, ANKLE_Y, 9] }, L: { at: [-63, 51, -9], pole: [0.25, -1, 0] } } }),
  },
  db_bulgarian_squat: {
    ...downUp(bulgarian(80.5, 9, hanging(9)), bulgarian(50, 20, hanging(20))),
    ...KNEE,
    gear: [...REAR_CHAIR, ...WEIGHTS],
    fault: rounded({ mistake: 1 }),
  },
  jump_lunge: {
    ...flow([LUNGE_R, AIR_SPLIT('L', 16), LUNGE_L, LUNGE_R], ['hold', 'exhale', 'lower', 'inhale']),
    via: { 1: [PUSH_OFF(LUNGE_R)], 2: [PUSH_OFF(LUNGE_L)], 3: [{ ...LUNGE_L }, PUSH_OFF(LUNGE_L), AIR_SPLIT('R', 16), PUSH_OFF(LUNGE_R)] },
    seconds: [0.5, 0.5, 0.45, 1.7],
    fault: fault({ mistake: 2, view: 'side', joint: 'neck' }, (pose) => ({ ...pose, lean: pose.lean + 34, curve: 24 })),
  },
  lateral_lunge: {
    ...downUp(SIDE_START, SIDE_LOW),
    via: { 1: [SIDE_WAY], 3: [SIDE_WAY] },
    ...KNEE,
    bestView: 'front',
    alternate: true,
    fault: fault({ mistake: 0, view: 'front', joint: 'kneeR' }, (pose) => ({ ...pose, legs: { ...(pose.legs as { L: Reach; R: Reach }), R: { ...(pose.legs as { R: Reach }).R, pole: [1, 0, -0.6] } } })),
  },
  cossack_squat: {
    ...downUp(cossack(0, 79.5, -1, 4), cossack(34, 37, -17, 32)),
    ...KNEE,
    bestView: 'front',
    alternate: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'neck' }, { ...cossack(34, 41, -26, 66) }),
  },
  chair_step_up: {
    ...upDown(STEP_LOW, STEP_HIGH),
    via: { 1: [STEP_WAY], 3: [STEP_WAY] },
    ...KNEE,
    alternate: true,
    gear: chair(6, 50, 'none', STEP),
    fault: toward({ mistake: 0, view: 'side', joint: 'neck' }, { ...STEP_HIGH, pelvis: [18, STEP + 86, 0], lean: 40, curve: 24 }),
  },

  glute_bridge: {
    ...upDown(BRIDGE_LOW, BRIDGE_HIGH),
    angle: 'hip',
    align: ['kneeR', 'hipR', 'shoulderR'],
    fault: backOff({ mistake: 0 }, 40),
  },
  single_leg_glute_bridge: {
    ...upDown(SINGLE_LOW, SINGLE_HIGH),
    alternate: true,
    angle: 'hip',
    align: ['kneeR', 'hipR', 'shoulderR'],
    fault: backOff({ mistake: 2 }, 40),
  },
  hamstring_walkout: {
    ...flow([walkout(25, 36, 36), OUT[7], { ...OUT[7] }, walkout(25, 36, 36)], ['hold', 'inhale', 'hold', 'exhale']),
    via: { 1: OUT.slice(0, 7), 3: OUT.slice(0, 7).reverse() },
    seconds: [0.7, 2.6, 0.9, 2.6],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pivot: undefined, pelvis: [pose.pelvis[0], Math.max(10, pose.pelvis[1] - 15 * effort), 0], lean: -92 })),
  },
  sliding_leg_curl: {
    ...upDown(SLIDE_LONG, SLIDE_SHORT),
    ...KNEE,
    thirdView: 'quarter',
    align: ['kneeR', 'hipR', 'shoulderR'],
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, bridge(3, { at: [37, 8, 9] }, 14)),
  },
  bench_hip_thrust: {
    ...upDown(thrust(-39, CLASPED, 12), thrust(0, CLASPED, 26)),
    angle: 'hip',
    align: ['kneeR', 'hipR', 'shoulderR'],
    gear: THRUST_BENCH,
    fault: arched({ mistake: 0 }, 48),
  },
  bb_hip_thrust: {
    ...upDown(thrust(-36, ON_BAR, 12), thrust(0, ON_BAR, 26)),
    angle: 'hip',
    align: ['kneeR', 'hipR', 'shoulderR'],
    gear: [...THRUST_BENCH, { kind: 'barbell', on: 'hips' }],
    fault: arched({ mistake: 0 }, 48),
  },
  donkey_kick: {
    ...upDown(FOURS, LIFTED),
    alternate: true,
    load: 'kneeR',
    trace: 'kneeR',
    align: ['hipR', 'shoulderR'],
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose, effort) => ({ ...pose, curve: -44 * effort })),
  },
  nordic_curl: {
    ...downUp(nordic(2, { swing: 26, spread: 8, bend: 118 }), nordic(66, { swing: 98, spread: 10, bend: 58 })),
    ...KNEE,
    align: ['kneeR', 'hipR', 'shoulderR'],
    gear: [
      { kind: 'rod', from: [-45, 18, -30], to: [-45, 18, 30], r: 3.4 },
      { kind: 'rod', from: [-45, 17, -29], to: [-45, 1, -29], r: 2 },
      { kind: 'rod', from: [-45, 17, 29], to: [-45, 1, 29], r: 2 },
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pivot: undefined, pelvis: [pose.pelvis[0] - 30 * effort, pose.pelvis[1] + 9 * effort, 0], lean: pose.lean + 18 * effort })),
  },

  db_rdl: {
    ...downUp(...DB_RDL),
    angle: 'hip',
    load: 'gripR',
    align: ['hipR', 'shoulderR'],
    gear: [{ kind: 'dumbbells', hold: 'across' }],
    fault: rounded({ mistake: 0 }),
  },
  bb_rdl: {
    ...downUp(...BB_RDL),
    angle: 'hip',
    load: 'gripR',
    align: ['hipR', 'shoulderR'],
    gear: [{ kind: 'barbell', on: 'hands' }],
    fault: rounded({ mistake: 0 }),
  },
  single_leg_deadlift: {
    ...downUp(standingHinge(3, { swing: 10, bend: 44 }), standingHinge(84, { swing: -4, bend: 4 })),
    angle: 'hip',
    load: 'shoulderR',
    alternate: true,
    align: ['hipL', 'shoulderL'],
    fault: rounded({ mistake: 0 }),
  },
  bb_deadlift: {
    ...flow([DEADLIFT_FLOOR, DEADLIFT_KNEE, LOCKOUT, DEADLIFT_FLOOR], ['hold', 'lift', 'lift', 'lower']),
    via: { 3: [DEADLIFT_KNEE] },
    seconds: [0.9, 0.8, 0.9, 2.8],
    angle: 'hip',
    load: 'gripR',
    trace: 'gripR',
    align: ['hipR', 'shoulderR'],
    gear: [{ kind: 'barbell', on: 'hands', plate: 22 }],
    fault: fault({ mistake: 0, view: 'side', joint: 'waist' }, (pose) => ({ ...pose, curve: Math.max(0, pose.lean) * 0.95, neck: 12 })),
  },
  kb_swing: {
    ...flow([HIKE, SNAP, FLOAT, FALL], ['inhale', 'exhale', 'hold', 'inhale']),
    seconds: [0.55, 0.4, 0.45, 0.4],
    trace: 'gripR',
    gear: [{ kind: 'kettlebell', hold: 'hang' }],
    fault: fault({ mistake: 2, view: 'side', joint: 'waist' }, (pose) => ({ ...pose, curve: Math.max(0, pose.lean) * 0.95, neck: 12 })),
  },

  standing_calf_raise: {
    ...upDown(calf(0, ARMS_DOWN), calf(44, ARMS_DOWN)),
    load: 'ankleR',
    trace: 'ankleR',
    fault: fault({ mistake: 2, view: 'side', joint: 'gripR' }, (pose, effort) => ({ ...pose, lean: 1 + 11 * effort, arms: { swing: 2 + 92 * effort, spread: 6, bend: 20 } })),
  },
  single_leg_calf_raise: {
    ...upDown(wallCalf(-16), wallCalf(40)),
    load: 'ankleR',
    trace: 'ankleR',
    gear: [CALF_STEP, { kind: 'box', min: [51, 0, -46], max: [56, 190, 46] }],
    fromBehind: true,
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...wallCalf(20), pelvis: [-6, 88, 3], lean: 10 }),
  },
  db_calf_raise: {
    ...upDown(calf(-18, ARMS_DOWN, 9.4), calf(42, ARMS_DOWN, 9.4)),
    load: 'ankleR',
    trace: 'ankleR',
    gear: [CALF_STEP, ...WEIGHTS],
    fault: toward({ mistake: 0, view: 'side', joint: 'kneeR' }, { ...calf(24, ARMS_DOWN, 9.4), pelvis: [-5, 94, 0], lean: 9 }),
  },

  band_lateral_walk: {
    ...flow([LAT_BASE, LAT_OUT, LAT_IN, LAT_BASE], ['hold', 'exhale', 'inhale', 'exhale']),
    via: {
      1: [lateral(-5, 15, -26, 'R')],
      2: [lateral(6, 26, -15, 'L')],
      3: [lateral(5, 26, -15, 'L'), lateral(0, 26, -26), lateral(-5, 15, -26, 'R')],
    },
    seconds: [0.5, 1, 1, 1.9],
    bestView: 'front',
    gear: [{ kind: 'band', through: ['kneeL', 'kneeR'] }],
    fault: fault({ mistake: 0, view: 'front', joint: 'kneeR' }, (pose) => {
      const legs = pose.legs as { L: Reach; R: Reach };
      return { ...pose, legs: { L: { ...legs.L, pole: [1, 0, -0.5] }, R: { ...legs.R, pole: [1, 0, -0.5] } } };
    }),
  },
  band_glute_kickback: {
    ...outBack(KICKBACK(36, 32), KICKBACK(-20, 6)),
    via: { 1: [KICKBACK(10, 48)], 3: [KICKBACK(10, 48)] },
    angle: 'hip',
    trace: 'ankleR',
    gear: [...chair(40, 78, 'from'), { kind: 'band', through: [[43, 9, 6], 'ankleR'] }],
    fault: arched({ mistake: 0 }, 48),
  },

  machine_leg_press: {
    ...downUp(press(81.5), press(47)),
    ...KNEE,
    load: 'ankleR',
    gear: [
      { kind: 'pad', from: [-10, 22, 0], to: [-49, 65, 0], half: 20 },
      { kind: 'pad', from: [-7, 19, 0], to: [14, 20, 0], half: 20 },
      { kind: 'footplate' },
      ...[-27, 27].map((z): Gear => ({ kind: 'rod', from: [10, 12, z], to: [92, 92, z], r: 2 })),
      ...[-27, 27].map((z): Gear => ({ kind: 'rod', from: [92, 92, z], to: [92, 1, z], r: 2 })),
      { kind: 'rod', from: [-30, 42, 0], to: [-30, 1, 0], r: 2.6 },
    ],
    fault: toward({ mistake: 0, view: 'side', joint: 'pelvis' }, { ...press(33), pelvis: [4, 41, 0], lean: -36, curve: 40 }),
  },
  machine_leg_curl: {
    ...upDown(LEG_CURL(6), LEG_CURL(112)),
    ...KNEE,
    load: 'ankleR',
    trace: 'ankleR',
    gear: [...bench(-36, 52, 52), ...roller([-43, 58, 18]), { kind: 'rod', from: [66, 40, -22], to: [66, 40, 22], held: true }, { kind: 'rod', from: [66, 40, 0], to: [44, 46, 0] }],
    thirdView: 'quarter',
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [0, 62 + 13 * effort, 0], lean: 90 + 17 * effort, legs: { swing: 2 + 36 * effort, bend: 112 * effort } })),
  },
  machine_leg_extension: {
    ...upDown(LEG_EXT(84), LEG_EXT(5)),
    ...KNEE,
    load: 'ankleR',
    trace: 'ankleR',
    gear: [
      { kind: 'pad', from: [-10, 44, 0], to: [34, 44.6, 0], half: 18 },
      { kind: 'pad', from: [-15, 54, 0], to: [-28, 112, 0], half: 17 },
      { kind: 'rod', from: [6, 41, 0], to: [6, 1, 0], r: 3 },
      ...roller([43, 58, 19]),
    ],
    fault: fault({ mistake: 0, view: 'side', joint: 'pelvis' }, (pose, effort) => ({ ...pose, pelvis: [8 * effort, 58 + 7 * effort, 0], lean: -12 - 20 * effort })),
  },
};
