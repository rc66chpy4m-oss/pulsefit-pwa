/**
 * From body landmarks to numbers a rep can be read in.
 *
 * The detector always returns a whole body, even when legs are out of the picture or hidden behind the chest:
 * it invents them, usually standing. So a landmark is either reliable or it does not exist: nothing here, and
 * nothing on the screen, is ever computed from a guess. A measure whose landmarks are not all reliable is NaN.
 */

/** MediaPipe landmark. Image points: 0..1 from the top left. World points: meters from the hips, y down */
export interface PosePoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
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

/* ---------- What can be trusted ---------- */

const MIN_VISIBILITY = 0.65;
const MIN_PRESENCE = 0.55;
/** Points guessed outside the picture are often placed right on its edge */
const EDGE = 0.03;

const inPicture = (v: number): boolean => v >= EDGE && v <= 1 - EDGE;
export const isInPicture = ({ x, y }: PosePoint): boolean => inPicture(x) && inPicture(y);

/** Really seen: confident enough, and inside the picture */
export function isLandmarkReliable(point: PosePoint | null | undefined): point is PosePoint {
  return (
    point != null &&
    (point.visibility ?? 0) >= MIN_VISIBILITY &&
    (point.presence === undefined || point.presence >= MIN_PRESENCE) &&
    isInPicture(point)
  );
}

/** Segments of the skeleton: trunk, arms, legs */
export const BONES: ReadonlyArray<readonly [number, number]> = [
  [11, 12], [23, 24], [11, 23], [12, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28],
];

/** What may be drawn: a segment needs both of its ends */
export const reliableBones = (reliable: readonly boolean[]): (readonly [number, number])[] => BONES.filter(([a, b]) => reliable[a] && reliable[b]);

/**
 * How the exercise is done, to recognize legs that cannot be there.
 * prone = face down on the hands or forearms, floor = lying, sitting or kneeling
 */
export type Stance = 'prone' | 'floor' | 'standing' | 'any';

/* ---------- Measures ---------- */

export type Metric =
  /** Joint angles in degrees */
  | 'elbow' | 'shoulder' | 'hip' | 'knee'
  /** Upper arm, thigh and trunk from the vertical, in degrees */
  | 'arm' | 'thigh' | 'trunk'
  /** Heights in meters, from the start of the set: shoulders, hips */
  | 'body' | 'hips'
  /**
   * Height in meters relative to another part: wrists, elbows and head from the shoulders, knuckles from the
   * wrists, knees and feet from the hips, shoulders from the hips
   */
  | 'hands' | 'elbows' | 'head' | 'grip' | 'knees' | 'feet' | 'torso'
  /** Distances in meters: between the wrists, between the feet, knee to shoulder */
  | 'gap' | 'stance' | 'tuck'
  /** Wrists left or right of the shoulders, knees left or right of the hips, in meters */
  | 'sweep' | 'sway'
  /** Wrists in front of the shoulders, toward the phone: only for somebody facing it. Meters */
  | 'ahead';

export const METRICS: readonly Metric[] = [
  'elbow', 'shoulder', 'hip', 'knee', 'arm', 'thigh', 'trunk', 'body', 'hips', 'hands', 'elbows', 'head', 'grip', 'knees', 'feet', 'torso',
  'gap', 'stance', 'tuck', 'sweep', 'sway', 'ahead',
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
  elbows: ['shoulder', 'elbow'],
  head: ['shoulder'],
  grip: ['wrist', 'finger'],
  knees: ['hip', 'knee'],
  feet: ['hip', 'ankle'],
  torso: ['shoulder', 'hip'],
  gap: ['wrist'],
  stance: ['ankle'],
  tuck: ['shoulder', 'knee'],
  sweep: ['shoulder', 'wrist'],
  sway: ['hip', 'knee'],
  ahead: ['shoulder', 'wrist'],
};
/** Distances between two limbs need both of them */
const NEEDS_BOTH: ReadonlySet<Metric> = new Set<Metric>(['gap', 'stance']);

/** NaN = not seen */
export interface Reading {
  L: number;
  R: number;
  /** Both sides, or the only one that is seen */
  both: number;
}

