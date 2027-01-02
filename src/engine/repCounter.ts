/**
 * Counts the round trips of one measure. Values are turned into progress: 0 = start position, 1 = full
 * movement. The start position is the one seen just before "go", and keeps following the person: nothing
 * depends on an absolute angle or on where the phone is.
 */

export interface Rules {
  /** Progress that a rep has to reach */
  enter: number;
  /** Progress under which the person is back */
  exit: number;
  /**
   * Part of the way back that is enough when the person clearly stops there, because a start position is
   * never found again to the centimeter
   */
  enough: number;
  /** Going down again also ends the rep, when that part of the way back was done */
  bounces: boolean;
}

const SETTLE_MS = 40;
const CALIBRATION_MS = 1000;
/** A descent that gets this far and turns back is an attempt at a rep */
const ATTEMPT = 0.35;
/** Losing sight of somebody this far down, on the way down, is the bottom of a rep */
const LOST_AT = 0.52;
const UNSEEN_MS = 120;
const LEAP = 0.35;

export type RepNews = 'rep' | 'shallow' | 'lockout' | null;

export class SwingCounter {
  deep = false;
  /** When the current or last descent started */
  since = 0;
  reps = 0;
  progress = 0;
  /** Time from the start position to the full movement, in the last rep */
  rise = 0;

  private sign = 1;
  private home = NaN;
  /** Last time it was close to the very first position */
  private homeAt = 0;
  private top = NaN;
  private peak = 0;
  private low = 0;
  private enteredAt: number | null = null;
  private best = 0;
  private leftAt = 0;
  private smooth = NaN;
  private at = 0;
  /** Most of the way was done while the measure was not seen: the detector moved, maybe not the person */
  private leapt = false;
  private recent: { t: number; v: number }[] = [];
  /** Value the measure has stayed close to, and since when */
  private anchor = { v: NaN, t: 0 };
  private readonly noise: number;

  /**
   * @param by signed change for a full movement
   * @param jitter what is left of the detector's noise, in the unit of the measure
   * @param flips the movement may also start from its other end, e.g. a press started with the arms up
   */
  constructor(private readonly by: number, jitter: number, private readonly flips: boolean) {
    this.noise = jitter / Math.abs(by);
  }

  /** How long the measure has not really changed */
  quietFor(now: number): number {
    return now - this.anchor.t;
  }

  /** While waiting for the start: remembers the last second */
  calibrate(raw: number, now: number): void {
    if (Number.isNaN(raw)) return;
    const v = this.follow(raw, now);
    this.recent = [...this.recent.filter(({ t }) => now - t <= CALIBRATION_MS), { t: now, v }];
  }

  /** "Go": somebody who started a little early is measured from the highest point of the last second */
  start(): void {
    if (this.recent.length > 0) this.top = this.home = Math.min(...this.recent.map(({ v }) => v));
  }

  /** Forgets where the person was: the next position is the start */
  reset(): void {
    Object.assign(this, { deep: false, progress: 0, home: NaN, top: NaN, smooth: NaN, best: 0, enteredAt: null, recent: [] });
  }

  /** Detection lost while going down: near the floor, the face leaves the picture. That was the bottom. */
  lost(now: number, { enter }: Rules): void {
    if (this.deep || this.progress < LOST_AT) return;
    this.enter(this.top + Math.max(this.progress, enter), now);
  }

  next(raw: number, now: number, rules: Rules): RepNews {
    const dt = now - this.at;
    const before = this.smooth;
    let v = this.follow(raw, now);
    if (dt > UNSEEN_MS && Math.abs(v - before) > LEAP) this.leapt = true;
    if (!(Math.abs(v - this.anchor.v) < 0.1 + this.noise * 2)) this.anchor = { v, t: now };
    const settled = now - this.anchor.t;
    if (Number.isNaN(this.top)) this.top = this.home = v;

    if (Math.abs(v - this.home) < 0.2) this.homeAt = now;
    if (!this.deep && this.flips && this.reps === 0 && v - this.home < -rules.enter) {
      // Started from the other end: the same movement, read the other way round
      this.sign = -this.sign;
      this.smooth = v = -v;
      this.top = this.home = -this.home;
      this.leftAt = this.homeAt;
      this.anchor = { v, t: now };
    }
    return this.deep ? this.returning(v, now, settled > 350, rules) : this.waiting(v, now, dt, settled > 1500, rules);
  }

  private follow(raw: number, now: number): number {
    const v = (this.sign * raw) / this.by;
    // Small movements are close to the noise and need a longer average
    const tau = this.noise > 0.06 ? 170 : this.noise > 0.03 ? 70 : 25;
    const weight = Number.isNaN(this.smooth) || now - this.at > 700 ? 1 : 1 - Math.exp(-(now - this.at) / tau);
    this.smooth = weight === 1 ? v : this.smooth + (v - this.smooth) * weight;
    this.at = now;
    return this.smooth;
  }

  private enter(v: number, now: number): void {
    this.deep = true;
    this.since = this.leftAt || now;
    this.rise = this.leapt ? 0 : now - this.since;
    this.leapt = false;
    this.peak = this.low = v;
    this.enteredAt = null;
    this.best = 0;
  }

  private waiting(v: number, now: number, dt: number, stable: boolean, { enter }: Rules): RepNews {
    if (v < this.top) this.top = v;
    // Settled a little lower than before: that is the new start position
    else if (stable && v - this.top < 0.5) this.top += (v - this.top) * Math.min(1, dt / 1200);

    const gone = v - this.top;
    this.progress = Math.max(0, gone);
    if (gone < 0.2) this.leftAt = now;
    if (gone >= enter) {
      this.enteredAt ??= now;
      if (now - this.enteredAt >= SETTLE_MS) this.enter(v, now);
      return null;
    }
    this.enteredAt = null;
    this.best = Math.max(this.best, gone);
    if (gone > 0.15) return null;
    const shallow = this.best > ATTEMPT + this.noise && this.noise < 0.1;
    this.best = 0;
    return shallow ? 'shallow' : null;
  }

  private returning(v: number, now: number, stable: boolean, { exit, enough, bounces }: Rules): RepNews {
    if (v >= this.peak) this.peak = this.low = v;
    this.low = Math.min(this.low, v);
    const depth = this.peak - this.top;
    this.progress = Math.max(0, v - this.top);
    const back = this.peak - this.low;

    const home = v - this.top <= exit * Math.max(1, depth);
    const almost = back >= enough * Math.min(depth, 1.2) && (stable || (bounces && v - this.low >= 0.2));
    if (home || almost) {
      this.deep = false;
      this.top = Math.min(this.low, v);
      this.leftAt = now;
      this.reps++;
      return 'rep';
    }
    if (back >= 0.35 * depth && v - this.low >= 0.25) {
      // Came half the way back, then down again
      this.low = v;
      return this.noise < 0.06 ? 'lockout' : null;
    }
    return null;
  }
}
