import { CoachProfile, Joint, isHold } from '../data/cameraCoach';

/**
 * Turns body landmarks into reps, hold time and advice. No camera, no DOM, no clock of its own:
 * everything comes through update(), so scripts/verify-coach.mjs can replay whole sets.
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

type Side = 'L' | 'R';
const SIDES: readonly Side[] = ['L', 'R'];

/** Landmark numbers: [left, right] */
export const LANDMARK = {
  nose: 0,
  shoulder: { L: 11, R: 12 },
  elbow: { L: 13, R: 14 },
  wrist: { L: 15, R: 16 },
  hip: { L: 23, R: 24 },
  knee: { L: 25, R: 26 },
  ankle: { L: 27, R: 28 },
} as const;
type Part = 'shoulder' | 'elbow' | 'wrist' | 'hip' | 'knee' | 'ankle';
const PARTS: readonly Part[] = ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];

/** Points before, at and after each joint */
const ANGLES: Record<Joint, readonly [Part, Part, Part]> = {
  elbow: ['shoulder', 'elbow', 'wrist'],
  shoulder: ['hip', 'shoulder', 'elbow'],
  hip: ['shoulder', 'hip', 'knee'],
  knee: ['hip', 'knee', 'ankle'],
};

/** Joints that decide whether a rep or a second counts */
export function activeParts(profile: CoachProfile): readonly Part[] {
  if (profile.kind === 'cycle') return ANGLES[profile.joint];
  if (profile.kind === 'squat' || profile.kind === 'wallsit') return ANGLES.knee;
  if (profile.kind === 'plank') return ['shoulder', 'hip', 'ankle'];
  return profile.kind === 'timer' ? [] : ANGLES.elbow;
}

/* ---------- Smoothing ---------- */

const SMOOTHING_MS = 70;
const LOST_MS = 500;

/** Moving average of every landmark, weighted by elapsed time so it behaves the same at 15 or 60 fps */
class Smoother {
  private image: PosePoint[] = [];
  private world: PosePoint[] = [];
  private at = -Infinity;

  next(frame: PoseFrame, now: number): PoseFrame {
    const gap = now - this.at;
    this.at = now;
    const weight = gap > LOST_MS ? 1 : 1 - Math.exp(-gap / SMOOTHING_MS);
    const blend = (old: PosePoint[], fresh: PosePoint[]) =>
      fresh.map((p, i) => {
        const o = old[i];
        if (!o || weight === 1) return { ...p };
        const mix = (a: number, b: number) => a + (b - a) * weight;
        return { x: mix(o.x, p.x), y: mix(o.y, p.y), z: mix(o.z, p.z), visibility: mix(o.visibility ?? 0, p.visibility ?? 0) };
      });
    this.image = blend(this.image, frame.image);
    this.world = blend(this.world, frame.world);
    return { image: this.image, world: this.world, aspect: frame.aspect };
  }
}

/* ---------- Measures ---------- */

const DEG = 180 / Math.PI;
const minus = (a: PosePoint, b: PosePoint): PosePoint => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const middle = (a: PosePoint, b: PosePoint): PosePoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
const length = (v: PosePoint) => Math.hypot(v.x, v.y, v.z);
const dot = (a: PosePoint, b: PosePoint) => a.x * b.x + a.y * b.y + a.z * b.z;
const between = (u: PosePoint, v: PosePoint) =>
  Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (length(u) * length(v) || 1)))) * DEG;
const angleAt = (a: PosePoint, b: PosePoint, c: PosePoint) => between(minus(a, b), minus(c, b));

interface Spot {
  world: PosePoint;
  flat: { x: number; y: number };
}

interface Measures {
  angle: Record<Joint, Record<Side, number>>;
  /** How well each joint is seen, 0..1 */
  seen: Record<Joint, Record<Side, number>>;
  /** Trunk from vertical: 0 standing, 90 lying, 180 upside down */
  lean: number;
  /** Shoulder – hip – ankle (or knee) angle, and how far the hips are under that line in meters */
  line: Record<'ankle' | 'knee', { angle: number; sag: number }>;
  /** Meters */
  wristsAboveShoulders: number;
  shouldersAboveElbow: number;
  chinOverHands: boolean;
  /** Leg that carries the body */
  planted: Side;
  /** Position in the picture, in meters */
  at: Record<'shoulder' | 'hip', { x: number; y: number }>;
  points: { x: number; y: number }[];
}

