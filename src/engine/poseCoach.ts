import { CoachProfile, Move, RepProfile, Signal, Zone, isHold, neededParts } from '../data/cameraCoach';
import { Fault, HoldJudge, PAUSED, readyText } from './holdJudge';
import { IN_DEGREES, LANDMARK, Measures, Metric, PARTS_OF, Part, PoseFollower, PoseFrame, PosePoint, SIDES, Side, isInPicture } from './poseMeasures';
import { Rules, SwingCounter } from './repCounter';

export { LANDMARK };
export type { PoseFrame, PosePoint };

/**
 * Turns body landmarks into reps, hold time and advice. No camera, no DOM, no clock of its own:
 * everything comes through update(), so scripts/verify-coach.mjs can replay whole workouts.
 *
 * Nothing is counted from a part of the body that is not reliably seen, and nobody is kept waiting for a part
 * that the exercise does not need: push-ups never ask for legs.
 */

/** Joints that decide whether a rep or a second counts, highlighted on the picture */
export function activeParts(profile: CoachProfile): readonly Part[] {
  if (profile.kind === 'reps') return [...new Set(profile.signals.flatMap(({ of }) => PARTS_OF[of]))];
  if (profile.kind === 'clock') return [];
  if (profile.pose === 'wallsit') return ['hip', 'knee', 'ankle'];
  return profile.support ? ['shoulder', profile.support, 'hip'] : ['shoulder', 'hip', 'ankle'];
}

/* ---------- Texts ---------- */

const START: Record<Move, string> = {
  push: 'Mets-toi en position, bras tendus',
  dip: 'En appui, bras tendus',
  pull: 'Suspends-toi, bras tendus',
  squat: 'Debout, jambes tendues',
  hinge: 'Mets-toi en position, dos droit',
  other: 'Mets-toi en position',
};
const TOO_SHORT = 'Amplitude trop courte';
const LOWER = `${TOO_SHORT} — descends plus bas`;
const HIGHER = 'Monte plus haut';
const BEND_KNEES = 'Plie les genoux, ne penche pas juste le dos';
const LOCKOUT: Record<Move, string> = {
  push: 'Tends bien les bras',
  dip: 'Tends bien les bras',
  pull: 'Redescends bras tendus',
  squat: 'Remonte complètement',
  hinge: 'Redresse-toi complètement',
  other: 'Reviens bien au départ',
};
/** A rep whose limbs did not follow */
const UNCONFIRMED: Record<Move, string> = {
  push: 'Descends les épaules, pas seulement la tête',
  dip: 'Plie bien les coudes',
  pull: 'Plie bien les coudes',
  squat: BEND_KNEES,
  hinge: 'Fais le mouvement en entier',
  other: 'Fais le mouvement en entier',
};

const IS_ANGLE = (of: Metric) => IN_DEGREES.has(of) || ['gap', 'stance', 'tuck', 'sweep', 'sway', 'ahead'].includes(of);
function shallowText({ move, signals }: RepProfile): string {
  const [{ of, by }] = signals;
  if (move === 'push') return 'Descends plus bas';
  if (move === 'pull') return HIGHER;
  if (move === 'dip' || move === 'squat') return LOWER;
  if (IS_ANGLE(of)) return `${TOO_SHORT} — va plus loin`;
  return by > 0 ? HIGHER : LOWER;
}

const startText = (profile: CoachProfile): string =>
  profile.kind === 'reps' ? START[profile.move] : profile.kind === 'hold' ? readyText(profile) : 'Mets-toi en position';
const visibleText = (zone: Zone): string => (zone === 'upper' ? 'Haut du corps visible' : 'Corps visible');

/** "Squat classique (poids du corps)" → "Place-toi en position de squat classique" */
export function positionText(exerciseName: string | undefined): string {
  const name = exerciseName?.replace(/\s*\(.*?\)/g, '').trim();
  if (!name) return 'Place-toi en position';
  // Acronyms keep their capitals
  const text = /^.[A-Z-]/.test(name) || /^\w+-[A-Z]/.test(name) ? name : name[0].toLowerCase() + name.slice(1);
  return `Place-toi en position ${/^[aeiouyàâéèêëîïôöûü]/i.test(text) ? 'd’' : 'de '}${text}`;
}

