/**
 * From body landmarks to numbers a rep can be read in. Every measure comes with how well it was seen, so
 * the counter can use what the camera really shows: the upper body alone is often enough.
 */

/** MediaPipe landmark. Image points: 0..1 from the top left. World points: meters from the hips, y down */
export interface PosePoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface PoseFrame {
  image: PosePoint[];
  world: PosePoint[];
  /** Width / height of the picture */
  aspect: number;
}

export type Side = 'L' | 'R';
export const SIDES: readonly Side[] = ['L', 'R'];

/** Landmark numbers: [left, right] */
export const LANDMARK = {
  nose: 0,
  shoulder: { L: 11, R: 12 },
  elbow: { L: 13, R: 14 },
  wrist: { L: 15, R: 16 },
  finger: { L: 19, R: 20 },
  hip: { L: 23, R: 24 },
  knee: { L: 25, R: 26 },
  ankle: { L: 27, R: 28 },
} as const;
export type Part = Exclude<keyof typeof LANDMARK, 'nose'>;

export type Metric =
  /** Joint angles in degrees */
  | 'elbow' | 'shoulder' | 'hip' | 'knee'
  /** Upper arm, thigh and trunk from the vertical, in degrees */
  | 'arm' | 'thigh' | 'trunk'
  /** Heights in meters, from the start of the set: shoulders and head, hips */
  | 'body' | 'hips'
  /**
   * Height in meters relative to another part: wrists and head from the shoulders, knuckles from the wrists,
   * knees and feet from the hips
   */
  | 'hands' | 'head' | 'grip' | 'knees' | 'feet'
  /** Distances in meters: between the wrists, between the feet, knee to shoulder */
  | 'gap' | 'stance' | 'tuck'
  /** Wrists left or right of the shoulders, knees left or right of the hips, in meters */
  | 'sweep' | 'sway'
  /** Wrists in front of the shoulders, toward the phone: only for somebody facing it. Meters */
  | 'ahead';

export const METRICS: readonly Metric[] = [
  'elbow', 'shoulder', 'hip', 'knee', 'arm', 'thigh', 'trunk', 'body', 'hips', 'hands', 'head', 'grip', 'knees', 'feet', 'gap', 'stance', 'tuck', 'sweep', 'sway', 'ahead',
];

/** Measured in degrees rather than in meters */
export const IN_DEGREES: ReadonlySet<Metric> = new Set<Metric>(['elbow', 'shoulder', 'hip', 'knee', 'arm', 'thigh', 'trunk']);

const ANGLES = {
  elbow: ['shoulder', 'elbow', 'wrist'],
  shoulder: ['hip', 'shoulder', 'elbow'],
  hip: ['shoulder', 'hip', 'knee'],
  knee: ['hip', 'knee', 'ankle'],
} as const satisfies Partial<Record<Metric, readonly [Part, Part, Part]>>;

/** What has to be seen for each measure */
export const PARTS_OF: Record<Metric, readonly Part[]> = {
  ...ANGLES,
  arm: ['shoulder', 'elbow'],
  thigh: ['hip', 'knee'],
  trunk: ['shoulder', 'hip'],
  body: ['shoulder'],
  hips: ['hip'],
  hands: ['shoulder', 'wrist'],
  head: ['shoulder'],
  grip: ['wrist', 'finger'],
  knees: ['hip', 'knee'],
  feet: ['hip', 'ankle'],
  gap: ['wrist'],
  stance: ['ankle'],
  tuck: ['shoulder', 'knee'],
  sweep: ['shoulder', 'wrist'],
  sway: ['hip', 'knee'],
  ahead: ['shoulder', 'wrist'],
};

export interface Reading {
  L: number;
  R: number;
  /** Both sides, trusting the one the camera sees best: the far arm is often guessed */
  both: number;
  /** 0..1 */
  seen: Record<Side, number>;
}