function measure({ image, world, aspect }: PoseFrame): Measures {
  const w = (part: Part, side: Side) => world[LANDMARK[part][side]];
  const visibility = (part: Part, side: Side) => image[LANDMARK[part][side]].visibility ?? 0;
  const perJoint = <T,>(read: (parts: readonly [Part, Part, Part], side: Side) => T) =>
    Object.fromEntries(
      (Object.keys(ANGLES) as Joint[]).map((joint) => [joint, { L: read(ANGLES[joint], 'L'), R: read(ANGLES[joint], 'R') }])
    ) as Record<Joint, Record<Side, T>>;

  const mid = (part: Part) => middle(w(part, 'L'), w(part, 'R'));
  const shoulders = mid('shoulder');
  const hips = mid('hip');
  const trunk = minus(shoulders, hips);

  // Picture height in meters: the limb seen with the least foreshortening gives the scale
  const flat = (i: number) => ({ x: image[i].x * aspect, y: image[i].y });
  let perMeter = 0.01;
  for (const side of SIDES) {
    for (const [a, b] of [['shoulder', 'hip'], ['hip', 'knee'], ['knee', 'ankle'], ['shoulder', 'elbow']] as const) {
      const real = length(minus(w(a, side), w(b, side)));
      const p = flat(LANDMARK[a][side]);
      const q = flat(LANDMARK[b][side]);
      if (real > 0.1) perMeter = Math.max(perMeter, Math.hypot(p.x - q.x, p.y - q.y) / real);
    }
  }

  /**
   * The detector's 3D angles are squeezed: an arm bent at 40 degrees is reported around 80, a straight one
   * around 155. In the picture they are exact, as long as both segments are seen without foreshortening.
   * So: the picture when the limb is flat in front of the camera, 3D when it points toward it.
   */
  const fused = (points: readonly [Spot, Spot, Spot]) => {
    const [a, b, c] = points;
    const spatial = angleAt(a.world, b.world, c.world);
    const shown = (p: Spot, q: Spot) =>
      Math.hypot(p.flat.x - q.flat.x, p.flat.y - q.flat.y) / perMeter / (length(minus(p.world, q.world)) || 1);
    const trust = Math.max(0, Math.min(1, (Math.min(shown(a, b), shown(c, b)) - 0.45) / 0.3));
    if (trust === 0) return spatial;
    const plane = (p: Spot) => ({ x: p.flat.x - b.flat.x, y: p.flat.y - b.flat.y, z: 0 });
    return spatial + (between(plane(a), plane(c)) - spatial) * trust;
  };
  const spot = (part: Part, side: Side): Spot => ({ world: w(part, side), flat: flat(LANDMARK[part][side]) });
  const midSpot = (part: Part): Spot => {
    const [l, r] = [flat(LANDMARK[part].L), flat(LANDMARK[part].R)];
    return { world: mid(part), flat: { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2 } };
  };

  const lineTo = (end: 'ankle' | 'knee') => {
    const foot = mid(end);
    const axis = minus(foot, shoulders);
    const toHip = minus(hips, shoulders);
    const along = dot(toHip, axis) / (dot(axis, axis) || 1);
    return { angle: fused([midSpot('shoulder'), midSpot('hip'), midSpot(end)]), sag: toHip.y - along * axis.y };
  };

  const inMeters = (part: Part) => {
    const [l, r] = [flat(LANDMARK[part].L), flat(LANDMARK[part].R)];
    return { x: (l.x + r.x) / 2 / perMeter, y: (l.y + r.y) / 2 / perMeter };
  };

  return {
    angle: perJoint(([a, b, c], side) => fused([spot(a, side), spot(b, side), spot(c, side)])),
    seen: perJoint((parts, side) => Math.min(...parts.map((part) => visibility(part, side)))),
    lean: between(trunk, { x: 0, y: -1, z: 0 }),
    line: { ankle: lineTo('ankle'), knee: lineTo('knee') },
    wristsAboveShoulders: shoulders.y - mid('wrist').y,
    shouldersAboveElbow: Math.max(...SIDES.map((side) => w('elbow', side).y - w('shoulder', side).y)),
    chinOverHands: world[LANDMARK.nose].y + 0.06 < mid('wrist').y,
    planted: w('ankle', 'L').y > w('ankle', 'R').y ? 'L' : 'R',
    at: { shoulder: inMeters('shoulder'), hip: inMeters('hip') },
    points: PARTS.map(inMeters),
  };
}

/** Both sides, trusting the one the camera sees best (the far arm is often guessed) */
function average(m: Measures, joint: Joint): number {
  const [l, r] = SIDES.map((side) => Math.max(0.02, m.seen[joint][side]) ** 3);
  return (m.angle[joint].L * l + m.angle[joint].R * r) / (l + r);
}

type Measured = Extract<CoachProfile, { low: number }>;

