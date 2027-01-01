import type { V3 } from './types';
import { clamp, mix, mix3 } from './vec';

/** Zoom relative to the framing that shows the whole movement */
const ZOOM = { min: 0.75, max: 3 };
/** The floor is never seen from below, and straight above is close enough to the top */
const PITCH = { min: 0, max: 88 };
const HOME_MS = 420;
/** Time for a released spin to lose about two thirds of its speed */
const GLIDE_MS = 170;
const STILL = 0.004;

const ORIGIN: V3 = [0, 0, 0];

/**
 * What the user adds to the camera of the current tab: angles in degrees, zoom and a point to look
 * at. Shared by every figure of a tutorial, so the good/bad pair always turns together.
 */
export class Orbit {
  yaw = 0;
  pitch = 0;
  zoom = 1;
  /** World offset from the center of the movement */
  focus: V3 = ORIGIN;
  /** Pitch of the tab's own camera, needed to keep the sum within limits */
  basePitch = 0;
  /** Wakes the animation loop */
  onChange?: () => void;

  private spin: { yaw: number; pitch: number } | null = null;
  private homing: { yaw: number; pitch: number; zoom: number; focus: V3; elapsed: number } | null = null;
  private changed = false;
  private wasFree = false;
  private readonly listeners = new Set<() => void>();

  /** False while the camera is exactly where the tab puts it */
  get free(): boolean {
    return (
      Math.abs(this.yaw) > 0.05 ||
      Math.abs(this.pitch) > 0.05 ||
      Math.abs(this.zoom - 1) > 0.004 ||
      this.focus.some((v) => Math.abs(v) > 0.05)
    );
  }

  /** True while a frame has to be drawn, even when the exercise is paused */
  get active(): boolean {
    return this.changed || this.spin !== null || this.homing !== null;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  isFree = (): boolean => this.free;

  turn(yaw: number, pitch: number): void {
    this.homing = null;
    this.rotate(yaw, pitch);
    this.touch();
  }

  /** Returns the factor really applied once the limits are respected */
  scale(factor: number): number {
    this.homing = null;
    const before = this.zoom;
    this.zoom = clamp(before * factor, ZOOM.min, ZOOM.max);
    this.touch();
    return this.zoom / before;
  }

  lookAt(focus: V3): void {
    this.homing = null;
    this.focus = focus;
    this.touch();
  }

  /** Keeps turning after the finger leaves, in degrees per millisecond */
  fling(yaw: number, pitch: number): void {
    this.spin = { yaw: clamp(yaw, -0.9, 0.9), pitch: clamp(pitch, -0.5, 0.5) };
    this.touch();
  }

  /** A new touch stops everything in flight */
  hold(): void {
    this.spin = null;
    this.homing = null;
  }

  /** Back to the camera of the tab, the short way round */
  reset(animate: boolean): void {
    this.spin = null;
    if (!animate) {
      this.clear();
      return;
    }
    const yaw = ((((this.yaw + 180) % 360) + 360) % 360) - 180;
    this.homing = { yaw, pitch: this.pitch, zoom: this.zoom, focus: this.focus, elapsed: 0 };
    this.touch();
  }

  clear(): void {
    this.hold();
    this.yaw = 0;
    this.pitch = 0;
    this.zoom = 1;
    this.focus = ORIGIN;
    this.touch();
  }

  /** Advances what moves by itself. Called once per frame, before drawing. */
  step(ms: number): void {
    this.changed = false;
    if (this.homing) {
      const from = this.homing;
      from.elapsed += ms;
      const t = clamp(from.elapsed / HOME_MS, 0, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      this.yaw = mix(from.yaw, 0, eased);
      this.pitch = mix(from.pitch, 0, eased);
      this.zoom = mix(from.zoom, 1, eased);
      this.focus = mix3(from.focus, ORIGIN, eased);
      if (t >= 1) this.homing = null;
      this.announce();
    } else if (this.spin) {
      this.rotate(this.spin.yaw * ms, this.spin.pitch * ms);
      const decay = Math.exp(-ms / GLIDE_MS);
      this.spin.yaw *= decay;
      this.spin.pitch *= decay;
      if (Math.hypot(this.spin.yaw, this.spin.pitch) < STILL) this.spin = null;
    }
  }

  private rotate(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, PITCH.min - this.basePitch, PITCH.max - this.basePitch);
  }

  private touch(): void {
    this.changed = true;
    this.announce();
    this.onChange?.();
  }

  private announce(): void {
    if (this.free === this.wasFree) return;
    this.wasFree = this.free;
    this.listeners.forEach((listener) => listener());
  }
}