const PART_TEXT: Record<Part, string> = {
  shoulder: 'tes épaules', elbow: 'tes coudes', wrist: 'tes mains', finger: 'tes mains', hip: 'tes hanches', knee: 'tes genoux', ankle: 'tes pieds',
};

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
  /** stop = nothing counts until this is corrected */
  tone: 'info' | 'ok' | 'warn' | 'stop';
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
  /** Occasional help when the camera sees badly: less amplitude, no confirmation by the other joints */
  tolerant?: boolean;
  /** Guided workout: a hold ends with its goal instead of lasting as long as possible */
  stopAtGoal?: boolean;
  /** Name of the exercise, for the advice */
  name?: string;
}

/** A rep has to reach 82 % of the movement and come back under 20 % */
const STRICT: Rules = { enter: 0.82, exit: 0.2, enough: 0.84, bounces: false };
/**
 * Push-ups: the face gets close to the phone and the elbows leave the picture, so a little less is asked from
 * measures that are read together. Back to the top is real: no rep for a rebound at the bottom.
 */
const PUSH_UP: Rules = { enter: 0.67, exit: 0.28, enough: 0.72, bounces: true };
const TOLERANT: Rules = { enter: 0.57, exit: 0.3, enough: 0.6, bounces: true };
/** What the gauge shows as the line to reach */
export const reachedAt = (profile: CoachProfile, tolerant: boolean): number =>
  rulesOf(profile, tolerant).enter;
const rulesOf = (profile: CoachProfile, tolerant: boolean): Rules =>
  tolerant ? TOLERANT : profile.kind === 'reps' && profile.move === 'push' ? PUSH_UP : profile.kind === 'reps' && profile.back ? { ...STRICT, exit: profile.back } : STRICT;

const COUNTDOWN_MS = 3000;
/** Still this long before the countdown starts */
const STEADY_MS = 500;
/** Nobody waits longer than this for a better picture or for a perfectly still body */
const PATIENCE_MS = 5000;
/** Everything is right for this long before saying so: the first pictures of a detection are uncertain */
const SURE_MS = 300;
const DOUBT_MS = 250;
/** A picture without anybody: shorter than that, it is the detector that blinked */
const BLINK_MS = 400;
const ABSENT_MS = 1500;
/** Still, standing up or gone: the set is over */
const IDLE_MS = 4000;
/** Out of a hold before the goal: time to read why the clock stopped, and to get back in position */
const IDLE_HOLD_MS = 8000;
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
const CUE_SHOWN_MS = 1800;
const CUE_REPEAT_MS = 6000;
const SWITCH_SIDES_MS = 3000;
/** Two reps are never closer than that */
const MIN_GAP_MS = 350;
/** Shortest complete rep */
const MIN_CYCLE_MS = { normal: 750, fast: 500 };
/** Part of a rep spent above 20 % of the movement, the only part that is timed */
const TIMED_SHARE = 0.7;
/** From the start to the full movement faster than that: the detector jumped, not the person */
const JUMP_MS = 130;
/** Part of its own movement that a joint has to do to confirm a rep */
const CONFIRMED = 0.45;
/**
 * Push-ups read in the arms: the shoulders have to go down too. From the front they also come closer, which
 * hides most of the descent.
 */
const SHOULDERS_FOLLOW = 0.25;
const MIN_TRAVEL = 0.035;
/** A posture that does not match has to last this long before anything is said */
const WRONG_POSTURE_MS = 500;
/** What counts has not been seen for that long */
const UNSEEN_MS = 1500;
/** Hold: out of position for this long stops the clock. Nobody in the picture is less certain. */
const RELEASED_MS = 350;
const VANISHED_MS = 1000;
/** Back in position for this long starts it again */
const RESUME_MS = 500;
/** Continuous moves: no movement for this long is a rest */
const STOPPED_MS = 2000;

/** What is left of the detector's noise once smoothed. Distances in depth are partly guessed. */
const jitterOf = (metric: Metric): number => {
  if (metric === 'gap' || metric === 'stance' || metric === 'tuck' || metric === 'ahead') return 0.014;
  return IN_DEGREES.has(metric) ? 2.5 : 0.006;
};

interface Track {
  signal: Signal;
  /** both, or one side */
  limb: 'both' | Side;
  counter: SwingCounter;
  seenAt: number;
}

/** What else moved since the start of the rep */
interface Witness {
  signal: Signal;
  limb: 'both' | Side;
  ranges: Record<Side | 'both', { min: number; max: number; seen: number }>;
}