/** The one angle that decides, for exercises with thresholds */
function workingAngle(m: Measures, profile: Measured): number {
  const joint: Joint = profile.kind === 'squat' ? 'knee' : 'elbow';
  if (profile.side === 'planted') return m.angle[joint][m.planted];
  return profile.side === 'min' ? Math.min(m.angle[joint].L, m.angle[joint].R) : average(m, joint);
}

/* ---------- Counting a measured movement ---------- */

const SETTLE_MS = 50;
const MIN_REP_MS = 500;
/** Meters the body has to move: bending an arm without moving is not a push-up */
const MIN_TRAVEL = 0.08;

type RepNews = 'rep' | 'shallow' | 'lockout' | null;

/** Two separate thresholds and a minimum time on each side: a tremor around one of them counts nothing */
class RepCounter {
  private bentPhase = false;
  private since: number | null = null;
  private lastRep = -Infinity;
  private nearly = false;
  private nearlySince: number | null = null;
  private extreme = NaN;
  private home: { x: number; y: number } | null = null;
  private travel = 0;

  constructor(readonly low: number, readonly high: number, private readonly minGap = MIN_REP_MS) {}

  get moving(): boolean {
    return this.bentPhase;
  }

  next(angle: number, bent: boolean, at: { x: number; y: number }, now: number): RepNews {
    const straight = angle > this.high;
    if (Number.isNaN(this.extreme)) this.extreme = angle;
    if (this.home) this.travel = Math.max(this.travel, Math.hypot(at.x - this.home.x, at.y - this.home.y));

    if (!this.bentPhase) {
      if (straight) {
        // Only for a descent seen from its start, that stopped too early
        const shallow = this.home !== null && this.extreme < this.high - 30 && this.extreme > this.low;
        this.extreme = angle;
        this.home = at;
        this.travel = 0;
        this.since = null;
        return shallow ? 'shallow' : null;
      }
      this.extreme = Math.min(this.extreme, angle);
      if (!bent || this.travel < MIN_TRAVEL) {
        this.since = null;
        return null;
      }
      this.since ??= now;
      if (now - this.since < SETTLE_MS) return null;
      this.bentPhase = true;
      this.nearly = false;
      this.nearlySince = null;
      this.extreme = angle;
      this.since = null;
      return null;
    }

    if (straight) {
      this.since ??= now;
      if (now - this.since < SETTLE_MS) return null;
      this.bentPhase = false;
      this.extreme = angle;
      this.home = at;
      this.travel = 0;
      this.since = null;
      if (now - this.lastRep < this.minGap) return null;
      this.lastRep = now;
      return 'rep';
    }
    this.since = null;
    // Almost straight for a moment, then down again without finishing. A single wrong picture is not enough.
    if (angle > Math.max(this.high - 22, this.low + 15)) {
      this.nearlySince ??= now;
      if (now - this.nearlySince >= 180) this.nearly = true;
      this.extreme = Math.max(this.extreme, angle);
      return null;
    }
    this.nearlySince = null;
    if (!this.nearly || angle > this.extreme - 25) return null;
    this.nearly = false;
    this.extreme = angle;
    return 'lockout';
  }
}

/* ---------- Counting any repeated movement ---------- */

/** Smallest swing of a rep in degrees: hips move less than elbows, and are seen better */
const MIN_SWING: Record<Joint, number> = { elbow: 35, shoulder: 35, knee: 35, hip: 24 };
const CYCLE_SMOOTHING_MS = 130;

/** Counts round trips of an angle. The expected amplitude follows the reps already done. */
class CycleCounter {
  private direction: 1 | -1 | 0 = 0;
  private away = false;
  private from = NaN;
  private peak = 0;
  private swings: number[] = [];
  /** Total amplitude, to know which side is working */
  work = 0;
  reps = 0;
  private lastRep = -Infinity;
  private smooth = NaN;
  private at = 0;

  constructor(private readonly minSwing: number) {}

  get moving(): boolean {
    return this.away;
  }

  private threshold(): number {
    const sorted = [...this.swings].sort((a, b) => a - b);
    const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
    return Math.max(this.minSwing, typical * 0.5);
  }

