import type { HoldProfile } from '../data/cameraCoach';
import { Measures, Metric, SIDES, Side } from './poseMeasures';

/**
 * Decides, picture by picture, whether a hold is really held.
 *
 * During the 3, 2, 1 it learns how high this person is off the floor in this position. After that the clock
 * only runs while that height is kept: shoulders above their support for a plank, hips at knee height for a
 * wall sit, chest or legs lifted for the others. Parts of the body that are not reliable are never looked at.
 */

export interface Fault {
  /**
   * floor = fell back down, form = in position but badly, away = not in the exercise, unseen = cannot tell
   */
  kind: 'floor' | 'form' | 'away' | 'unseen';
  text: string;
}

export const ON_FLOOR = 'Posé au sol — chrono en pause';
export const PAUSED = 'Chrono en pause';
const HIPS_LOW = 'Remonte le bassin';
const HIPS_HIGH = 'Baisse les hanches';

const SEEN_AS: Record<'elbow' | 'wrist', string> = { elbow: 'Montre tes avant-bras et tes épaules', wrist: 'Montre tes mains et tes épaules' };
const GET_READY: Record<HoldProfile['pose'], string> = {
  plank: 'Mets-toi en planche',
  wallsit: 'Dos au mur, descends',
  lift: 'Prends la position, sans reposer le corps',
  hang: 'Suspends-toi',
  still: 'Prends la position',
};
export const readyText = (profile: HoldProfile): string => GET_READY[profile.pose];

/** Part of the calibrated elevation that has to be kept */
const KEEP = { strict: 0.64, tolerant: 0.5 };
/** The same when the support is hidden for a moment: it has not moved, so the shoulders alone must be higher */
const KEEP_BLIND = { strict: 0.72, tolerant: 0.55 };
/** Smallest height of the shoulders above forearms or hands that can be a plank, in meters */
const MIN_GAP = { elbow: 0.15, wrist: 0.28 };
/** Hips away from the straight line: angle of the body, meters under it, or meters since the calibration */
const LINE_MIN = 150;
const SAG_MAX = { start: 0.045, held: 0.065 };
/** On the knees or sitting, the shoulders are this much higher than the hips, even from an angle that hides the line */
const SHOULDERS_OVER_HIPS = { elbow: 0.145, oneArm: 0.22, wrist: 0.26 };
const HIPS_MOVED = { down: 0.09, up: 0.17 };
/** Wall sit: knee angle, and how far the knees may be above or below the hips */
const KNEE = { min: 75, max: 110 };
const KNEE_TOLERANT = { min: 65, max: 125 };
const THIGH = 0.42;
/** Any hold: shoulders this far from where they were are another position */
const LEFT_POSITION = 0.3;

const isHeight = (metric: Metric): boolean => metric === 'body' || metric === 'hips';
const away = (text: string): Fault => ({ kind: 'away', text });
const unseen = (text: string): Fault => ({ kind: 'unseen', text });
const form = (text: string): Fault => ({ kind: 'form', text });
const FLOOR: Fault = { kind: 'floor', text: ON_FLOOR };

interface Sample {
  gap: number;
  torso: number;
  body: number;
  hips: number;
  lifts: number[];
}

const NOTHING: Sample = { gap: NaN, torso: NaN, body: NaN, hips: NaN, lifts: [] };
const average = (values: number[]): number => {
  const known = values.filter((v) => !Number.isNaN(v));
  return known.length === 0 ? NaN : known.reduce((a, b) => a + b, 0) / known.length;
};

export class HoldJudge {
  private samples: { now: number; sample: Sample }[] = [];
  /** Learned during the countdown */
  private reference: Sample | null = null;
  /** Last reliable height of the shoulders above their support, and the height of the body at that moment */
  private support: { gap: number; body: number } | null = null;
  tolerant = false;

  constructor(private readonly profile: HoldProfile) {}

  get calibrated(): boolean {
    return this.reference !== null;
  }

  reset(): void {
    this.samples = [];
    this.reference = null;
    this.support = null;
  }