export interface Measures {
  of: Record<Metric, Reading>;
  /** 1 = the shoulders face the camera, 0 = seen from the side */
  facing: number;
  /** Hips below the shoulders in the picture, in meters: about 0.5 when upright, 0 when lying */
  upright: number;
  /** Shoulder – hip – ankle angle, and how far the hips are under that line in meters. null when not really visible */
  line: { angle: number; sag: number } | null;
  /** Shoulder – hip – knee, for push-ups on the knees */
  kneeLine: { angle: number; sag: number } | null;
  /** Highest shoulder above its elbow, in meters */
  propped: number;
  /** Positions in meters of everything visible, to know whether the person moves */
  points: Map<number, { x: number; y: number }>;
}

/* ---------- Geometry ---------- */

const DEG = 180 / Math.PI;
type Flat = { x: number; y: number };
const minus = (a: PosePoint, b: PosePoint): PosePoint => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const middle = (a: PosePoint, b: PosePoint): PosePoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
const length = (v: PosePoint) => Math.hypot(v.x, v.y, v.z);
const dot = (a: PosePoint, b: PosePoint) => a.x * b.x + a.y * b.y + a.z * b.z;
const between = (u: PosePoint, v: PosePoint) => Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (length(u) * length(v) || 1)))) * DEG;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const DOWN: PosePoint = { x: 0, y: 1, z: 0 };

const SEGMENTS: ReadonlyArray<readonly [number, number]> = [
  [11, 12], [11, 13], [12, 14], [13, 15], [14, 16], [11, 23], [12, 24], [23, 25], [24, 26], [25, 27], [26, 28],
];

/** Seen well enough to be measured. Under this, the detector guesses. */
export const VISIBLE = 0.5;
/** Seen well enough to judge a posture */
const CERTAIN = 0.65;

/* ---------- Following somebody over time ---------- */

const SMOOTHING_MS = 60;
/** Size of the person: found quickly, then nearly constant, or going down and up would not cancel out */
const SCALE_MS = { first: 600, later: 4000 };
const LOST_MS = 700;

/**
 * Smooths the landmarks and keeps what only makes sense over time: the size of the person in the picture,
 * and heights, added up move after move so that stepping back or a change of size does not shift them.
 */
export class PoseFollower {
  picture: PosePoint[] | null = null;
  private world: PosePoint[] = [];
  private at = -Infinity;
  private since = NaN;
  /** Picture heights per meter, and the same for each segment */
  private scale = 0;
  private ratios = new Map<number, number>();
  private heights = { body: 0, hips: 0 };
  private last: { body: number; hips: number } | null = null;

  next({ image, world, aspect }: PoseFrame, now: number): Measures {
    const gap = now - this.at;
    this.at = now;
    if (Number.isNaN(this.since)) this.since = now;
    const weight = gap > LOST_MS ? 1 : 1 - Math.exp(-gap / SMOOTHING_MS);
    const blend = (old: PosePoint[] | null, fresh: PosePoint[]) =>
      fresh.map((p, i) => {
        const o = old?.[i];
        if (!o || weight === 1) return { ...p };
        const mix = (a: number, b: number) => a + (b - a) * weight;
        return { x: mix(o.x, p.x), y: mix(o.y, p.y), z: mix(o.z, p.z), visibility: mix(o.visibility ?? 0, p.visibility ?? 0) };
      });
    this.picture = blend(this.picture, image);
    this.world = blend(this.world, world);
    return this.measure(aspect, gap, now);
  }