  next(measured: number, now: number): boolean {
    const weight = Number.isNaN(this.smooth) ? 1 : 1 - Math.exp(-(now - this.at) / CYCLE_SMOOTHING_MS);
    const angle = weight === 1 ? measured : this.smooth + (measured - this.smooth) * weight;
    this.smooth = angle;
    this.at = now;
    if (Number.isNaN(this.from)) this.from = angle;
    if (!this.away) {
      const shift = angle - this.from;
      if (this.direction !== 0 && shift * this.direction < 0) {
        this.from = angle;
        return false;
      }
      if (Math.abs(shift) < this.threshold()) return false;
      if (this.direction === 0) this.direction = shift > 0 ? 1 : -1;
      this.away = true;
      this.peak = angle;
      return false;
    }
    if ((angle - this.peak) * this.direction > 0) this.peak = angle;
    const swing = Math.abs(this.peak - this.from);
    if (Math.abs(this.peak - angle) < swing * 0.7 || now - this.lastRep < MIN_REP_MS) return false;
    this.away = false;
    this.from = angle;
    this.swings = [...this.swings.slice(-8), swing];
    this.work += swing;
    this.reps++;
    this.lastRep = now;
    return true;
  }
}

/* ---------- Texts ---------- */

const CUES: Record<CoachProfile['kind'], { shallow: string; lockout: string }> = {
  pushup: { shallow: 'Descends plus bas', lockout: 'Tends bien les bras' },
  pullup: { shallow: 'Monte plus haut', lockout: 'Redescends bras tendus' },
  dip: { shallow: 'Descends plus bas', lockout: 'Tends bien les bras' },
  squat: { shallow: 'Plus bas !', lockout: 'Remonte complètement' },
  plank: { shallow: '', lockout: '' },
  wallsit: { shallow: '', lockout: '' },
  cycle: { shallow: '', lockout: '' },
  timer: { shallow: '', lockout: '' },
};

const START_HINT: Record<CoachProfile['kind'], string> = {
  pushup: 'Mets-toi en position, bras tendus',
  pullup: 'Suspends-toi, bras tendus',
  dip: 'En appui, bras tendus',
  squat: 'Debout, jambes tendues',
  plank: 'Mets-toi en planche',
  wallsit: 'Dos au mur, descends',
  cycle: 'Mets-toi en position',
  timer: 'Mets-toi en position',
};

const spokenTime = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const text = minutes > 0 ? `${minutes} minute${minutes > 1 ? 's' : ''}` : '';
  return rest === 0 ? text : `${text}${text ? ' ' : ''}${rest}${text ? '' : ' secondes'}`;
};

/* ---------- A whole set ---------- */

export type CoachEvent =
  | { type: 'say'; text: string; urgent: boolean }
  | { type: 'rep' }
  | { type: 'tick' }
  | { type: 'go' }
  | { type: 'goal' }
  | { type: 'warn' }
  /** The set is over and can be saved */
  | { type: 'finish' };

export interface CoachView {
  stage: 'framing' | 'countdown' | 'active';
  /** Reps or whole seconds of the current side */
  count: number;
  countdown: number;
  message: string;
  tone: 'info' | 'ok' | 'warn';
  /** Hold: the clock is running */
  running: boolean;
  /** 0 = start position, 1 = full depth. null when it means nothing */
  depth: number | null;
  side: 1 | 2;
  /** Seconds before the set saves itself */
  closing: number | null;
}

export interface CoachOptions {
  /** Reps or seconds, per side. null = as many as possible */
  goal: number | null;
  autoValidate: boolean;
}

const COUNTDOWN_MS = 3000;
const IDLE_MS = 4000;
/** A shorter movement than this does not restart the idle time */
const IDLE_GRACE_MS = 350;
const CLOSING_MS = 3000;
const CUE_SHOWN_MS = 1800;
const CUE_REPEAT_MS = 6000;
const HOLD_START_MS = 1000;
const HOLD_RESUME_MS = 400;
/** A hold keeps running through a blink of the detection, never longer */
const HOLD_GRACE_MS = 250;

export class CoachSession {
  readonly view: CoachView = {
    stage: 'framing', count: 0, countdown: 0, message: '', tone: 'info', running: false, depth: null, side: 1, closing: null,
  };
  autoValidate: boolean;
  /** Smoothed landmarks, to draw them. null when nobody is visible */
  picture: PosePoint[] | null = null;

  private readonly smoother = new Smoother();
  private counter!: RepCounter;
  private cycles!: { mean: CycleCounter; L: CycleCounter; R: CycleCounter };
  private credited = 0;
  /** Angle of the working joint while in the start position */
  private startAngle = NaN;
  private events: CoachEvent[] = [];
  private sides = [0, 0];
  private cue: { text: string; until: number } | null = null;
  private spokenCues = new Map<string, number>();
  private pendingCue: { text: string; since: number } | null = null;
  private now = 0;
  private previous = 0;
  private readySince: number | null = null;
  private notReadySince: number | null = null;
  private countdownFrom = 0;
  private idleSince: number | null = null;
  private restingAt = 0;
  /** Last rep, or last moment away from the start position */
  private lastActiveAt = 0;
  private goalReached = false;
  private announcedReady = false;
  private validSince: number | null = null;
  private invalidSince: number | null = null;
  private finished = false;
  private speed = 1;
  private lastPoints: { x: number; y: number }[] | null = null;
  private heldBefore = 0;