/** Angle of the body at the hips, and how far the hips are under the straight line, in meters */
export interface BodyLine {
  angle: number;
  sag: number;
}

export interface Measures {
  of: Record<Metric, Reading>;
  /** 1 = the shoulders face the camera, 0 = seen from the side */
  facing: number;
  /** Shoulder – hip – ankle, or shoulder – hip – knee when the ankles are not seen */
  line: BodyLine | null;
  kneeLine: BodyLine | null;
  /** What the whole body is doing, when enough of it is reliable to be sure */
  posture: 'standing' | 'seated' | 'lying' | null;
  /** Where everything reliable is in the picture, in picture heights, to know whether the person moves */
  points: Map<number, { x: number; y: number }>;
  /** Picture heights per meter */
  perMeter: number;
}

/* ---------- Geometry ---------- */

const DEG = 180 / Math.PI;
type Flat = { x: number; y: number };
const minus = (a: PosePoint, b: PosePoint): PosePoint => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const length = (v: PosePoint) => Math.hypot(v.x, v.y, v.z);
const dot = (a: PosePoint, b: PosePoint) => a.x * b.x + a.y * b.y + a.z * b.z;
const between = (u: PosePoint, v: PosePoint) => Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (length(u) * length(v) || 1)))) * DEG;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const DOWN: PosePoint = { x: 0, y: 1, z: 0 };
const LEGS: readonly number[] = [23, 24, 25, 26, 27, 28, 29, 30, 31, 32];

/* ---------- Following somebody over time ---------- */

const SMOOTHING_MS = 60;
/** Size of the person: found quickly, then nearly constant, or going down and up would not cancel out */
const SCALE_MS = { first: 600, later: 4000 };
const LOST_MS = 700;
/** Away for that long: probably somewhere else, closer or further */
const FORGOTTEN_MS = 5000;
/** Shoulder to hip, in meters */
const TRUNK = 0.45;
/** A landmark that jumps further than a limb can move has been placed somewhere else by the detector */
const JUMP = { meters: 0.3, perSecond: 9, settleMs: 200 };

/**
 * Smooths the landmarks and keeps what only makes sense over time: which of them are real, the size of the
 * person in the picture, and heights, added up move after move so that a point that appears or disappears
 * does not shift them.
 */
export class PoseFollower {
  picture: PosePoint[] | null = null;
  /** For each landmark: it can be used, and drawn */
  reliable: boolean[] = [];
  /** Exercising: the size no longer changes much. Before that, people put the phone down and walk back. */
  inPlace = false;
  private posture: Measures['posture'] = null;
  private world: PosePoint[] = [];
  private at = -Infinity;
  /** Time spent really looking at somebody: the first picture is often followed by a long wait while the detector warms up */
  private watched = 0;
  /** Picture heights per meter, and the same for each segment */
  private scale = 0;
  private ratios = new Map<number, number>();
  private heights = { body: 0, hips: 0 };
  /** Last height each landmark was really seen at, and whether that was in the previous picture */
  private seenAt = new Map<number, { y: number; now: number }>();
  private raw = new Map<number, { x: number; y: number; now: number; jumpedAt: number }>();

  constructor(private readonly stance: Stance = 'any') {}

  next({ image, world, aspect }: PoseFrame, now: number): Measures {
    const gap = now - this.at;
    this.at = now;
    this.watched = gap > FORGOTTEN_MS ? 0 : this.watched + Math.min(gap, 150);
    const weight = gap > LOST_MS ? 1 : 1 - Math.exp(-gap / SMOOTHING_MS);
    const was = this.reliable;
    const blend = (old: PosePoint[] | null, fresh: PosePoint[]) =>
      fresh.map((p, i) => {
        const o = old?.[i];
        if (!o || weight === 1) return { ...p };
        const mix = (a: number, b: number, w = weight) => a + (b - a) * w;
        // A point that was a guess must not drag the real one behind it
        const move = was[i] ? weight : 1;
        return {
          x: mix(o.x, p.x, move),
          y: mix(o.y, p.y, move),
          z: mix(o.z, p.z, move),
          visibility: mix(o.visibility ?? 0, p.visibility ?? 0),
          ...(p.presence === undefined ? {} : { presence: mix(o.presence ?? 0, p.presence) }),
        };
      });
    this.picture = blend(this.picture, image);
    this.world = blend(this.world, world);

    // Now, and on average: one lucky picture is not enough, one doubtful picture is too much
    const reliable = this.picture.map((p, i) => isLandmarkReliable(p) && isLandmarkReliable(image[i]));
    this.rejectJumps(image, reliable, aspect, now);
    this.rejectGhosts(reliable, aspect, this.bodyPosture(reliable, aspect));
    this.reliable = reliable;
    return this.measure(aspect, gap, now);
  }

