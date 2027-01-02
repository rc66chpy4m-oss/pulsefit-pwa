/**
 * A phone filming the 3D figure of the tutorials, and a pose detector as imperfect as the real one.
 * What was copied from real detections: 3D limbs look less bent than they are, shoulders and hips are always
 * confident, the far arm and leg are not once the person is seen from the side, and hips hidden behind the
 * chest are reported as visible, somewhere plausible.
 */

export function randomizer(seed) {
  let a = seed;
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(uniform() + 1e-9)) * Math.cos(2 * Math.PI * uniform());
}

const NAMES = {
  11: 'shoulderL', 12: 'shoulderR', 13: 'elbowL', 14: 'elbowR', 15: 'wristL', 16: 'wristR', 17: 'gripL', 18: 'gripR', 19: 'gripL', 20: 'gripR',
  23: 'hipL', 24: 'hipR', 25: 'kneeL', 26: 'kneeR', 27: 'ankleL', 28: 'ankleR', 31: 'toeL', 32: 'toeR',
};

/** The 33 landmarks of a solved pose, in centimeters, y up */
export function landmarksOf({ joints, headFront }) {
  const points = Array.from({ length: 33 }, () => joints.head);
  points[0] = joints.head.map((v, i) => v + headFront[i] * 10);
  for (const [index, name] of Object.entries(NAMES)) points[index] = joints[name];
  return points;
}

export const mixPoints = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t));

/** The detector bends limbs wrongly, but knows how long they are */
const CHAINS = [[11, 13, 15, 19], [12, 14, 16, 20], [23, 25, 27], [24, 26, 28]];
function keepLengths(list, real) {
  const out = each(list, (p) => [...p]);
  for (const chain of CHAINS) {
    for (let n = 1; n < chain.length; n++) {
      const [a, b] = [chain[n - 1], chain[n]];
      const length = (q) => Math.hypot(...q[b].map((v, k) => v - q[a][k]));
      const ratio = length(real) / Math.max(1, length(list));
      out[b] = list[b].map((v, k) => out[a][k] + (v - list[a][k]) * ratio);
    }
  }
  return out;
}

const RAD = Math.PI / 180;
/** The landmarks the coach reads. The others are not worth the time of thousands of sets. */
const USED = [0, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28];
const UNUSED = { x: 0.5, y: 0.5, z: 0, visibility: 0 };
/** Like map, for the landmarks that are used */
const each = (list, change) => {
  const out = Array.from({ length: list.length }, () => UNUSED);
  for (const i of list.length === 33 ? USED : list.keys()) out[i] = change(list[i], i);
  return out;
};
const LOWER_BODY = new Set([23, 24, 25, 26, 27, 28, 29, 30, 31, 32]);

/**
 * yaw 0 = seen from the side, 90 = facing the phone. `tilt` > 0 = the phone leans back and looks up.
 * `height` and `distance` in centimeters, from the point the phone looks at.
 * `hidden`: 'absent' = visibility 0 for hips and legs, 'guessed' = reported as visible but wrong.
 * `lost`: landmarks with visibility 0.
 * `ghost`: confidence of a whole standing pair of legs drawn under the shoulders, whatever the body does.
 */
export function createPhone({ yaw = 0, tilt = 6, distance = 240, portrait = true, noise = 1, hidden = null, ghost = null, lost = [], target = [0, 80, 0], height = null }, gauss) {
  const [cy, sy, cp, sp] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD), Math.cos(tilt * RAD), Math.sin(tilt * RAD)];
  const aspect = portrait ? 9 / 16 : 16 / 9;
  // Front camera of an iPhone: about 70 degrees along the long side
  const focal = portrait ? 0.71 : 1.27;
  const drop = height === null ? 0 : target[1] - height;
  const project = (list) =>
    each(list, ([x, y, z]) => {
      const [dx, dy, dz] = [x - target[0], y - target[1] + drop, z - target[2]];
      const right = dx * cy - dz * sy;
      const ahead = distance - (dx * sy + dz * cy);
      // Axes of the tilted phone: depth goes away from it
      return [right, dy * cp - ahead * sp, ahead * cp + dy * sp];
    });
  const center = project([[target[0], target[1] - drop, target[2]]])[0];

  return (points, usual) => {
    const turned = project(points);
    const depth = [turned[11][2], turned[12][2]];
    const sight = (i) => {
      if (lost.includes(i)) return 0;
      if (hidden && LOWER_BODY.has(i)) return hidden === 'absent' ? 0 : 0.95;
      if (ghost !== null && LOWER_BODY.has(i)) return ghost;
      const behind = i < 11 ? 0 : i % 2 ? depth[0] - depth[1] : depth[1] - depth[0];
      if (behind < 18) return 0.97;
      if (i < 13 || i === 23 || i === 24) return 0.93;
      return behind > 30 ? 0.35 : 0.82;
    };
    let guess = project(keepLengths(each(points, (p, i) => p.map((v, k) => v + (usual[i][k] - v) * 0.3)), points));
    let seen = turned;
    if (hidden) {
      // Hips placed just under the shoulders, legs hanging from there
      const invent = (list) => each(list, (p, i) => (LOWER_BODY.has(i) ? [list[11 + ((i + 1) % 2)][0] * 0.8, list[11][1] - 18 - Math.floor((i - 23) / 2) * 9, list[11][2] + 12] : p));
      guess = invent(guess);
      seen = invent(turned);
    }
    if (ghost !== null) {
      const DROP = [45, 45, 88, 88, 129, 129, 132, 132, 132, 132];
      const stand = (list) => each(list, (p, i) => (LOWER_BODY.has(i) ? [(list[11][0] + list[12][0]) / 2 + (i % 2 ? 9 : -9), list[11][1] - DROP[i - 23], list[11][2]] : p));
      guess = stand(guess);
      seen = stand(turned);
    }
    const hips = guess[23].map((v, i) => (v + guess[24][i]) / 2);
    const world = each(guess, (p, i) => {
      const n = noise * (sight(i) < 0.9 ? 2.2 : 1);
      return { x: (p[0] - hips[0] + gauss() * 1.1 * n) / 100, y: -(p[1] - hips[1] + gauss() * 1.1 * n) / 100, z: (p[2] - hips[2] + gauss() * 2.6 * n) / 100, visibility: sight(i) };
    });
    const image = each(seen, (p, i) => {
      const scale = focal / Math.max(20, p[2]);
      const n = gauss() * 0.0018 * noise;
      const m = gauss() * 0.0018 * noise;
      return { x: 0.5 + ((p[0] - center[0]) * scale + n) / aspect, y: 0.5 - (p[1] - center[1]) * scale + m, z: 0, visibility: sight(i) };
    });
    return { image, world, aspect };
  };
}