  constructor(private readonly profile: CoachProfile, private readonly options: CoachOptions) {
    this.autoValidate = options.autoValidate;
    this.resetCounters();
  }

  private get hold(): boolean {
    return isHold(this.profile);
  }

  private get amount(): number {
    return this.sides[this.view.side - 1];
  }

  private set amount(value: number) {
    this.sides[this.view.side - 1] = Math.max(0, value);
  }

  /** What goes in the log: reps or seconds, per side when both were done */
  value(): number {
    const [first, second] = this.sides.map(Math.floor);
    return second > 0 && first > 0 ? Math.round((first + second) / 2) : Math.max(first, second);
  }

  adjust(delta: number): void {
    this.amount = this.amount + delta;
    this.view.count = Math.floor(this.amount);
    this.idleSince = null;
    this.lastActiveAt = this.now;
    this.goalReached = this.options.goal !== null && this.amount >= this.options.goal;
  }

  /** Skips the framing help */
  startNow(): CoachEvent[] {
    this.begin();
    return this.flush();
  }

  private flush(): CoachEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  private say(text: string, urgent = false): void {
    this.events.push({ type: 'say', text, urgent });
  }

  /**
   * Straight as measured on this person, from this angle: the start position tells it. Never stricter
   * than the exercise asks, never so low that half a rep would do.
   */
  private straightLimit(low: number, high: number): number {
    return Math.max(low + 35, Math.min(high, Number.isNaN(this.startAngle) ? high - 5 : this.startAngle - 7));
  }

  private resetCounters(): void {
    const { profile } = this;
    this.counter = 'low' in profile ? new RepCounter(profile.low, this.straightLimit(profile.low, profile.high), profile.minGapMs) : new RepCounter(0, 0);
    const swing = MIN_SWING[profile.kind === 'cycle' ? profile.joint : 'hip'];
    this.cycles = { mean: new CycleCounter(swing), L: new CycleCounter(swing), R: new CycleCounter(swing) };
    this.credited = 0;
  }

  private begin(): void {
    this.view.stage = 'active';
    this.idleSince = null;
    this.lastActiveAt = this.now;
    this.validSince = null;
    this.invalidSince = null;
    this.heldBefore = this.amount;
    this.resetCounters();
    if (!this.hold) {
      this.events.push({ type: 'go' });
      this.say('C’est parti !', true);
    }
  }

  /** Call for every picture, with null when nobody is visible */
  update(raw: PoseFrame | null, now: number): CoachEvent[] {
    if (this.finished) return [];
    this.previous = this.now === 0 ? now : this.now;
    this.now = now;
    const frame = raw && raw.world.length >= 29 && raw.image.length >= 29 ? this.smoother.next(raw, now) : null;
    const m = frame ? measure(frame) : null;
    this.picture = frame?.image ?? null;
    const problem = frame ? framingProblem(frame, this.profile) : 'Place-toi devant la caméra';
    this.followSpeed(m);

    if (this.view.stage === 'active') this.active(m, problem);
    else this.prepare(m, problem);

    this.view.count = Math.floor(this.amount);
    if (this.cue && now >= this.cue.until) this.cue = null;
    return this.flush();
  }

  private show(message: string, tone: CoachView['tone']): void {
    this.view.message = message;
    this.view.tone = tone;
  }

  /** Speed of the part of the body that moves most, in meters per second */
  private followSpeed(m: Measures | null): void {
    const dt = (this.now - this.previous) / 1000;
    if (!m) {
      this.lastPoints = null;
      return;
    }
    if (!this.lastPoints || dt <= 0) {
      this.lastPoints ??= m.points;
      return;
    }
    // Speed of a slow average: detection jitter cancels out, real movement does not
    const last = this.lastPoints;
    const weight = 1 - Math.exp(-dt / 0.3);
    const next = last.map((p, i) => ({ x: p.x + (m.points[i].x - p.x) * weight, y: p.y + (m.points[i].y - p.y) * weight }));
    const moved = Math.max(...next.map((p, i) => Math.hypot(p.x - last[i].x, p.y - last[i].y)));
    this.speed += (moved / dt - this.speed) * weight;
    this.lastPoints = next;
  }

  /* ---------- Before the set ---------- */