  private rejectJumps(image: PosePoint[], reliable: boolean[], aspect: number, now: number): void {
    const perMeter = this.scale || 0.3;
    image.forEach((p, i) => {
      const last = this.raw.get(i);
      const [x, y] = [(p.x * aspect) / perMeter, p.y / perMeter];
      let jumpedAt = last?.jumpedAt ?? -Infinity;
      if (last && now - last.now < 400) {
        const allowed = Math.max(JUMP.meters, (JUMP.perSecond * (now - last.now)) / 1000);
        if (Math.hypot(x - last.x, y - last.y) > allowed) jumpedAt = now;
      }
      this.raw.set(i, { x, y, now, jumpedAt });
      // Only legs are invented. Shoulders and arms that jump are a new detection of the same person.
      if (now - jumpedAt < JUMP.settleMs && LEGS.includes(i)) reliable[i] = false;
    });
  }

  /** Standing and seated need a whole leg at its real length: the detector likes to invent half of one */
  private bodyPosture(reliable: readonly boolean[], aspect: number): Measures['posture'] {
    const picture = this.picture!;
    if (this.scale === 0) return null;
    const below = (a: number, b: number) => (picture[b].y - picture[a].y) / this.scale;
    const sides = SIDES.map((side) => ({
      shoulder: LANDMARK.shoulder[side], hip: LANDMARK.hip[side], knee: LANDMARK.knee[side], ankle: LANDMARK.ankle[side],
    })).filter((l) => reliable[l.shoulder] && reliable[l.hip]);
    const legs = sides.filter((l) => reliable[l.knee] && reliable[l.ankle]);
    if (legs.some((l) => below(l.shoulder, l.hip) > 0.3 && below(l.hip, l.knee) > 0.25 && below(l.knee, l.ankle) > 0.25)) return 'standing';
    if (legs.length > 0 && legs.every((l) => below(l.shoulder, l.hip) > 0.26 && below(l.hip, l.knee) < 0.18)) return 'seated';
    const flat = sides.filter((l) => {
      const across = (Math.abs(picture[l.shoulder].x - picture[l.hip].x) * aspect) / this.scale;
      return across > 0.3 && Math.abs(below(l.shoulder, l.hip)) < 0.16;
    });
    return sides.length > 0 && flat.length === sides.length ? 'lying' : null;
  }

  /** Legs the detector invents for somebody on the floor or sitting, even when it is sure of itself */
  private rejectGhosts(reliable: boolean[], aspect: number, posture: Measures['posture']): void {
    this.posture = posture;
    for (const side of SIDES) {
      const [knee, ankle] = [LANDMARK.knee[side], LANDMARK.ankle[side]];
      if (!reliable[knee]) reliable[ankle] = false;
    }
    if ((this.stance !== 'prone' && this.stance !== 'floor') || posture === 'standing') return;

    const picture = this.picture!;
    const perMeter = Math.max(0.02, this.scale);
    const below = (a: number, b: number) => (picture[b].y - picture[a].y) / perMeter;
    // Hanging down like the legs of a standing person, but incomplete: made up
    const hanging = SIDES.some((s) => reliable[LANDMARK.hip[s]] && below(LANDMARK.shoulder[s], LANDMARK.hip[s]) > 0.3 && below(LANDMARK.hip[s], LANDMARK.knee[s]) > 0.25);
    // Face down and facing the phone: hips and legs are behind the chest and cannot be seen
    const facing = this.facing(reliable);
    const hidden = this.stance === 'prone' && facing > 0.85;
    // Shoulders seen from the side and a trunk that has no length: a whole body made up around the head
    const crushed = this.stance === 'prone' && SIDES.some((s) => {
      const [a, b] = [picture[LANDMARK.shoulder[s]], picture[LANDMARK.hip[s]]];
      return reliable[LANDMARK.shoulder[s]] && reliable[LANDMARK.hip[s]] && Math.hypot((a.x - b.x) * aspect, a.y - b.y) / perMeter < TRUNK * 0.7 * Math.sqrt(1 - facing * facing);
    });
    if (hanging || hidden || crushed) for (const i of LEGS) reliable[i] = false;
  }