/** The measures of one limb, or of both together. In strict mode the first reliable one counts. */
interface Lane {
  limb: 'both' | Side;
  tracks: Track[];
  driver: Track | null;
  witnesses: Witness[];
  pictures: number;
  /** Furthest the leading measure went while the next one was moving */
  reach: number;
  counted: number;
}

/** On straight legs: at least one knee well under the hips, and the shoulders well above them */
const isUpright = ({ of }: Measures): boolean => !(Math.min(of.knees.L || 0, of.knees.R || 0) > -0.24) && !(of.torso.both < 0.28);

const freshRange = () => ({ min: Infinity, max: -Infinity, seen: 0 });

export class CoachSession {
  readonly view: CoachView = {
    stage: 'framing', count: 0, countdown: 0, message: '', tone: 'info', running: false, depth: null, side: 1, closing: null,
  };
  autoValidate: boolean;

  private lenient: boolean;
  private readonly follower: PoseFollower;
  private readonly judge: HoldJudge | null;
  private visible = false;
  private lanes: Lane[] = [];
  /** Last accepted rep of each group of limbs */
  private accepted = new Map<string, number>();
  private halves = 0;
  private doubt: { text: string; since: number } | null = null;
  private gaps: number[] = [];
  private lastRep = -Infinity;
  private travel = { min: 0, max: 0 };
  private startHeight = NaN;
  private wrongSince: number | null = null;
  private wrong = false;
  private measuredAt = 0;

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
  /** Milliseconds held while it was not certain: only kept if the position turns out to be right */
  private uncertain = 0;
  private fault: Fault | null = null;
  private faultAt = 0;
  private movedAt = 0;
  private relearnSince: number | null = null;

  private speed = 1;
  private slow = new Map<number, { x: number; y: number }>();

  constructor(private readonly profile: CoachProfile, private readonly options: CoachOptions) {
    this.autoValidate = options.autoValidate;
    this.lenient = options.tolerant ?? false;
    this.follower = new PoseFollower(profile.stance);
    this.judge = profile.kind === 'hold' ? new HoldJudge(profile) : null;
    this.tolerant = this.lenient;
    this.resetTracks();
  }

  get tolerant(): boolean {
    return this.lenient;
  }

  set tolerant(on: boolean) {
    this.lenient = on;
    if (this.judge) this.judge.tolerant = on;
  }

  /** Smoothed landmarks, to draw them. null when nobody is visible */
  get picture(): PosePoint[] | null {
    return this.visible ? this.follower.picture : null;
  }

  /** Which of them are really seen: nothing else may be drawn */
  get reliable(): readonly boolean[] {
    return this.follower.reliable;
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
    this.measuredAt = this.now;
    if (profile.kind !== 'reps') return;
    // Lifting the body has one direction; a weight or a limb may also start from the other end
    const flips = !['push', 'dip', 'pull', 'squat'].includes(profile.move) || !profile.signals.some(({ of }) => of === 'body' || of === 'hips');
    const limbs = profile.limbs === 'both' ? (['both'] as const) : SIDES;
    const others = profile.confirm ?? profile.signals.slice(1);
    this.lanes = limbs.map((limb) => ({
      limb,
      tracks: profile.signals.map((signal) => ({ signal, limb, counter: new SwingCounter(signal.by, jitterOf(signal.of), flips), seenAt: -Infinity })),
      driver: null,
      witnesses: others.map((signal) => ({ signal, limb, ranges: { L: freshRange(), R: freshRange(), both: freshRange() } })),
      pictures: 0,
      reach: 0,
      counted: 0,
    }));
  }

  private begin(): void {
    this.view.stage = 'active';
    this.view.running = false;
    this.idleSince = null;
    this.lastActiveAt = this.movedAt = this.measuredAt = this.now;
    this.validSince = null;
    this.invalidSince = null;
    this.uncertain = 0;
    this.fault = null;
    this.startHeight = NaN;
    for (const { tracks } of this.lanes) for (const { counter } of tracks) counter.start();
    if (this.judge) {
      this.judge.calibrate();
      // Without a countdown, the clock waits for a good position
      if (this.judge.calibrated) this.startClock('Chrono lancé, tiens bon !');
      return;
    }
    this.events.push({ type: 'go' });
    this.say('C’est parti !', true);
  }