  private prepare(m: Measures | null, problem: string | null): void {
    const { view, now } = this;
    view.depth = null;
    const ready =
      m !== null &&
      problem === null &&
      // Somebody who starts a little early must not see the countdown start over
      (this.hold || (view.stage === 'countdown' ? inMovement(m, this.profile) : inStartPosition(m, this.profile)));

    if (ready) {
      if (m && view.stage === 'framing' && 'low' in this.profile) {
        const angle = workingAngle(m, this.profile);
        this.startAngle = this.readySince === null ? angle : this.startAngle + (angle - this.startAngle) * 0.15;
      }
      this.readySince ??= now;
      this.notReadySince = null;
    } else {
      this.notReadySince ??= now;
      if (view.stage === 'framing' || now - this.notReadySince > 700) {
        this.readySince = null;
        view.stage = 'framing';
      }
    }

    if (problem === null && !this.announcedReady) {
      this.announcedReady = true;
      this.say(this.hold ? `Corps visible. ${START_HINT[this.profile.kind]}.` : 'Corps visible.');
    }

    if (this.readySince === null) {
      if (problem) this.show(problem, 'info');
      else this.show(START_HINT[this.profile.kind], 'ok');
      return;
    }
    if (view.stage === 'framing') {
      this.show('Corps visible ✓ — Prêt !', 'ok');
      if (now - this.readySince < 600) return;
      if (this.hold) {
        this.begin();
        return;
      }
      view.stage = 'countdown';
      view.countdown = 4;
      this.countdownFrom = now;
    }
    const left = Math.ceil((COUNTDOWN_MS - (now - this.countdownFrom)) / 1000);
    if (left <= 0) {
      this.begin();
      return;
    }
    if (left < view.countdown) {
      view.countdown = left;
      this.events.push({ type: 'tick' });
      this.say(String(left), true);
    }
    this.show('Corps visible ✓ — Prêt !', 'ok');
  }

  /* ---------- During the set ---------- */

  private active(m: Measures | null, problem: string | null): void {
    const resting = this.hold ? this.countHold(m, problem) : this.countReps(m, problem);
    if (this.view.stage !== 'active') return;

    if (this.cue) this.show(this.cue.text, 'warn');
    else if (problem) this.show(problem, 'info');
    else if (this.hold && !this.view.running) this.show(this.amount > 0 ? 'Chrono en pause' : START_HINT[this.profile.kind], 'info');
    else if (this.goalReached) this.show('Objectif atteint !', 'ok');
    else this.show('', 'ok');

    this.closeWhenDone(resting);
  }

  /** Advice that lasts is shown, and said from time to time */
  private advise(text: string | null, settle = 400): void {
    const { now } = this;
    if (!text) {
      this.pendingCue = null;
      return;
    }
    if (this.pendingCue?.text !== text) this.pendingCue = { text, since: now };
    if (now - this.pendingCue.since < settle) return;
    this.cue = { text, until: now + CUE_SHOWN_MS };
    if (now - (this.spokenCues.get(text) ?? -Infinity) < CUE_REPEAT_MS) return;
    this.spokenCues.set(text, now);
    this.events.push({ type: 'warn' });
    this.say(text);
  }

  private addRep(amount = 1): void {
    const { goal } = this.options;
    this.amount = this.amount + amount;
    const count = this.amount;
    this.lastActiveAt = this.now;
    this.idleSince = null;
    this.events.push({ type: 'rep' });
    if (goal !== null && count === goal) {
      this.goalReached = true;
      this.events.push({ type: 'goal' });
      this.say(`${count}. Objectif atteint !`, true);
    } else if (goal !== null && goal >= 5 && goal - count === 2) this.say(`${count}. Plus que 2 !`, true);
    else this.say(String(count), true);
  }