  private facing(reliable: readonly boolean[]): number {
    if (!reliable[11] || !reliable[12]) return 0;
    const across = minus(this.world[11], this.world[12]);
    return clamp01(Math.hypot(across.x, across.y) / (length(across) || 1));
  }

  private measure(aspect: number, gap: number, now: number): Measures {
    const image = this.picture!;
    const { world, reliable } = this;
    const flat = (i: number): Flat => ({ x: image[i].x * aspect, y: image[i].y });

    // The segment seen with the least foreshortening gives the scale
    let scale = 0;
    BONES.forEach(([a, b], i) => {
      if (!reliable[a] || !reliable[b] || (a === 23 && b === 24)) return;
      const real = length(minus(world[a], world[b]));
      if (real < 0.1) return;
      const [p, q] = [flat(a), flat(b)];
      // Averaged first: the largest of several noisy values would always be too large
      const ratio = Math.hypot(p.x - q.x, p.y - q.y) / real;
      const known = this.ratios.get(i);
      const average = known === undefined ? ratio : known + (ratio - known) * (1 - Math.exp(-Math.min(gap, 1000) / 350));
      this.ratios.set(i, average);
      scale = Math.max(scale, average);
    });
    if (scale > 0) {
      const pace = this.inPlace && this.watched > 2500 ? SCALE_MS.later : SCALE_MS.first;
      this.scale = this.scale === 0 ? scale : this.scale + (scale - this.scale) * (1 - Math.exp(-Math.min(gap, 1000) / pace));
    }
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
    /** How much higher "a" is than "b" */
    const above = (a: Part, b: Part, side: Side) => meters(LANDMARK[b][side]).y - meters(LANDMARK[a][side]).y;
    /** Distances seen in depth are only known in 3D */
    const apart = (i: number, j: number) => {
      const [p, q] = [meters(i), meters(j)];
      return Math.max(Math.hypot(p.x - q.x, p.y - q.y), length(minus(world[i], world[j])) * 0.9);
    };
    /** Middle of the two sides, or the one that is seen */
    const mid = (part: Part): PosePoint | null => {
      const [l, r] = [LANDMARK[part].L, LANDMARK[part].R];
      if (!reliable[l] && !reliable[r]) return null;
      const [a, b] = [reliable[l] ? l : r, reliable[r] ? r : l];
      return { x: (flat(a).x + flat(b).x) / 2 / perMeter, y: (flat(a).y + flat(b).y) / 2 / perMeter, z: (world[a].z + world[b].z) / 2 };
    };

    // The shoulders are the body: a nod of the head moves nothing. The nose only helps when they are not seen.
    const shouldersSeen = reliable[11] || reliable[12];
    this.climb('body', [[11, 12], [0]], perMeter, now - gap);
    this.climb('hips', [[23, 24]], perMeter, now - gap);
    for (const i of [0, 11, 12, 23, 24]) if (reliable[i]) this.seenAt.set(i, { y: image[i].y, now });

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
      elbows: (s) => above('elbow', 'shoulder', s),
      head: (s) => (reliable[0] ? meters(LANDMARK.shoulder[s]).y - meters(0).y : NaN),
      grip: (s) => above('finger', 'wrist', s),
      knees: (s) => above('knee', 'hip', s),
      feet: (s) => above('ankle', 'hip', s),
      torso: (s) => above('shoulder', 'hip', s),
      gap: () => apart(15, 16),
      stance: () => apart(27, 28),
      tuck: (s) => apart(LANDMARK.shoulder[s], LANDMARK.knee[s]),
      sweep: (s) => meters(LANDMARK.wrist[s]).x - (mid('shoulder')?.x ?? NaN),
      sway: (s) => meters(LANDMARK.knee[s]).x - (mid('hip')?.x ?? NaN),
      ahead: (s) => world[LANDMARK.shoulder[s]].z - world[LANDMARK.wrist[s]].z,
    };
    const of = {} as Record<Metric, Reading>;
    /** A side fades in as it becomes visible, so that the average never jumps */
    const trust = (parts: readonly Part[], side: Side) => 0.05 + clamp01((Math.min(...parts.map((p) => image[LANDMARK[p][side]].visibility ?? 0)) - MIN_VISIBILITY) / 0.2);
    for (const metric of METRICS) {
      const parts = PARTS_OF[metric];
      const seen = (side: Side) => parts.every((p) => reliable[LANDMARK[p][side]]);
      const ok = NEEDS_BOTH.has(metric) ? { L: seen('L') && seen('R'), R: seen('L') && seen('R') } : { L: seen('L'), R: seen('R') };
      const L = ok.L ? values[metric]('L') : NaN;
      const R = ok.R ? values[metric]('R') : NaN;
      let both = ok.L ? L : R;
      if (ok.L && ok.R) {
        const [l, r] = [trust(parts, 'L'), trust(parts, 'R')];
        both = (L * l + R * r) / (l + r);
      }
      // Without the shoulders, the nose still tells how high the body is
      if (metric === 'body' && !shouldersSeen && reliable[0]) both = this.heights.body;
      of[metric] = { L, R, both };
    }

