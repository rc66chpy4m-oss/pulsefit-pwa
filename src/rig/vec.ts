import type { V3 } from './types';

export const RAD = Math.PI / 180;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
export const smoothstep = (from: number, to: number, v: number): number => {
  const t = clamp((v - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export function unit(a: V3, fallback: V3 = [1, 0, 0]): V3 {
  const length = len(a);
  return length < 1e-6 ? fallback : mul(a, 1 / length);
}

/** a + b*kb + c*kc + d*kd, the usual "offset in a local frame" */
export const offset = (origin: V3, b: V3, kb: number, c: V3, kc: number, d: V3, kd: number): V3 => [
  origin[0] + b[0] * kb + c[0] * kc + d[0] * kd,
  origin[1] + b[1] * kb + c[1] * kc + d[1] * kd,
  origin[2] + b[2] * kb + c[2] * kc + d[2] * kd,
];

/** Part of `a` perpendicular to the unit vector `axis`, normalized */
export const perpendicular = (a: V3, axis: V3, fallback: V3): V3 =>
  unit(sub(a, mul(axis, dot(a, axis))), fallback);

/** Rotates `a` toward the perpendicular unit vector `b` */
export const rotateToward = (a: V3, b: V3, degrees: number): V3 => {
  const c = Math.cos(degrees * RAD);
  const s = Math.sin(degrees * RAD);
  return [a[0] * c + b[0] * s, a[1] * c + b[1] * s, a[2] * c + b[2] * s];
};