  private startClock(text: string): void {
    this.view.running = true;
    this.fault = null;
    this.events.push({ type: 'go' });
    this.say(text, true);
  }

  /** Call for every picture, with null when nobody is visible */
  update(raw: PoseFrame | null, now: number): CoachEvent[] {
    if (this.finished) return [];
    this.previous = this.now === 0 ? now : this.now;
    this.now = now;
    this.follower.inPlace = this.view.stage === 'active';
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
      fastest = Math.max(fastest, Math.hypot(next.x - old.x, next.y - old.y) / m.perMeter / dt);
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

    const problem = m ? this.notReady(m) : { text: 'Place-toi devant la caméra', tone: 'info' as const, hidden: true };
    if (problem === null) this.partialSince = null;
    else if (m) this.partialSince ??= now;
    const partial = this.partialSince === null ? 0 : now - this.partialSince;
    // Only the tolerant mode starts without seeing what counts, and never in another position
    const excused = this.lenient && problem !== null && problem.hidden;
    // Already right, and one doubtful picture: noise
    const noise = partial < DOUBT_MS && this.seenSince !== null;
    const ready = m !== null && (problem === null || noise || (excused && partial > PATIENCE_MS));

    if (view.stage === 'countdown') {
      const lost = now - this.lastSeen > ABSENT_MS || (this.judge !== null && problem !== null && !excused && partial > WRONG_POSTURE_MS);
      if (!lost) {
        if (m && this.judge && problem === null) this.judge.learn(m, now);
        this.count();
        return;
      }
      view.stage = 'framing';
      this.seenSince = this.steadySince = null;
      this.judge?.reset();
    }

    if (!ready) {
      this.seenSince = this.steadySince = null;
      // A landmark or a picture that flickers does not change the message
      if (m === null ? now - this.lastSeen > BLINK_MS : partial > DOUBT_MS) this.show(problem?.text ?? startText(profile), problem?.tone ?? 'info');
      else if (view.message === '') this.show(startText(profile), 'info');
      return;
    }
    this.seenSince ??= now;
    if (now - this.seenSince < SURE_MS) {
      if (view.message === '') this.show(startText(profile), 'info');
      return;
    }
    if (!this.announced) {
      this.announced = true;
      this.say(`${visibleText(profile.zone)}.`);
    }
    this.show(`${visibleText(profile.zone)} ✓ — Prêt !`, 'ok');
    if (now < this.notBefore) {
      this.show('Change de côté', 'ok');
      return;
    }
    if (this.speed < 0.25) this.steadySince ??= now;
    else this.steadySince = null;
    if (this.steadySince !== null && now - this.steadySince >= STEADY_MS) {
      view.stage = 'countdown';
      view.countdown = 4;
      this.countdownFrom = now;
      this.count();
    } else if (now - this.seenSince > PATIENCE_MS && !this.judge) {
      // Already moving: no point in counting down
      this.begin();
    }
  }

  /** What keeps the set from starting: a part that is not seen, or another posture */
  private notReady(m: Measures): { text: string; tone: CoachView['tone']; hidden: boolean } | null {
    const { profile } = this;
    const hidden = this.hiddenParts();
    if (hidden) return { text: hidden, tone: 'info', hidden: true };
    if (this.judge) {
      const fault = this.judge.ready(m);
      return fault && { text: fault.text, tone: fault.kind === 'form' ? 'warn' : 'info', hidden: fault.kind === 'unseen' };
    }
    return profile.kind === 'reps' && (this.mismatch(m, profile) || (profile.stance === 'standing' && !isUpright(m))) ? { text: positionText(this.options.name), tone: 'info', hidden: false } : null;
  }

  /** Sitting for a squat, standing for a crunch. Only said when the whole body is seen well enough to be sure. */
  private mismatch({ posture }: Measures, { stance }: CoachProfile): boolean {
    if (posture === null || stance === 'any') return false;
    return stance === 'standing' ? posture !== 'standing' : posture === 'standing';
  }