  private measure(aspect: number, gap: number, now: number): Measures {
    const image = this.picture!;
    const { world } = this;
    const sight = (i: number) => image[i].visibility ?? 0;
    const flat = (i: number): Flat => ({ x: image[i].x * aspect, y: image[i].y });

    // The segment seen with the least foreshortening gives the scale
    let scale = 0;
    SEGMENTS.forEach(([a, b], i) => {
      const real = length(minus(world[a], world[b]));
      if (Math.min(sight(a), sight(b)) < VISIBLE || real < 0.1) return;
      const [p, q] = [flat(a), flat(b)];
      // Averaged first: the largest of several noisy values would always be too large
      const ratio = Math.hypot(p.x - q.x, p.y - q.y) / real;
      const known = this.ratios.get(i);
      const average = known === undefined ? ratio : known + (ratio - known) * (1 - Math.exp(-Math.min(gap, 1000) / 350));
      this.ratios.set(i, average);
      scale = Math.max(scale, average);
    });
    if (scale > 0) this.scale = this.scale === 0 ? scale : this.scale + (scale - this.scale) * (1 - Math.exp(-Math.min(gap, 1000) / (now - this.since < 2500 ? SCALE_MS.first : SCALE_MS.later)));
    const perMeter = Math.max(0.02, this.scale);

    /**
     * The detector's 3D angles are squeezed: an arm bent at 40 degrees is reported around 80. In the picture
     * they are exact, as long as the segments are not foreshortened. So: the picture when the limb is flat in
     * front of the camera, 3D when it points toward it.
     */
    const shown = (a: number, b: number) => {
      const [p, q] = [flat(a), flat(b)];
      return Math.hypot(p.x - q.x, p.y - q.y) / perMeter / (length(minus(world[a], world[b])) || 1);
    };
    const flatness = (...pairs: [number, number][]) => clamp01((Math.min(...pairs.map(([a, b]) => shown(a, b))) - 0.45) / 0.3);
    const fuse = (spatial: number, plane: number, trust: number) => spatial + (plane - spatial) * trust;
    const arrow = (from: number, to: number): PosePoint => {
      const [p, q] = [flat(from), flat(to)];
      return { x: q.x - p.x, y: q.y - p.y, z: 0 };
    };

    const joint = ([a, b, c]: readonly [Part, Part, Part], side: Side) => {
      const [i, j, k] = [LANDMARK[a][side], LANDMARK[b][side], LANDMARK[c][side]];
      const spatial = between(minus(world[i], world[j]), minus(world[k], world[j]));
      return fuse(spatial, between(arrow(j, i), arrow(j, k)), flatness([i, j], [j, k]));
    };
    const fromVertical = (from: Part, to: Part, side: Side) => {
      const [i, j] = [LANDMARK[from][side], LANDMARK[to][side]];
      return fuse(between(minus(world[j], world[i]), DOWN), between(arrow(i, j), DOWN), flatness([i, j]));
    };
    const meters = (i: number): Flat => ({ x: flat(i).x / perMeter, y: flat(i).y / perMeter });
    /** How much higher `a` is than `b` */
    const above = (a: Part, b: Part, side: Side) => meters(LANDMARK[b][side]).y - meters(LANDMARK[a][side]).y;
    /** Distances seen in depth are only known in 3D */
    const apart = (i: number, j: number) => {
      const [p, q] = [meters(i), meters(j)];
      return Math.max(Math.hypot(p.x - q.x, p.y - q.y), length(minus(world[i], world[j])) * 0.9);
    };

    // Heights add up from one picture to the next
    const line = {
      body: ((flat(11).y + flat(12).y) / 2) * 0.7 + flat(0).y * 0.3,
      hips: (flat(23).y + flat(24).y) / 2,
    };
    if (this.last) {
      this.heights.body += (this.last.body - line.body) / perMeter;
      this.heights.hips += (this.last.hips - line.hips) / perMeter;
    }
    this.last = line;

    const values: Record<Metric, (side: Side) => number> = {
      elbow: (s) => joint(ANGLES.elbow, s),
      shoulder: (s) => joint(ANGLES.shoulder, s),
      hip: (s) => joint(ANGLES.hip, s),
      knee: (s) => joint(ANGLES.knee, s),
      arm: (s) => fromVertical('shoulder', 'elbow', s),
      thigh: (s) => fromVertical('hip', 'knee', s),
      trunk: (s) => fromVertical('shoulder', 'hip', s),
      body: () => this.heights.body,
      hips: () => this.heights.hips,
      hands: (s) => above('wrist', 'shoulder', s),
      head: () => (meters(11).y + meters(12).y) / 2 - meters(0).y,
      grip: (s) => above('finger', 'wrist', s),
      knees: (s) => above('knee', 'hip', s),
      feet: (s) => above('ankle', 'hip', s),
      gap: () => apart(15, 16),
      stance: () => apart(27, 28),
      tuck: (s) => apart(LANDMARK.shoulder[s], LANDMARK.knee[s]),
      sweep: (s) => meters(LANDMARK.wrist[s]).x - (meters(11).x + meters(12).x) / 2,
      ahead: (s) => world[LANDMARK.shoulder[s]].z - world[LANDMARK.wrist[s]].z,
      sway: (s) => meters(LANDMARK.knee[s]).x - (meters(23).x + meters(24).x) / 2,
    };
    /** Distances between two limbs need both */
    const pairs = new Set<Metric>(['gap', 'stance']);
    const of = {} as Record<Metric, Reading>;
    for (const metric of METRICS) {
      const [L, R] = SIDES.map(values[metric]);
      const parts = PARTS_OF[metric];
      const seen = { L: Math.min(...parts.map((p) => sight(LANDMARK[p].L))), R: Math.min(...parts.map((p) => sight(LANDMARK[p].R))) };
      if (pairs.has(metric)) seen.L = seen.R = Math.min(seen.L, seen.R);
      const [l, r] = SIDES.map((side) => Math.max(0.02, seen[side]) ** 3);
      of[metric] = { L, R, both: (L * l + R * r) / (l + r), seen };
    }

    const mid = (part: Part) => middle(world[LANDMARK[part].L], world[LANDMARK[part].R]);
    const midFlat = (part: Part): PosePoint => {
      const [p, q] = [flat(LANDMARK[part].L), flat(LANDMARK[part].R)];
      return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: 0 };
    };
    const certain = (part: Part) => Math.max(sight(LANDMARK[part].L), sight(LANDMARK[part].R)) > CERTAIN;
    const across = minus(world[11], world[12]);
    const facing = clamp01(Math.hypot(across.x, across.y) / (length(across) || 1));
    // Seen from the front, hips and ankles are behind the chest: the detector still claims to see them
    const lineTo = (end: 'ankle' | 'knee') => {
      if (facing > 0.75 || !certain('hip') || !certain(end)) return null;
      const [s, h, e] = [mid('shoulder'), mid('hip'), mid(end)];
      const [fs, fh, fe] = [midFlat('shoulder'), midFlat('hip'), midFlat(end)];
      const axis = minus(e, s);
      const along = dot(minus(h, s), axis) / (dot(axis, axis) || 1);
      const plane = between(minus(fs, fh), minus(fe, fh));
      const spread = Math.min(length(minus(fs, fh)) / (length(minus(s, h)) || 1), length(minus(fe, fh)) / (length(minus(e, h)) || 1)) / perMeter;
      const spatial = between(minus(s, h), minus(e, h));
      return { angle: fuse(spatial, plane, clamp01((spread - 0.45) / 0.3)), sag: minus(h, s).y - along * axis.y };
    };

    const points = new Map<number, Flat>();
    for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (sight(i) > VISIBLE) points.set(i, meters(i));

    return {
      of,
      facing,
      upright: (midFlat('hip').y - midFlat('shoulder').y) / perMeter,
      line: lineTo('ankle'),
      kneeLine: lineTo('knee'),
      propped: Math.max(...SIDES.map((side) => world[LANDMARK.elbow[side]].y - world[LANDMARK.shoulder[side]].y)),
      points,
    };
  }
}