  /** The position is the right one, and it can be checked. Otherwise, what to do about it */
  ready(m: Measures): Fault | null {
    const fault = this.notReady(m);
    // Nothing has fallen yet
    return fault?.kind === 'floor' ? away(GET_READY[this.profile.pose]) : fault;
  }

  private notReady(m: Measures): Fault | null {
    const { profile } = this;
    const start = away(GET_READY[profile.pose]);
    if (Number.isNaN(m.of.body.both)) return unseen('Montre tes épaules');
    switch (profile.pose) {
      case 'plank': {
        if (m.posture === 'standing' || m.posture === 'seated') return start;
        const gap = this.gapOf(m);
        if (Number.isNaN(gap)) return this.tolerant ? null : unseen(SEEN_AS[profile.support ?? 'elbow']);
        if (gap < MIN_GAP[profile.support ?? 'elbow'] * (this.tolerant ? 0.8 : 1)) return start;
        return this.hips(m);
      }
      case 'wallsit':
        return this.wallSit(m);
      case 'hang':
        if (Number.isNaN(m.of.hands.both)) return unseen('Montre tes mains et tes épaules');
        return m.of.hands.both > 0.28 ? null : start;
      case 'lift': {
        if (m.posture === 'standing' && !profile.upright) return start;
        const shares = (profile.lifts ?? []).filter(({ of }) => !isHeight(of)).map(({ of, rest, held }) => (m.of[of].both - rest) / (held - rest));
        if (shares.length === 0) return null;
        const share = average(shares);
        if (Number.isNaN(share)) return this.tolerant ? null : unseen('Montre tes hanches et tes jambes');
        return share >= (this.tolerant ? 0.35 : 0.45) ? null : start;
      }
      default:
        return m.posture === 'standing' && !profile.upright ? start : null;
    }
  }

  /** While counting down: what this position looks like when it is held */
  learn(m: Measures, now: number): void {
    this.samples = [...this.samples.filter((s) => now - s.now < 1800), { now, sample: this.read(m) }];
  }

  calibrate(): void {
    const list = this.samples.map(({ sample }) => sample);
    if (list.length === 0) return;
    this.reference = {
      gap: average(list.map((s) => s.gap)),
      torso: average(list.map((s) => s.torso)),
      body: average(list.map((s) => s.body)),
      hips: average(list.map((s) => s.hips)),
      lifts: (this.profile.lifts ?? []).map((_, i) => average(list.map((s) => s.lifts[i]))),
    };
    this.samples = [];
  }

  /** Still held, compared with the calibration. dt in ms */
  check(m: Measures, dt: number): Fault | null {
    const { profile } = this;
    const known = this.reference ?? NOTHING;
    const body = m.of.body.both;
    if (Number.isNaN(body)) return unseen('Montre tes épaules');
    const fell = this.fallen(m, known);
    if (fell) return fell;

    switch (profile.pose) {
      case 'plank':
        if (m.posture === 'standing') return away(PAUSED);
        return this.hips(m, known);
      case 'wallsit':
        return this.wallSit(m);
      case 'hang':
        if (Number.isNaN(m.of.hands.both)) return null;
        return m.of.hands.both > 0.22 ? null : away(PAUSED);
      case 'still':
        // A stretch goes deeper little by little: that is not leaving the position
        if (this.reference && dt > 0) this.reference.body += (body - this.reference.body) * Math.min(1, dt / 6000);
        return null;
      default:
        return null;
    }
  }

  private read(m: Measures): Sample {
    return {
      gap: this.gapOf(m),
      torso: m.of.torso.both,
      body: m.of.body.both,
      hips: m.of.hips.both,
      lifts: (this.profile.lifts ?? []).map(({ of }) => m.of[of].both),
    };
  }

  /** Height of the shoulders above the forearms or hands. On one side only, it is the arm that carries. */
  private gapOf(m: Measures): number {
    const { support, oneArm } = this.profile;
    if (!support) return NaN;
    const reading = m.of[support === 'elbow' ? 'elbows' : 'hands'];
    const side = (s: Side) => -reading[s];
    if (!oneArm) return -reading.both;
    const seen = SIDES.map(side).filter((v) => !Number.isNaN(v));
    return seen.length === 0 ? NaN : Math.max(...seen);
  }