  /** Returns true when the person has stopped */
  private countReps(m: Measures | null, problem: string | null): boolean {
    const { profile, now } = this;
    const still = this.speed < (this.idleSince === null ? 0.14 : 0.22);
    if (!m) return true;

    if (profile.kind === 'cycle') {
      // A joint that is not visible is guessed: better to wait
      if (problem) return still;
      const { angle, seen } = m;
      const { mean, L, R } = this.cycles;
      mean.next(average(m, profile.joint), now);
      for (const side of SIDES) if (seen[profile.joint][side] > 0.5) this.cycles[side].next(angle[profile.joint][side], now);
      const working = profile.side === 'mean' ? mean : L.work >= R.work ? L : R;
      const done = profile.side === 'alternate' ? L.reps + R.reps : working.reps;
      // A count by the wrong side before the right one is known is not added twice
      if (done > this.credited) {
        this.addRep(done - this.credited);
        this.credited = done;
      }
      if (working.moving) this.lastActiveAt = now;
      return still && !working.moving;
    }
    if (!('low' in profile)) return still;

    const angle = workingAngle(m, profile);
    const { low, high } = this.counter;
    this.view.depth = Math.max(0, Math.min(1, (high - angle) / (high - low)));

    const posture = inMovement(m, profile);
    if (posture && this.view.depth > 0.25) this.lastActiveAt = now;
    if (!posture || problem) {
      this.pendingCue = null;
      if (profile.kind === 'pullup' || profile.kind === 'pushup') return !posture || still;
      return still;
    }

    const bent = angle < low || (profile.kind === 'pullup' && m.chinOverHands);
    const at = profile.kind === 'squat' ? m.at.hip : m.at.shoulder;
    const news = this.counter.next(angle, bent, at, now);
    if (news === 'rep') this.addRep();
    else if (news) this.advise(CUES[profile.kind][news], 0);

    if (profile.line && !news) {
      const { angle: straightness, sag } = m.line[profile.line];
      // Knee push-ups: thighs and trunk are measured on a shorter line, so they look more bent
      const limit = profile.line === 'knee' ? 148 : 155;
      this.advise(straightness < limit ? (sag > 0 ? 'Gaine le bassin' : 'Baisse le bassin') : null, 500);
    }

    if (profile.kind === 'squat') return still && angle > high - 20;
    return still && profile.kind !== 'pushup' && profile.kind !== 'pullup';
  }

  private countHold(m: Measures | null, problem: string | null): boolean {
    const { view, now } = this;
    const fault = m && !problem ? holdFault(m, this.profile, view.running) : 'absent';
    const valid = fault === null;

    if (valid) {
      this.invalidSince = null;
      this.validSince ??= now;
      const wait = this.amount > this.heldBefore ? HOLD_RESUME_MS : HOLD_START_MS;
      if (!view.running && now - this.validSince >= wait) {
        view.running = true;
        this.events.push({ type: 'go' });
        if (this.amount === 0) this.say('Chrono lancé, tiens bon !', true);
      } else if (view.running) this.addTime(Math.min(200, now - this.previous) / 1000);
    } else {
      this.validSince = null;
      this.invalidSince ??= now;
      if (view.running && now - this.invalidSince >= HOLD_GRACE_MS) {
        view.running = false;
        this.events.push({ type: 'warn' });
        if (!fault || fault === 'absent' || fault === 'posture') this.say('Chrono en pause');
      }
      if (fault && fault !== 'absent' && fault !== 'posture') this.advise(fault, HOLD_GRACE_MS);
    }
    if (valid) this.pendingCue = null;
    view.depth = null;
    return !view.running;
  }

  private addTime(seconds: number): void {
    const { goal } = this.options;
    const before = Math.floor(this.amount);
    this.amount = this.amount + seconds;
    const total = Math.floor(this.amount);
    this.idleSince = null;
    if (total === before) return;
    if (goal !== null && before < goal && total >= goal) {
      this.goalReached = true;
      this.events.push({ type: 'goal' });
      this.say('Objectif atteint !', true);
      return;
    }
    if (goal !== null && goal >= 25 && total === goal - 10) this.say('Tiens bon, plus que 10 secondes !', true);
    else if (total % (goal !== null && goal <= 30 ? 10 : 15) === 0) this.say(spokenTime(total), true);
  }

  /* ---------- End of the set ---------- */

  private closeWhenDone(resting: boolean): void {
    const { view, now } = this;
    if (this.amount < 1) {
      this.idleSince = null;
      view.closing = null;
      return;
    }
    if (resting && !this.counter.moving) {
      this.idleSince ??= now;
      this.restingAt = now;
    } else if (now - this.restingAt > IDLE_GRACE_MS) this.idleSince = null;

    const firstOfTwo = Boolean(this.profile.eachSide) && view.side === 1;
    const idle = this.idleSince === null ? 0 : now - this.idleSince;
    if (firstOfTwo) {
      // The goal per side is known, or the person has stopped
      const reached = this.goalReached && (this.hold || now - this.lastActiveAt > 1200);
      if (reached || idle > IDLE_MS) this.switchSides();
      return;
    }

    // Goal reached: a few seconds to add more reps, or as long as the hold lasts
    let left: number | null = null;
    if (this.goalReached) left = this.hold ? (view.running ? null : 1500 - idle) : IDLE_MS - (now - this.lastActiveAt);
    else if (idle > IDLE_MS) left = IDLE_MS + CLOSING_MS - idle;

    if (left === null || !this.autoValidate) {
      view.closing = null;
      if (left !== null) this.show(this.goalReached ? 'Objectif atteint !' : 'Série finie ? Touche « Valider »', 'ok');
      return;
    }
    if (left <= 0) {
      this.finished = true;
      this.say(this.hold ? `Série validée : ${spokenTime(this.value())}` : `Série validée : ${this.value()}`, true);
      this.events.push({ type: 'finish' });
      return;
    }
    const seconds = Math.ceil(left / 1000);
    if (view.closing === null && !this.goalReached) this.say('Validation dans 3 secondes');
    view.closing = seconds;
  }