  /** The first thing to do so that what counts can be seen. null = it is */
  private hiddenParts(): string | null {
    const { profile, follower } = this;
    const sees = (parts: readonly Part[]) => SIDES.filter((side) => parts.every((part) => follower.reliable[LANDMARK[part][side]]));
    const wanted = neededParts(profile);
    const sides = sees(wanted);
    if (profile.kind === 'reps') {
      const pair = (of: Metric) => of === 'gap' || of === 'stance';
      const usable = profile.move === 'squat' ? sides.length > 0 : profile.signals.some(({ of }) => sees(PARTS_OF[of]).length >= (pair(of) || profile.limbs === 'turns' ? 2 : 1));
      if (usable) return null;
      if (sides.length === 1) return 'Tourne-toi vers l’iPhone : je ne vois qu’un côté';
    } else if (sides.length > 0) return null;

    const picture = follower.picture!;
    const lacks = (side: Side) => wanted.filter((part) => !follower.reliable[LANDMARK[part][side]]);
    const missing = lacks('L').length <= lacks('R').length ? { side: 'L' as const, parts: lacks('L') } : { side: 'R' as const, parts: lacks('R') };
    const outside = missing.parts.filter((part) => !isInPicture(picture[LANDMARK[part][missing.side]]));
    if (outside.length > 0 && !(outside.length === 1 && outside[0] === 'shoulder')) return 'Recule un peu';
    const texts = [...new Set(missing.parts.map((part) => PART_TEXT[part]))];
    return `Montre ${texts.slice(0, 2).join(' et ')}`;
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
    for (const { tracks } of this.lanes) for (const { signal, limb, counter } of tracks) counter.calibrate(m.of[signal.of][limb], this.now);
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

    if (this.wrong) this.show(positionText(this.options.name), 'stop');
    else if (this.fault && !this.view.running) this.show(this.fault.kind === 'unseen' ? `${PAUSED} — ${this.fault.text[0].toLowerCase()}${this.fault.text.slice(1)}` : this.fault.text, 'stop');
    else if (this.cue) this.show(this.cue.text, 'warn');
    else if (!m && this.now - this.lastSeen > BLINK_MS) this.show('Place-toi devant la caméra', 'info');
    else if (this.timed && !this.view.running) this.show(this.amount > 0 ? PAUSED : startText(profile), this.amount > 0 ? 'stop' : 'info');
    else if (this.goalReached) this.show('Objectif atteint !', 'ok');
    else if (profile.kind === 'reps' && this.now - this.measuredAt > UNSEEN_MS) this.show(this.hiddenParts() ?? startText(profile), 'info');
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
    const rules = rulesOf(profile, this.lenient);
    if (!m) {
      // The face touches the lower edge at the bottom of a push-up. Anywhere else, not seen is not done.
      if (profile.move === 'push') for (const { tracks } of this.lanes) for (const { signal, counter } of tracks) if (signal.of === 'body') counter.lost(now, rules);
      return now - this.lastSeen > IDLE_GRACE_MS;
    }

    const height = m.of.body.both;
    if (!Number.isNaN(height)) {
      const rise = height - this.startHeight;
      // Stood up after a floor exercise, or let go of the bar
      const away = (profile.move === 'push' && rise > 0.55) || (profile.move === 'pull' && profile.signals.some(({ of }) => of === 'body') && rise < -0.22);
      if (away) {
        this.view.depth = 0;
        return true;
      }
      this.travel = { min: Math.min(this.travel.min, height), max: Math.max(this.travel.max, height) };
    }
    if (this.postureIsWrong(m, profile)) {
      this.view.depth = 0;
      return true;
    }

    const state = { depth: 0, quiet: Infinity, moving: false };
    const counted = profile.move === 'push' ? this.countTogether(m, profile, rules, state) : this.countStrictly(m, profile, rules, state);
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

    this.view.depth = Math.min(1, state.depth);
    const still = (this.still = this.speed < (this.still ? 0.22 : 0.14));
    const settled = still && state.quiet > (profile.slow ? IDLE_SLOW_MS : SETTLED_MS);
    if ((state.moving && !settled) || (state.depth > 0.2 && !still)) this.lastActiveAt = now;

    if (profile.straight && !this.doubt) {
      // Information only: it never keeps a rep from counting
      const line = profile.straight === 'knee' ? m.kneeLine : m.line;
      this.advise(line && line.angle > 118 && line.angle < 152 ? (line.sag > 0 ? 'Gaine le bassin' : 'Baisse le bassin') : null, 700);
    }

    return still && (!state.moving || settled);
  }