  private fallen(m: Measures, known: Sample): Fault | null {
    const body = m.of.body.both;
    const mode = this.tolerant ? 'tolerant' : 'strict';

    if (this.profile.support) {
      const gap = this.gapOf(m);
      if (!Number.isNaN(gap)) this.support = { gap, body };
      // The support stays where it was on the floor: only the shoulders move
      const height = !Number.isNaN(gap) ? gap : this.support ? this.support.gap + body - this.support.body : NaN;
      const keep = Number.isNaN(gap) ? KEEP_BLIND[mode] : KEEP[mode];
      if (!Number.isNaN(known.gap) && !Number.isNaN(height) && height < known.gap * keep) return FLOOR;
      // Tolerant mode without any support in view
      if (Number.isNaN(known.gap) && known.body - body > MIN_GAP[this.profile.support] * 0.6) return FLOOR;
    }

    const lifts = this.profile.lifts ?? [];
    for (const [i, { of, rest, held }] of lifts.entries()) {
      const [value, reference] = [m.of[of].both, known.lifts[i]];
      if (Number.isNaN(value) || reference === undefined || Number.isNaN(reference)) continue;
      const lost = (reference - value) / (held - rest);
      if (lost > (this.tolerant ? 0.7 : 0.5)) return this.profile.upright ? away(PAUSED) : FLOOR;
    }

    if (known.body - body > LEFT_POSITION) return this.profile.pose === 'hang' || this.profile.pose === 'still' ? away(PAUSED) : FLOOR;
    return body - known.body > LEFT_POSITION ? away(PAUSED) : null;
  }

  /** Hips under or over the line of the body. Nothing is said about hips and legs that are not seen. */
  private hips(m: Measures, known?: Sample): Fault | null {
    if (this.profile.anyHips) return null;
    const line = m.line ?? m.kneeLine;
    const slack = this.tolerant ? 1.5 : 1;
    if (line && line.sag > SAG_MAX[known ? 'held' : 'start'] * slack) return form(HIPS_LOW);
    if (line && line.angle < (this.tolerant ? LINE_MIN - 10 : LINE_MIN)) return form(line.sag > 0 ? HIPS_LOW : HIPS_HIGH);
    if (!known && m.of.torso.both > SHOULDERS_OVER_HIPS[this.profile.oneArm ? 'oneArm' : (this.profile.support ?? 'elbow')] * slack) return form(HIPS_LOW);
    if (!known || Number.isNaN(known.torso) || Number.isNaN(m.of.torso.both)) return null;
    const lower = m.of.torso.both - known.torso;
    if (lower > HIPS_MOVED.down * slack) return form(HIPS_LOW);
    return lower < -HIPS_MOVED.up * slack ? form(HIPS_HIGH) : null;
  }

  private wallSit(m: Measures): Fault | null {
    const { min, max } = this.tolerant ? KNEE_TOLERANT : KNEE;
    const raised = m.of.knees.both;
    if (Number.isNaN(raised)) return unseen('Montre tes hanches et tes genoux');
    // Shins are vertical against a wall: the height of the hips above the knees also gives the angle
    const fromHeight = 90 - Math.asin(Math.max(-1, Math.min(1, raised / THIGH))) * (180 / Math.PI);
    const measured = m.of.knee.both;
    // Thighs pointing at the camera: neither is exact, and their errors go in opposite directions
    const angles = Number.isNaN(measured) ? [fromHeight] : m.facing > 0.72 ? [(fromHeight + measured) / 2] : [fromHeight, measured];
    if (raised > 0.22) return FLOOR;
    if (Math.max(...angles) > max) return m.posture === 'standing' || fromHeight > 140 ? away('Dos au mur, descends') : form('Descends, cuisses à l’horizontale');
    return Math.min(...angles) < min ? form('Remonte un peu') : null;
  }
}
