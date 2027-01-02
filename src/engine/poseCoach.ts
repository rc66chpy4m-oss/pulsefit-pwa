import { CoachProfile, HoldProfile, RepProfile, Zone, isHold } from '../data/cameraCoach';
import { IN_DEGREES, LANDMARK, Measures, Metric, PARTS_OF, Part, PoseFollower, PoseFrame, PosePoint, SIDES, Side, VISIBLE } from './poseMeasures';
import { SwingCounter } from './repCounter';

export { LANDMARK };
export type { PoseFrame, PosePoint };

/**
 * Turns body landmarks into reps, hold time and advice. No camera, no DOM, no clock of its own:
 * everything comes through update(), so scripts/verify-coach.mjs can replay whole workouts.
 *
 * Two rules come before everything else: never keep somebody waiting because a part of the body that is not
 * needed is out of the picture, and never refuse a rep because of an advice about posture.
 */

/** Joints that decide whether a rep or a second counts, highlighted on the picture */
export function activeParts(profile: CoachProfile): readonly Part[] {
  if (profile.kind === 'reps') return [...new Set(profile.signals.flatMap(({ of }) => PARTS_OF[of]))];
  if (profile.kind === 'clock') return [];
  return profile.pose === 'wallsit' ? ['hip', 'knee', 'ankle'] : ['shoulder', 'hip', 'ankle'];
}

/* ---------- Texts ---------- */

const START: Record<RepProfile['move'], string> = {
  push: 'Mets-toi en position, bras tendus',
  dip: 'En appui, bras tendus',
  pull: 'Suspends-toi, bras tendus',
  squat: 'Debout, jambes tendues',
  hinge: 'Mets-toi en position, dos droit',
  other: 'Mets-toi en position',
};
const SHALLOW: Record<RepProfile['move'], string> = {
  push: 'Descends plus bas',
  dip: 'Descends plus bas',
  pull: 'Monte plus haut',
  squat: 'Plus bas !',
  hinge: 'Descends plus bas',
  other: 'Va plus loin dans le mouvement',
};
const LOCKOUT: Record<RepProfile['move'], string> = {
  push: 'Tends bien les bras',
  dip: 'Tends bien les bras',
  pull: 'Redescends bras tendus',
  squat: 'Remonte complètement',
  hinge: 'Redresse-toi complètement',
  other: 'Reviens bien au départ',
};
const HOLD_START: Record<HoldProfile['pose'], string> = {
  plank: 'Mets-toi en planche',
  wallsit: 'Dos au mur, descends',
  flat: 'Allonge-toi et prends la position',
  hang: 'Suspends-toi',
  still: 'Prends la position',
};

const startText = (profile: CoachProfile): string =>
  profile.kind === 'reps' ? START[profile.move] : profile.kind === 'hold' ? HOLD_START[profile.pose] : 'Mets-toi en position';
const visibleText = (zone: Zone): string => (zone === 'upper' ? 'Haut du corps visible' : 'Corps visible');

/** 90 → "1 minute 30", 45 → "45 secondes" */
export function spokenTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const text = minutes > 0 ? `${minutes} minute${minutes > 1 ? 's' : ''}` : '';
  if (rest === 0) return text || '0 seconde';
  return text ? `${text} ${rest}` : `${rest} seconde${rest > 1 ? 's' : ''}`;
}

export const spokenResult = (value: number, timed: boolean): string =>
  timed ? spokenTime(value) : `${value} répétition${value > 1 ? 's' : ''}`;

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
  /** 0 = start position, 1 = full movement. null when it means nothing */
  depth: number | null;
  side: 1 | 2;
  /** Seconds before the set saves itself */
  closing: number | null;
}

export interface CoachOptions {
  /** Reps or seconds, per side. null = as many as possible */
  goal: number | null;
  autoValidate: boolean;
  /** Asks for a little less amplitude: phone badly placed, or difficult exercise */
  soft?: boolean;
  /** Guided workout: a hold ends with its goal instead of lasting as long as possible */
  stopAtGoal?: boolean;
}