  /** Sitting down between two squats is a rest, not half a squat: only the start position is looked at */
  private postureIsWrong(m: Measures, profile: RepProfile): boolean {
    const busy = profile.stance === 'standing' && this.lanes.some(({ tracks }) => tracks.some(({ counter }) => counter.deep || counter.progress > 0.2));
    if (!this.mismatch(m, profile) || (busy && !this.wrong)) {
      this.wrongSince = null;
      if (this.wrong && m.posture !== null) {
        this.wrong = false;
        for (const { tracks } of this.lanes) for (const { counter } of tracks) counter.reset();
        this.startHeight = m.of.body.both;
      }
      return this.wrong;
    }
    this.wrongSince ??= this.now;
    if (!this.wrong && this.now - this.wrongSince > WRONG_POSTURE_MS) {
      this.wrong = true;
      this.doubt = null;
      // Standing up once the set is done needs no comment
      if (this.amount < 1) {
        this.events.push({ type: 'warn' });
        this.say(positionText(this.options.name));
      }
    }
    return this.wrong;
  }

  /** Feeds one measure, when it is reliable right now */
  private feed(track: Track, m: Measures, rules: Rules, state: { depth: number; quiet: number; moving: boolean }) {
    const { now } = this;
    const { signal, limb, counter } = track;
    const value = m.of[signal.of][limb];
    if (Number.isNaN(value)) {
      if (this.profile.kind === 'reps' && this.profile.move === 'push' && signal.of === 'body' && now - track.seenAt < 400) counter.lost(now, rules);
      return undefined;
    }
    track.seenAt = this.measuredAt = now;
    const heard = counter.next(value, now, rules);
    state.depth = Math.max(state.depth, counter.progress);
    state.quiet = Math.min(state.quiet, counter.quietFor(now));
    state.moving ||= counter.deep || counter.progress > 0.35;
    return heard;
  }

  /**
   * Push-ups: every measure is read, and the first one to see a complete rep counts it. From the front, near the
   * floor, nobody knows in advance which one will stay visible.
   */
  private countTogether(m: Measures, profile: RepProfile, rules: Rules, state: { depth: number; quiet: number; moving: boolean }): boolean {
    const { now } = this;
    const body = profile.signals.find(({ of }) => of === 'body');
    // Bending the arms, or nodding, without lowering the shoulders is not a rep
    const travel = body ? Math.max(MIN_TRAVEL, Math.abs(body.by) * (this.lenient ? 0 : SHOULDERS_FOLLOW)) : 0;
    // Less than half the usual time between two reps is one rep seen twice
    const typical = this.gaps.length >= 3 ? [...this.gaps].sort((a, b) => a - b)[Math.floor(this.gaps.length / 2)] : 0;
    const minGap = Math.max(profile.minGapMs ?? MIN_GAP_MS, Math.min(1200, typical * 0.4));
    let counted = false;
    for (const { tracks } of this.lanes) {
      for (const track of tracks) {
        const { signal, counter } = track;
        const heard = this.feed(track, m, rules, state);
        if ((heard === 'shallow' || heard === 'lockout') && signal === profile.signals[0]) {
          this.doubt ??= { text: heard === 'shallow' ? shallowText(profile) : LOCKOUT[profile.move], since: now };
        }
        if (heard !== 'rep') continue;
        if (signal.of !== 'body' && signal.of !== 'head' && this.travel.max - this.travel.min < travel) continue;
        counted = this.accept('all', counter.since, minGap) || counted;
      }
    }
    return counted;
  }