  private switchSides(): void {
    const { view } = this;
    Object.assign(view, { side: 2, stage: 'framing', running: false, closing: null, count: 0 });
    Object.assign(this, { goalReached: false, idleSince: null, readySince: null, notReadySince: null, cue: null });
    this.say('Change de côté', true);
    this.show('Change de côté', 'ok');
    // Leaves time to turn around
    this.readySince = null;
    this.announcedReady = true;
  }
}

/* ---------- Is the person well placed? ---------- */

const NEEDED: Record<CoachProfile['kind'], readonly Part[]> = {
  pushup: ['shoulder', 'elbow', 'wrist', 'hip'],
  pullup: ['shoulder', 'elbow', 'wrist', 'hip'],
  dip: ['shoulder', 'elbow', 'wrist', 'hip'],
  squat: ['shoulder', 'hip', 'knee', 'ankle'],
  plank: ['shoulder', 'elbow', 'hip', 'ankle'],
  wallsit: ['shoulder', 'hip', 'knee', 'ankle'],
  cycle: ['shoulder', 'hip'],
  timer: ['shoulder', 'hip'],
};

function framingProblem({ image, aspect }: PoseFrame, profile: CoachProfile): string | null {
  const parts = new Set(NEEDED[profile.kind]);
  if ('line' in profile && profile.line) parts.add(profile.line);
  if (profile.kind === 'cycle') ANGLES[profile.joint].forEach((part) => parts.add(part));

  // One complete side is enough: the other one is hidden when seen from the side
  let outside = false;
  for (const side of SIDES) {
    const points = [...parts].map((part) => image[LANDMARK[part][side]]);
    const inside = points.every((p) => p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1);
    if (inside && points.every((p) => (p.visibility ?? 0) > 0.5)) {
      const xs = points.map((p) => p.x * aspect);
      const ys = points.map((p) => p.y);
      const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      return size < 0.11 * Math.min(1, aspect) ? 'Approche-toi un peu' : null;
    }
    if (!inside) outside = true;
  }
  return outside ? 'Recule un peu' : 'Montre ton corps en entier';
}

/** Ready to do the first rep */
function inStartPosition(m: Measures, profile: CoachProfile): boolean {
  if (!('low' in profile)) return true;
  if (!inMovement(m, profile)) return false;
  return workingAngle(m, profile) > profile.high - 15;
}

/** Broad position in which reps are counted: nothing counts while walking to the phone */
function inMovement(m: Measures, profile: CoachProfile): boolean {
  switch (profile.kind) {
    case 'pushup': {
      const armsForward = Math.max(m.angle.shoulder.L, m.angle.shoulder.R) > 25 || m.shouldersAboveElbow < 0.1;
      return 'upright' in profile && profile.upright ? armsForward && m.lean < 60 : m.lean > 35;
    }
    case 'pullup':
      return m.wristsAboveShoulders > 0;
    case 'dip':
      return m.lean < 55 && m.wristsAboveShoulders < 0.05;
    case 'squat':
      return m.lean < 75;
    default:
      return true;
  }
}

/** null = correct position. 'posture' = not in the exercise at all. Otherwise the advice to give */
function holdFault(m: Measures, profile: CoachProfile, running: boolean): string | null {
  // Slightly wider limits once it runs, so it does not flicker at the edge
  const slack = running ? 4 : 0;
  if (profile.kind === 'plank') {
    const { angle, sag } = m.line.ankle;
    // Lying flat is also straight and horizontal: the shoulders must be held up by an arm
    if (m.lean < 50 || m.lean > 130 || angle < 110 || m.shouldersAboveElbow < 0.12) return 'posture';
    if (angle >= 160 - slack) return null;
    return sag > 0 ? 'Relève le bassin' : 'Baisse le bassin';
  }
  if (profile.kind === 'wallsit') {
    const knee = average(m, 'knee');
    if (knee > 140 || m.lean > 50) return 'posture';
    if (m.lean > 25 + slack) return 'Colle ton dos au mur';
    if (knee > 110 + slack) return 'Descends un peu';
    if (knee < 75 - slack) return 'Remonte un peu';
  }
  return null;
}