const COUNTDOWN_MS = 3000;
/** Still this long before the countdown starts */
const STEADY_MS = 500;
/** Nobody waits longer than this for a better picture or for a perfectly still body */
const PATIENCE_MS = 5000;
const ABSENT_MS = 1500;
/** Still, standing up or gone: the set is over */
const IDLE_MS = 4000;
/** Without a goal people rest between their last reps */
const IDLE_MAX_TEST_MS = 7000;
/** Nothing changes for that long at the bottom: no longer a pause, the person sat or lay down */
const SETTLED_MS = 4000;
/** Stretches have long pauses */
const IDLE_SLOW_MS = 10_000;
/** An advice waits this long: the same rep may still be completed in another measure */
const SECOND_THOUGHT_MS = 500;
const IDLE_GRACE_MS = 350;
/** After the goal: time to start one more rep */
const GOAL_IDLE_MS = 1800;
const MIN_REP_MS = 350;
const CUE_SHOWN_MS = 1800;
const CUE_REPEAT_MS = 6000;
const SWITCH_SIDES_MS = 3000;
/** Amplitude asked for in the tolerant mode */
const SOFT_REACH = 0.85;
/** Meters the shoulders have to travel when the body itself is lifted: bending an arm is not a push-up */
const MIN_TRAVEL = 0.05;

/** What is left of the detector's noise once smoothed. Distances in depth are partly guessed. */
const jitterOf = (metric: Metric): number => {
  if (metric === 'gap' || metric === 'stance' || metric === 'tuck' || metric === 'ahead') return 0.014;
  return IN_DEGREES.has(metric) ? 2.5 : 0.006;
};

interface Track {
  signal: RepProfile['signals'][number];
  /** both, or one side */
  limb: 'both' | Side;
  counter: SwingCounter;
}

export class CoachSession {
  readonly view: CoachView = {
    stage: 'framing', count: 0, countdown: 0, message: '', tone: 'info', running: false, depth: null, side: 1, closing: null,
  };
  autoValidate: boolean;
  soft: boolean;

  private readonly follower = new PoseFollower();
  private visible = false;
  private tracks: Track[] = [];
  /** Last accepted rep of each group of limbs */
  private accepted = new Map<string, number>();
  private halves = 0;
  private doubt: { text: string; since: number } | null = null;
  private gaps: number[] = [];
  private lastRep = -Infinity;
  private travel = { min: 0, max: 0 };
  private startHeight = NaN;

  private events: CoachEvent[] = [];
  private sides = [0, 0];
  private cue: { text: string; until: number } | null = null;
  private spokenCues = new Map<string, number>();
  private pendingCue: { text: string; since: number } | null = null;

  private now = 0;
  private previous = 0;
  private notBefore = 0;
  private seenSince: number | null = null;
  private steadySince: number | null = null;
  private partialSince: number | null = null;
  private lastSeen = 0;
  private countdownFrom = 0;
  private announced = false;

  private idleSince: number | null = null;
  private restingAt = 0;
  private still = false;
  private lastActiveAt = 0;
  private goalReached = false;
  private finished = false;

  private validSince: number | null = null;
  private invalidSince: number | null = null;
  private heldBefore = 0;
  private heldAt: { body: number; hips: number } | null = null;
  /** The position is not recognized but the person is clearly holding something */
  private trusted = false;

  private speed = 1;
  private slow = new Map<number, { x: number; y: number }>();

  constructor(private readonly profile: CoachProfile, private readonly options: CoachOptions) {
    this.autoValidate = options.autoValidate;
    this.soft = options.soft ?? false;
    this.resetTracks();
  }

  /** Smoothed landmarks, to draw them. null when nobody is visible */
  get picture(): PosePoint[] | null {
    return this.visible ? this.follower.picture : null;
  }