  /** Everything else: one measure leads, goes all the way and comes back, and the other joints confirm it */
  private countStrictly(m: Measures, profile: RepProfile, rules: Rules, state: { depth: number; quiet: number; moving: boolean }): boolean {
    const { now } = this;
    const minGap = profile.minGapMs ?? MIN_GAP_MS;
    let counted = false;
    for (const lane of this.lanes) {
      const lead = this.leader(lane, m, profile);
      const heard = new Map<Track, ReturnType<CoachSession['feed']>>();
      for (const track of lane.tracks) {
        // The others keep their own start position, but the gauge only shows the one that counts
        heard.set(track, this.feed(track, m, rules, track === lead ? state : { depth: 0, quiet: 0, moving: false }));
      }
      if (!lead) continue;
      const { counter } = lead;
      this.watch(lane, m, !counter.deep && counter.progress < 0.2 && heard.get(lead) !== 'rep');

      // Hands above the picture at the top of a press: say it, or nothing ever counts
      if (!counter.deep && counter.progress > 0.35 && Number.isNaN(m.of[lead.signal.of][lane.limb])) this.doubt ??= { text: this.hiddenParts() ?? 'Recule un peu', since: now };

      const news = heard.get(lead);
      if (profile.move === 'squat') {
        // The shoulders did a whole rep and the hips did not: a bow
        const [, chest] = lane.tracks;
        lane.reach = Math.max(lane.reach, counter.progress);
        if ((heard.get(chest) === 'rep' || heard.get(chest) === 'shallow') && lane.reach < 0.4) this.doubt = { text: BEND_KNEES, since: now };
        if (!chest.counter.deep && chest.counter.progress < 0.15) lane.reach = 0;
      }
      if (news === 'shallow') this.doubt ??= { text: shallowText(profile), since: now };
      if (news === 'lockout') this.doubt ??= { text: LOCKOUT[profile.move], since: now };
      if (news !== 'rep') continue;

      const cycle = (now - counter.since) / TIMED_SHARE;
      if (counter.rise < JUMP_MS || cycle < MIN_CYCLE_MS[profile.fast ? 'fast' : 'normal']) continue;
      if (!this.lenient && !this.confirmed(lane)) {
        this.doubt ??= { text: UNCONFIRMED[profile.move], since: now };
        continue;
      }
      // Only the side that works counts, and it is the one that has done the most
      if (profile.limbs === 'one' && this.lanes.some((other) => other !== lane && other.counted > lane.counted)) continue;
      if (this.accept(profile.limbs === 'turns' ? lane.limb : 'all', counter.since, minGap)) {
        lane.counted++;
        counted = true;
      }
    }
    return counted;
  }

  /** The first measure that is seen. It is not changed in the middle of a rep, unless it is gone for good. */
  private leader(lane: Lane, m: Measures, profile: RepProfile): Track | null {
    const { now } = this;
    const seen = (track: Track) => !Number.isNaN(m.of[track.signal.of][track.limb]);
    // Bowing also lowers the shoulders: a squat is only read in the hips, unless the tolerant mode has nothing else
    const candidates = profile.move === 'squat' && !this.lenient ? lane.tracks.slice(0, 1) : lane.tracks;
    const { driver } = lane;
    const best = candidates.find(seen) ?? null;
    if (driver && best !== driver) {
      const gone = now - driver.seenAt;
      if (gone < 600 || (seen(driver) && (driver.counter.deep || driver.counter.progress > 0.2))) return driver;
    }
    if (best && best !== driver) {
      lane.driver = best;
      best.counter.reset();
      for (const witness of lane.witnesses) witness.ranges = { L: freshRange(), R: freshRange(), both: freshRange() };
      lane.pictures = 0;
    }
    return lane.driver;
  }

  /** How far the other joints went since the start position */
  private watch(lane: Lane, m: Measures, atRest: boolean): void {
    if (atRest) lane.pictures = 0;
    lane.pictures++;
    for (const witness of lane.witnesses) {
      for (const side of ['L', 'R', 'both'] as const) {
        const value = m.of[witness.signal.of][side];
        const range = witness.ranges[side];
        if (atRest) range.seen = 0;
        if (Number.isNaN(value)) continue;
        // Joints do not all start together: the last moments of the rest still count, less and less
        if (atRest && range.max > -Infinity) {
          range.min += (value - range.min) * 0.12;
          range.max += (value - range.max) * 0.12;
        }
        range.min = Math.min(range.min, value);
        range.max = Math.max(range.max, value);
        range.seen++;
      }
    }
  }

  /** Nothing is asked from joints that were hidden most of the time */
  private confirmed(lane: Lane): boolean {
    const shares = lane.witnesses.flatMap(({ signal, limb, ranges }) => {
      // Together: the side that did the most, e.g. the front leg of a lunge
      const sides = limb === 'both' ? (['L', 'R', 'both'] as const) : [limb];
      const known = sides.map((side) => ranges[side]).filter(({ seen }) => seen > lane.pictures * 0.6);
      return known.length === 0 ? [] : [Math.max(...known.map(({ min, max }) => max - min)) / Math.abs(signal.by)];
    });
    return shares.length === 0 || shares.some((share) => share >= CONFIRMED);
  }

  private countTime(m: Measures | null, profile: Exclude<CoachProfile, RepProfile>): boolean {
    return profile.kind === 'clock' ? this.runClock(profile.walks, profile.moves ?? false) : this.timeHold(m);
  }