    const facing = this.facing(reliable);
    const lineTo = (end: 'ankle' | 'knee'): BodyLine | null => {
      const [s, h, e] = [mid('shoulder'), mid('hip'), mid(end)];
      if (!s || !h || !e) return null;
      // Only when the trunk is seen along its length: pointing at the camera, it says nothing
      const trunk = SIDES.filter((side) => reliable[LANDMARK.shoulder[side]] && reliable[LANDMARK.hip[side]]);
      if (trunk.length === 0 || Math.max(...trunk.map((side) => shown(LANDMARK.shoulder[side], LANDMARK.hip[side]))) < 0.55) return null;
      if (Math.hypot(s.x - h.x, s.y - h.y) + Math.hypot(e.x - h.x, e.y - h.y) < (end === 'ankle' ? 0.75 : 0.5)) return null;
      const [fs, fh, fe] = [s, h, e].map((p) => ({ ...p, z: 0 }));
      const axis = minus(fe, fs);
      const along = dot(minus(fh, fs), axis) / (dot(axis, axis) || 1);
      return { angle: between(minus(fs, fh), minus(fe, fh)), sag: fh.y - fs.y - along * axis.y };
    };

    const points = new Map<number, Flat>();
    for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (reliable[i]) points.set(i, flat(i));
    return { of, facing, line: lineTo('ankle'), kneeLine: lineTo('knee'), posture: this.posture, points, perMeter };
  }

  /**
   * Adds the move of the landmarks seen in both pictures, from the first group that has some. After everything
   * was lost, the move since the last time.
   */
  private climb(height: 'body' | 'hips', groups: readonly (readonly number[])[], perMeter: number, previous: number): void {
    const moves = groups.map((group) =>
      group.flatMap((i) => {
        const last = this.seenAt.get(i);
        return this.reliable[i] && last ? [{ up: last.y - this.picture![i].y, now: last.now }] : [];
      })
    );
    const continued = moves.map((group) => group.filter((k) => Math.abs(k.now - previous) < 1)).find((group) => group.length > 0);
    const returned = moves.find((group) => group.length > 0);
    const used = continued ?? returned;
    if (!used) return;
    const latest = Math.max(...used.map((k) => k.now));
    const fresh = used.filter((k) => k.now === latest);
    this.heights[height] += fresh.reduce((sum, k) => sum + k.up, 0) / fresh.length / perMeter;
  }
}