  private get timed(): boolean {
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

  private show(message: string, tone: CoachView['tone']): void {
    this.view.message = message;
    this.view.tone = tone;
  }

  private resetTracks(): void {
    const { profile } = this;
    this.accepted.clear();
    this.halves = 0;
    if (profile.kind !== 'reps') return;
    // Lifting the body has one direction; a weight or a limb may also start from the other end
    const flips = !['push', 'dip', 'pull', 'squat'].includes(profile.move) || !profile.signals.some(({ of }) => of === 'body' || of === 'hips');
    const limbs = profile.limbs === 'both' ? (['both'] as const) : SIDES;
    this.tracks = profile.signals.flatMap((signal) =>
      limbs.map((limb) => ({ signal, limb, counter: new SwingCounter(signal.by, jitterOf(signal.of), flips) }))
    );
  }

  private begin(): void {
    this.view.stage = 'active';
    this.view.running = false;
    this.idleSince = null;
    this.lastActiveAt = this.now;
    this.validSince = null;
    this.invalidSince = null;
    this.heldBefore = this.amount;
    this.startHeight = NaN;
    for (const { counter } of this.tracks) counter.start();
    if (this.profile.kind !== 'hold') {
      this.events.push({ type: 'go' });
      this.say('C’est parti !', true);
    }
  }

  /** Call for every picture, with null when nobody is visible */
  update(raw: PoseFrame | null, now: number): CoachEvent[] {
    if (this.finished) return [];
    this.previous = this.now === 0 ? now : this.now;
    this.now = now;
    const usable = raw !== null && raw.world.length >= 29 && raw.image.length >= 29;
    const m = usable ? this.follower.next(raw, now) : null;
    this.visible = m !== null;
    if (m) this.lastSeen = now;
    this.followSpeed(m);

    if (this.view.stage === 'active') this.active(m);
    else this.prepare(m);

    this.view.count = Math.floor(this.amount);
    if (this.cue && now >= this.cue.until) this.cue = null;
    return this.flush();
  }

  /** Speed of the visible part that moves most, in meters per second. A slow average cancels the jitter. */
  private followSpeed(m: Measures | null): void {
    const dt = (this.now - this.previous) / 1000;
    if (!m || dt <= 0) {
      if (!m) this.slow.clear();
      return;
    }
    const weight = 1 - Math.exp(-dt / 0.3);
    let fastest = 0;
    for (const [i, p] of m.points) {
      const old = this.slow.get(i);
      if (!old) {
        this.slow.set(i, p);
        continue;
      }
      const next = { x: old.x + (p.x - old.x) * weight, y: old.y + (p.y - old.y) * weight };
      fastest = Math.max(fastest, Math.hypot(next.x - old.x, next.y - old.y) / dt);
      this.slow.set(i, next);
    }
    for (const i of this.slow.keys()) if (!m.points.has(i)) this.slow.delete(i);
    this.speed += (fastest - this.speed) * weight;
  }

  /* ---------- Before the set ---------- */

  private prepare(m: Measures | null): void {
    const { view, now, profile } = this;
    view.depth = null;
    this.calibrate(m);

    const problem = m ? framingProblem(this.follower.picture!, profile) : 'Place-toi devant la caméra';
    if (problem === null) this.partialSince = null;
    else if (m) this.partialSince ??= now;
    // Good enough after a while: what is visible may well be what counts
    const settled = m !== null && (problem === null || now - (this.partialSince ?? now) > PATIENCE_MS);

    if (view.stage === 'countdown') {
      if (now - this.lastSeen > ABSENT_MS) {
        view.stage = 'framing';
        this.seenSince = this.steadySince = null;
      } else {
        this.count();
        return;
      }
    }

    if (!settled) {
      this.seenSince = this.steadySince = null;
      this.show(problem ?? startText(profile), 'info');
      return;
    }
    if (!this.announced) {
      this.announced = true;
      const text = visibleText(profile.zone);
      this.say(profile.kind === 'hold' ? `${text}. ${startText(profile)}.` : `${text}.`);
    }
    this.show(`${visibleText(profile.zone)} ✓ — Prêt !`, 'ok');
    if (now < this.notBefore) {
      this.show('Change de côté', 'ok');
      return;
    }
    if (profile.kind === 'hold') {
      this.begin();
      return;
    }
    this.seenSince ??= now;
    if (this.speed < 0.25) this.steadySince ??= now;
    else this.steadySince = null;
    if (this.steadySince !== null && now - this.steadySince >= STEADY_MS) {
      view.stage = 'countdown';
      view.countdown = 4;
      this.countdownFrom = now;
      this.count();
    } else if (now - this.seenSince > PATIENCE_MS) {
      // Already moving: no point in counting down
      this.begin();
    }
  }

  private count(): void {
    const { view } = this;
    const left = Math.ceil((COUNTDOWN_MS - (this.now - this.countdownFrom)) / 1000);
    if (left <= 0) {
      this.begin();
      return;
    }
    if (left < view.countdown) {
      view.countdown = left;
      this.events.push({ type: 'tick' });
      this.say(String(left), true);
    }
    this.show(`${visibleText(this.profile.zone)} ✓ — Prêt !`, 'ok');
  }

  private calibrate(m: Measures | null): void {
    if (!m) return;
    for (const { signal, limb, counter } of this.tracks) counter.calibrate(m.of[signal.of][limb], this.now);
  }

  /* ---------- During the set ---------- */

  private active(m: Measures | null): void {
    const { profile } = this;
    if (Number.isNaN(this.startHeight) && m) {
      this.startHeight = m.of.body.both;
      this.travel = { min: this.startHeight, max: this.startHeight };
    }
    const resting = profile.kind === 'reps' ? this.countReps(m, profile) : this.countTime(m, profile);
    if (this.view.stage !== 'active') return;

    if (this.cue) this.show(this.cue.text, 'warn');
    else if (!m) this.show('Place-toi devant la caméra', 'info');
    else if (this.timed && !this.view.running) this.show(this.amount > 0 ? 'Chrono en pause' : startText(profile), 'info');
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

  private addRep(): void {
    const { goal } = this.options;
    this.amount = this.amount + 1;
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

  /**
   * The same rep is read in several measures. The first one to see it complete counts it; the others are
   * ignored when their own descent started before that.
   */
  private accept(group: string, since: number, minGap: number): boolean {
    const last = this.accepted.get(group) ?? -Infinity;
    if (since <= last || this.now - last < minGap) return false;
    this.accepted.set(group, this.now);
    return true;
  }

  /** Returns true when the person has stopped */
  private countReps(m: Measures | null, profile: RepProfile): boolean {
    const { now } = this;
    if (!m) {
      for (const { signal, counter } of this.tracks) if (signal.of === 'body' || signal.of === 'hips') counter.lost(now);
      return now - this.lastSeen > IDLE_GRACE_MS;
    }

    const height = m.of.body.both;
    const rise = height - this.startHeight;
    // Stood up after a floor exercise, or let go of the bar
    const away = (profile.move === 'push' && rise > 0.55) || (profile.move === 'pull' && profile.signals.some(({ of }) => of === 'body') && rise < -0.22);
    if (away) {
      this.view.depth = 0;
      return true;
    }
    this.travel = { min: Math.min(this.travel.min, height), max: Math.max(this.travel.max, height) };

    const reach = this.soft ? SOFT_REACH : 1;
    const need = this.soft ? 0.35 : VISIBLE;
    const liftsBody = ['push', 'dip', 'pull'].includes(profile.move) && profile.signals.some(({ of }) => of === 'body');
    // Two reps are never closer than that, and less than half the usual time between them is one rep seen twice
    const typical = this.gaps.length >= 3 ? [...this.gaps].sort((a, b) => a - b)[Math.floor(this.gaps.length / 2)] : 0;
    const minGap = Math.max(profile.minGapMs ?? MIN_REP_MS, Math.min(1200, typical * 0.4));

    let depth = 0;
    let quiet = Infinity;
    let moving = false;
    let counted = false;
    for (const track of this.tracks) {
      const { signal, limb, counter } = track;
      const { seen } = m.of[signal.of];
      const sight = limb === 'both' ? Math.max(seen.L, seen.R) : seen[limb];
      // Heights of the shoulders and head are always worth reading
      if (sight < (signal.of === 'body' || signal.of === 'head' ? 0.2 : need)) continue;
      const before = counter.reps;
      const heard = counter.next(m.of[signal.of][limb], now, reach);
      depth = Math.max(depth, counter.progress);
      quiet = Math.min(quiet, counter.quietFor(now));
      moving ||= counter.deep || counter.progress > 0.35;
      if ((heard === 'shallow' || heard === 'lockout') && signal === profile.signals[0]) {
        this.doubt ??= { text: (heard === 'shallow' ? SHALLOW : LOCKOUT)[profile.move], since: now };
      }
      if (heard !== 'rep') continue;
      if (liftsBody && signal.of !== 'body' && signal.of !== 'head' && this.travel.max - this.travel.min < MIN_TRAVEL) continue;
      // Only the side that works counts, and it is the one that has done the most
      if (profile.limbs === 'one') {
        const other = this.tracks.find((t) => t.signal === signal && t.limb !== limb);
        if (other && other.counter.reps > before) continue;
      }
      counted = this.accept(profile.limbs === 'turns' ? limb : 'all', counter.since, minGap) || counted;
    }
    if (counted) {
      this.doubt = null;
      this.startHeight = height;
      this.travel = { min: height, max: height };
      this.halves++;
      if (this.halves % profile.cycles === 0) {
        if (this.lastRep > 0) this.gaps = [...this.gaps.slice(-6), now - this.lastRep];
        this.lastRep = now;
        this.addRep();
      }
    } else if (this.doubt && now - this.doubt.since > SECOND_THOUGHT_MS) {
      this.advise(this.doubt.text, 0);
      this.doubt = null;
    }

    this.view.depth = Math.min(1, depth);
    const still = (this.still = this.speed < (this.still ? 0.22 : 0.14));
    const settled = still && quiet > (profile.slow ? IDLE_SLOW_MS : SETTLED_MS);
    if ((moving && !settled) || (depth > 0.2 && !still)) this.lastActiveAt = now;

    if (profile.straight && !this.doubt) {
      // Information only: it never keeps a rep from counting
      const line = profile.straight === 'knee' ? m.kneeLine : m.line;
      this.advise(line && line.angle > 100 && line.angle < 152 ? (line.sag > 0 ? 'Gaine le bassin' : 'Baisse le bassin') : null, 700);
    }

    return still && (!moving || settled);
  }

  private countTime(m: Measures | null, profile: Exclude<CoachProfile, RepProfile>): boolean {
    const { view, now } = this;
    view.depth = null;
    const absent = now - this.lastSeen;

    if (profile.kind === 'clock') {
      const runs = profile.walks || absent < ABSENT_MS;
      if (runs) this.addTime(Math.min(400, now - this.previous) / 1000);
      if (runs !== view.running) {
        view.running = runs;
        if (!runs) this.say('Chrono en pause');
      }
      return !runs;
    }

    const fault = m ? this.holdFault(m, profile) : absent < ABSENT_MS && view.running ? null : 'absent';
    if (fault === null) {
      this.invalidSince = null;
      this.validSince ??= now;
      const first = this.amount === this.heldBefore;
      const wait = !first ? 400 : profile.pose === 'still' ? 2000 : 1000;
      if (!view.running && now - this.validSince >= wait) {
        view.running = true;
        if (m) this.heldAt = { body: m.of.body.both, hips: m.of.hips.both };
        this.events.push({ type: 'go' });
        if (this.amount === 0) this.say('Chrono lancé, tiens bon !', true);
      } else if (view.running) this.addTime(Math.min(400, now - this.previous) / 1000);
      return !view.running;
    }

    this.validSince = null;
    this.invalidSince ??= now;
    const away = fault === 'absent' || fault === 'posture';
    if (view.running && now - this.invalidSince >= (away ? 350 : 500)) {
      view.running = false;
      this.events.push({ type: 'warn' });
      if (away) this.say('Chrono en pause');
    }
    if (!away) this.advise(fault, 400);
    return !view.running;
  }

  /** null = correct. 'posture' = not in the exercise. Otherwise the advice that explains why the clock stopped */
  private holdFault(m: Measures, profile: HoldProfile): string | null {
    const { view } = this;
    // Left the position: much higher or lower than when the clock started. A false start does not count.
    if (!view.running && (this.amount - this.heldBefore < 2 || (profile.pose !== 'still' && !this.trusted))) this.heldAt = null;
    if (this.heldAt) {
      const moved = Math.max(Math.abs(m.of.body.both - this.heldAt.body), m.facing < 0.75 ? Math.abs(m.of.hips.both - this.heldAt.hips) : 0);
      if (moved > 0.3) return 'posture';
      if (view.running) {
        const weight = Math.min(1, (this.now - this.previous) / 4000);
        this.heldAt = {
          body: this.heldAt.body + (m.of.body.both - this.heldAt.body) * weight,
          hips: this.heldAt.hips + (m.of.hips.both - this.heldAt.hips) * weight,
        };
      }
    }
    // Still getting in place
    if (!view.running && this.speed > 0.4) return 'posture';
    const standing = isStanding(m);
    const recognized = poseFault(m, profile.pose, standing, view.running, (text) => this.advise(text, 700));
    if (recognized !== 'posture') {
      this.partialSince = null;
      return recognized;
    }
    if (this.trusted) return null;
    // Not recognized, but still and not simply standing there: the person is holding it, the camera sees it badly
    if (standing || this.speed > 0.25) this.partialSince = null;
    else this.partialSince ??= this.now;
    if (this.partialSince !== null && this.now - this.partialSince > PATIENCE_MS) this.trusted = true;
    return this.trusted ? null : 'posture';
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
    const { view, now, options } = this;
    if (this.amount < 1) {
      this.idleSince = null;
      view.closing = null;
      return;
    }
    if (resting) {
      this.idleSince ??= now;
      this.restingAt = now;
    } else if (now - this.restingAt > IDLE_GRACE_MS) this.idleSince = null;

    const idle = this.idleSince === null ? 0 : now - this.idleSince;
    const slow = this.profile.kind === 'reps' && this.profile.slow;
    const patience = slow ? IDLE_SLOW_MS : options.goal === null ? IDLE_MAX_TEST_MS : IDLE_MS;
    const endsAtGoal = this.timed && (options.stopAtGoal || this.profile.kind === 'clock');

    if (this.profile.eachSide && view.side === 1) {
      const reached = this.goalReached && (this.timed || now - this.lastActiveAt > GOAL_IDLE_MS);
      if (reached || idle > patience) this.switchSides();
      return;
    }

    let left: number | null = null;
    if (this.goalReached) {
      if (endsAtGoal) left = 0;
      else if (this.timed) left = view.running ? null : GOAL_IDLE_MS - idle;
      else left = GOAL_IDLE_MS - (now - this.lastActiveAt);
    } else if (idle > 1000) left = patience - idle;

    if (left === null || !this.autoValidate) {
      view.closing = null;
      if (left !== null && left <= 0) this.show(this.goalReached ? 'Objectif atteint !' : 'Série finie ? Touche « Valider »', 'ok');
      return;
    }
    if (left <= 0) {
      this.finished = true;
      this.events.push({ type: 'finish' });
      return;
    }
    view.closing = left <= 3000 && !this.goalReached ? Math.ceil(left / 1000) : null;
  }

  private switchSides(): void {
    Object.assign(this.view, { side: 2, stage: 'framing', running: false, closing: null, count: 0 });
    Object.assign(this, {
      goalReached: false, idleSince: null, seenSince: null, steadySince: null, partialSince: null, cue: null, heldAt: null, trusted: false,
      // Leaves time to turn around
      notBefore: this.now + SWITCH_SIDES_MS,
      announced: true,
    });
    this.resetTracks();
    this.say('Change de côté', true);
    this.show('Change de côté', 'ok');
  }
}

/* ---------- Is the person in the picture? ---------- */

const NEEDED: Record<Zone, readonly Part[]> = {
  upper: ['shoulder'],
  legs: ['shoulder', 'hip', 'knee'],
  floor: ['shoulder', 'hip'],
};

/** Only asks for what the exercise is read in. A little outside the picture is still usable. */
function framingProblem(image: PosePoint[], { zone }: CoachProfile): string | null {
  const inside = (p: PosePoint) => p.x > -0.03 && p.x < 1.03 && p.y > -0.03 && p.y < 1.03;
  const clear = (p: PosePoint) => (p.visibility ?? 0) > VISIBLE && inside(p);
  const face = image.slice(0, 11).some(clear);
  const parts = NEEDED[zone];
  let outside = false;
  for (const side of SIDES) {
    const points = parts.map((part) => image[LANDMARK[part][side]]);
    if (points.every(clear)) return null;
    outside ||= points.some((p) => !inside(p));
  }
  if (zone === 'upper') return face ? 'Montre tes épaules' : 'Montre ton visage et tes épaules';
  return outside ? 'Recule un peu' : 'Montre tes hanches et tes genoux';
}

/** Upright on straight legs, which no floor exercise looks like */
function isStanding(m: Measures): boolean {
  const legs = Math.max(m.of.thigh.seen.L, m.of.thigh.seen.R) > 0.65;
  return legs && m.upright > 0.36 && m.of.thigh.both < 32 && m.of.knees.both < -0.25;
}

function poseFault(m: Measures, pose: HoldProfile['pose'], standing: boolean, running: boolean, hint: (text: string | null) => void): string | null {
  // Slightly wider limits once it runs, so it does not flicker at the edge
  const slack = running ? 4 : 0;
  switch (pose) {
    case 'plank': {
      if (standing) return 'posture';
      // Lying flat is also straight and horizontal: an arm must hold the shoulders up. Arms pointing at the
      // phone cannot be measured, so nothing is asked from somebody facing it.
      if (m.facing < 0.75 && m.propped < 0.1 - slack / 100) return 'posture';
      if (!m.line) return null;
      const { angle, sag } = m.line;
      if (angle < 110) return 'posture';
      const text = sag > 0 ? 'Relève le bassin' : 'Baisse le bassin';
      if (angle < 146 - slack) return text;
      hint(angle < 157 ? text : null);
      return null;
    }
    case 'wallsit': {
      const { both: knee, seen } = m.of.knee;
      if (standing) return 'posture';
      if (Math.max(seen.L, seen.R) < 0.65) return null;
      if (knee > 142) return 'posture';
      if (knee > 125 + slack) return 'Descends un peu';
      if (knee < 62 - slack) return 'Remonte un peu';
      hint(knee > 114 ? 'Descends un peu' : knee < 72 ? 'Remonte un peu' : null);
      return null;
    }
    case 'flat':
      return standing || m.upright > 0.38 ? 'posture' : null;
    case 'hang':
      return m.of.hands.both > 0.12 ? null : 'posture';
    default:
      return null;
  }
}