  /** Moves done for a time: the clock runs as long as somebody is doing them */
  private runClock(walks: boolean, moves: boolean): boolean {
    const { view, now } = this;
    // Legs out of the picture may well be moving
    const sees = SIDES.some((side) => this.follower.reliable[LANDMARK.knee[side]]);
    if (this.speed > 0.16 || !sees) this.movedAt = now;
    const resting = moves && !this.lenient && now - this.movedAt > STOPPED_MS;
    const runs = walks || (now - this.lastSeen < ABSENT_MS && !resting);
    view.depth = null;
    if (runs) this.addTime(Math.min(400, now - this.previous) / 1000);
    if (runs !== view.running) {
      view.running = runs;
      if (!runs) this.say(PAUSED);
    }
    return !runs;
  }

  /** The clock only runs while the position learned during the countdown is held */
  private timeHold(m: Measures | null): boolean {
    const { view, now } = this;
    const judge = this.judge!;
    const dt = Math.min(400, now - this.previous);
    view.depth = null;

    if (view.running) {
      const fault = m ? judge.check(m, dt) : { kind: 'unseen' as const, text: 'Place-toi devant la caméra' };
      // One good picture in the middle of a fall is noise
      if (!fault && this.invalidSince !== null && now - this.faultAt < 150) {
        this.uncertain += dt;
        return false;
      }
      if (!fault) {
        this.invalidSince = this.fault = null;
        this.addTime((dt + this.uncertain) / 1000);
        this.uncertain = 0;
        return false;
      }
      this.invalidSince ??= this.previous;
      this.faultAt = now;
      this.uncertain += dt;
      // Gone while going down is a fall
      const falling = this.fault !== null && this.fault.kind !== 'unseen';
      if (!falling || fault.kind !== 'unseen') this.fault = fault;
      if (now - this.invalidSince < (this.fault?.kind === 'unseen' ? VANISHED_MS : RELEASED_MS)) return false;
      view.running = false;
      this.uncertain = 0;
      this.validSince = null;
      this.events.push({ type: 'warn' });
      this.say(this.fault!.kind === 'unseen' ? PAUSED : this.fault!.text, true);
      return true;
    }

    // Same conditions as before the start, and the same elevation as the one learned
    const fault = m ? (judge.ready(m) ?? (judge.calibrated ? judge.check(m, 0) : null)) : null;
    if (!m || fault) {
      this.validSince = null;
      // What made it stop stays on the screen until something more useful can be said
      if (fault && (fault.kind !== 'unseen' || this.fault === null)) this.fault = fault.kind === 'away' && this.fault?.kind === 'floor' ? this.fault : fault;
      // Somewhere else, but in position again: learned again from there
      if (m && fault && judge.calibrated && judge.ready(m) === null && this.speed < 0.2) {
        this.relearnSince ??= now;
        judge.learn(m, now);
        if (now - this.relearnSince > 1500) judge.calibrate();
      } else this.relearnSince = null;
      return true;
    }
    this.relearnSince = null;
    this.validSince ??= now;
    if (!judge.calibrated) judge.learn(m, now);
    if (now - this.validSince < (judge.calibrated ? RESUME_MS : 1000) || this.speed > 0.4) return true;
    if (!judge.calibrated) judge.calibrate();
    this.invalidSince = null;
    this.startClock(this.amount < 1 ? 'Chrono lancé, tiens bon !' : 'C’est reparti !');
    return false;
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
    const patience = slow ? IDLE_SLOW_MS : this.judge ? IDLE_HOLD_MS : options.goal === null ? IDLE_MAX_TEST_MS : IDLE_MS;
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
      // Why the clock stopped is worth more than a reminder
      if (left !== null && left <= 0 && view.tone !== 'stop') this.show(this.goalReached ? 'Objectif atteint !' : 'Série finie ? Touche « Valider »', 'ok');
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
      goalReached: false, idleSince: null, seenSince: null, steadySince: null, partialSince: null, cue: null, fault: null, relearnSince: null,
      // Leaves time to turn around
      notBefore: this.now + SWITCH_SIDES_MS,
      announced: true,
    });
    this.judge?.reset();
    this.resetTracks();
    this.say('Change de côté', true);
    this.show('Change de côté', 'ok');
  }
}
