/**
 * Checks the camera coach without a camera. The 3D figure of the tutorials plays whole sets in front of
 * a virtual phone; its joints become the noisy landmarks a pose detector would give:
 *  - every exercise with a camera button counts exactly the reps done, seen from several angles
 *  - getting in place, walking away, trembling, half reps and bending an arm count nothing
 *  - holds only count the time in a correct position, and give the right advice
 *  - the set saves itself after a rest, and only when asked to
 *  - the pose library is the version that sends nothing to anybody
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadSource } from './load-source.mjs';

const { CAMERA_PROFILES, isHold, CoachSession, EXERCISES, EACH_SIDE, getMovement, solvePose, mixPose, createSampler, phaseStarts, totalSeconds } =
  await loadSource(`
    export { CAMERA_PROFILES, isHold } from './src/data/cameraCoach';
    export { CoachSession } from './src/engine/poseCoach';
    export { EXERCISES } from './src/data/exercises';
    export { EACH_SIDE } from './src/engine/timing';
    export { getMovement } from './src/rig/moves';
    export { solvePose, mixPose } from './src/rig/skeleton';
    export { createSampler, phaseStarts, totalSeconds } from './src/rig/timeline';
  `);

// Whole sets are replayed picture by picture: shared between a few threads
const THREADS = isMainThread ? Math.max(1, Math.min(6, availableParallelism() - 2)) : workerData.threads;
const PART = isMainThread ? 0 : workerData.part;
let turn = 0;
const mine = () => turn++ % THREADS === PART;

const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
const verbose = process.argv.includes('--all');
const problems = [];
const others = isMainThread
  ? Array.from({ length: THREADS - 1 }, (_, i) =>
      new Promise((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: { threads: THREADS, part: i + 1 } });
        worker.once('message', resolve).once('error', reject);
      }))
  : [];
const byId = new Map(EXERCISES.map((exercise) => [exercise.id, exercise]));

/* ---------- Virtual camera ---------- */

/** Same noise at every run */
function randomizer(seed) {
  let a = seed;
  const uniform = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(uniform() + 1e-9)) * Math.cos(2 * Math.PI * uniform());
}

const NAMES = { 11: 'shoulderL', 12: 'shoulderR', 13: 'elbowL', 14: 'elbowR', 15: 'wristL', 16: 'wristR', 23: 'hipL', 24: 'hipR', 25: 'kneeL', 26: 'kneeR', 27: 'ankleL', 28: 'ankleR', 31: 'toeL', 32: 'toeR' };

/** Centimeters, y up */
function pointsOf(pose) {
  const { joints, headFront } = solvePose(pose);
  const points = Array.from({ length: 33 }, () => joints.head);
  points[0] = joints.head.map((v, i) => v + headFront[i] * 10);
  for (const [index, name] of Object.entries(NAMES)) points[index] = joints[name];
  return points;
}

const mixPoints = (a, b, t) => a.map((p, i) => p.map((v, k) => v + (b[i][k] - v) * t));

/** yaw 0 = seen from the side, 90 = facing the phone. pitch > 0 = the phone looks up */
function view(points, usual, { yaw, pitch = 6, noise = 1, portrait = true }, gauss, center) {
  const [cy, sy, cp, sp] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180), Math.cos((pitch * Math.PI) / 180), Math.sin((pitch * Math.PI) / 180)];
  const project = (list) => list.map(([x, y, z]) => {
    const [dx, dy, dz] = [x - center[0], y - center[1], z - center[2]];
    const [right, depth] = [dx * cy + dz * sy, -dx * sy + dz * cy];
    return [right, dy * cp + depth * sp, depth * cp - dy * sp];
  });
  const turned = project(points);
  const aspect = portrait ? 9 / 16 : 16 / 9;
  const distance = portrait ? 430 : 300;
  const focal = portrait ? 1.0 : 1.25;
  const shoulders = [turned[11][2], turned[12][2]];
  const seen = (i) => {
    const far = i >= 11 && (i % 2 ? shoulders[0] - shoulders[1] : shoulders[1] - shoulders[0]) < -18;
    return far ? 0.55 : 0.97;
  };
  // 3D is a guess of the detector, pulled toward a usual position: bent limbs look less bent
  const guess = project(points.map((p, i) => p.map((v, k) => v + (usual[i][k] - v) * 0.3)));
  const hips = guess[23].map((v, i) => (v + guess[24][i]) / 2);
  const world = guess.map((p, i) => {
    const n = noise * (seen(i) < 0.9 ? 2.2 : 1);
    return { x: (p[0] - hips[0] + gauss() * 1.1 * n) / 100, y: -(p[1] - hips[1] + gauss() * 1.1 * n) / 100, z: -(p[2] - hips[2] + gauss() * 2.6 * n) / 100, visibility: seen(i) };
  });
  const image = turned.map((p, i) => {
    const scale = focal / (distance - p[2]);
    return { x: 0.5 + (p[0] * scale + gauss() * 0.0016 * noise) / aspect, y: 0.5 - p[1] * scale + gauss() * 0.0016 * noise, z: 0, visibility: seen(i) };
  });
  return { image, world, aspect };
}

/* ---------- Playing a set ---------- */

const STANDING = pointsOf(getMovement(byId.get('bodyweight_squat')).keys[0]);

/** Runs timed segments [seconds, points at 0..1 | null] through a session, like the camera would */
function play(id, segments, { camera, usual, goal = null, autoValidate = true, fps = 27, seed = 1, center }) {
  const session = new CoachSession(CAMERA_PROFILES[id], { goal, autoValidate });
  const gauss = randomizer(seed);
  const log = { said: [], events: [], finishedAt: null, marks: [], countAt: [], shown: new Set() };
  let now = 1000;
  for (const [seconds, points] of segments) {
    const frames = Math.round(seconds * fps);
    for (let i = 0; i < frames; i++) {
      const body = points?.(i / frames);
      for (const event of session.update(body ? view(body, usual ?? segments.find((s) => s[1])[1](0.5), camera, gauss, center) : null, now)) {
        log.events.push(event.type);
        if (event.type === 'say') log.said.push(event.text);
        if (event.type === 'finish') log.finishedAt = now;
      }
      if (session.view.message) log.shown.add(session.view.message);
      now += 1000 / fps + gauss() * 3;
    }
    log.marks.push(now);
    log.countAt.push(session.value());
  }
  return { session, log, value: session.value() };
}

function scene(id, { reps = 6, depth = 1, mirrored = false } = {}) {
  const movement = getMovement(byId.get(id));
  const sample = createSampler(movement);
  // Start where the limb is straight: a few animations loop from the bottom
  const starts = phaseStarts(movement);
  const profile = CAMERA_PROFILES[id];
  const bend = (at) => ['L', 'R'].reduce((sum, side) => sum + solvePose(sample(at).pose).legs[side].bend, 0);
  const begin = profile?.kind === 'squat' ? [starts[1], starts[2], starts[3], 0].reduce((best, at) => (bend(at) < bend(best) - 15 ? at : best)) : starts[1];
  // Jumps never stop on straight legs: people start standing
  const start = id.startsWith('jump_') ? STANDING : pointsOf(sample(begin, mirrored).pose);
  // The same rep is seen by several cameras: its poses are computed once
  const remember = (compute) => {
    const known = new Map();
    return (t) => {
      if (!known.has(t)) known.set(t, compute(t));
      return known.get(t);
    };
  };
  const rep = (flip) => remember((t) => pointsOf(depth === 1 ? sample(begin + t, flip).pose : mixPose(sample(begin, flip).pose, sample(begin + t, flip).pose, depth)));
  const both = [rep(mirrored), rep(!mirrored)];
  const alternate = movement.alternate && !EACH_SIDE.has(id);
  const seconds = Math.max(2, totalSeconds(movement));
  const xs = start.map((p) => p[0]);
  const ys = start.map((p) => p[1]);
  const zs = start.map((p) => p[2]);
  const mid = (v) => (Math.min(...v) + Math.max(...v)) / 2;
  return {
    center: [mid(xs), mid(ys), mid(zs)],
    arrive: [1.5, (t) => mixPoints(STANDING, start, t)],
    ready: (seconds = 5) => [seconds, () => start],
    reps: Array.from({ length: reps }, (_, i) => [seconds, both[alternate ? i % 2 : 0]]),
    leave: [1.5, (t) => mixPoints(start, STANDING, t)],
    stand: [9, () => STANDING],
    start,
  };
}

const wrong = (name, message) => problems.push(`${name}: ${message}`);

/* ---------- 1. Every exercise counts what was done ---------- */

/** yaw of the phone for each advice given to the person */
const camerasFor = (place) =>
  /face à toi|de face/.test(place)
    ? [{ yaw: 90 }, { yaw: 55 }, { yaw: 120 }]
    : /trois quarts/.test(place)
      ? [{ yaw: 0 }, { yaw: 25 }, { yaw: 50 }]
    : [{ yaw: 0 }, { yaw: 25 }, { yaw: -20, pitch: 12 }];

let sets = 0;
const REPS = 6;
for (const [id, profile] of Object.entries(CAMERA_PROFILES)) {
  if ((only && !only.includes(id)) || !mine()) continue;
  const exercise = byId.get(id);
  if (!exercise) {
    wrong(id, 'has a camera profile but is not in the catalog');
    continue;
  }
  if (exercise.isTimed !== isHold(profile)) wrong(id, `is ${exercise.isTimed ? 'timed' : 'counted'} but the camera does the opposite`);
  if (EACH_SIDE.has(id) !== Boolean(profile.eachSide)) wrong(id, 'one-sided in the catalog and in the camera profile must match');
  if (isHold(profile)) continue;
  const s = scene(id, { reps: REPS });
  for (const [n, camera] of camerasFor(profile.place).entries()) {
    for (const portrait of [true, false]) {
      const { value, log } = play(id, [s.arrive, s.ready(), ...s.reps, s.ready(1)], { camera: { ...camera, portrait }, center: s.center, usual: s.start, seed: n + 1 });
      sets++;
      const name = `${id} (yaw ${camera.yaw}, ${portrait ? 'portrait' : 'landscape'})`;
      if (value !== REPS) wrong(name, `${value} counted for ${REPS} done${log.events.includes('go') ? '' : ', never started'} (shown: ${[...log.shown].join(', ')})`);
      else if (verbose) console.log('ok', name);
    }
  }
}

/* ---------- 2. Traps ---------- */

const SIDE_VIEW = { yaw: 10 };
const check = (name, run) => {
  if (only || !mine()) return;
  sets++;
  try {
    const message = run();
    if (message) wrong(name, message);
  } catch (error) {
    wrong(name, error.stack);
  }
};

check('half push-ups', () => {
  const s = scene('standard_pushup', { depth: 0.3 });
  const { value, log } = play('standard_pushup', [s.arrive, s.ready(), ...s.reps], { camera: SIDE_VIEW, center: s.center });
  if (value !== 0) return `${value} counted`;
  if (!log.said.includes('Descends plus bas')) return 'no advice given';
});
check('correct push-ups get no advice', () => {
  const s = scene('standard_pushup', { reps: 8 });
  const { log } = play('standard_pushup', [s.arrive, s.ready(), ...s.reps], { camera: SIDE_VIEW, center: s.center, usual: s.start });
  const advice = log.said.filter((text) => /bras|bas|bassin/.test(text) && !/Corps/.test(text));
  if (advice.length > 0) return advice.join(', ');
});
check('push-ups never finished at the top', () => {
  const movement = getMovement(byId.get('standard_pushup'));
  const s = scene('standard_pushup');
  const bounce = [3, (t) => pointsOf(mixPose(movement.keys[0], movement.keys[1], 0.55 + 0.42 * Math.cos(t * Math.PI * 2)))];
  const { value, log } = play('standard_pushup', [s.ready(), [1, (t) => pointsOf(mixPose(movement.keys[0], movement.keys[1], t * 0.97))], bounce, bounce, bounce], { camera: SIDE_VIEW, center: s.center, usual: s.start });
  if (value > 0) return `${value} counted`;
  if (!log.said.includes('Tends bien les bras')) return 'no advice given';
});
check('half squats', () => {
  const s = scene('bodyweight_squat', { depth: 0.3 });
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps], { camera: { yaw: 40 }, center: s.center });
  if (value !== 0) return `${value} counted`;
  if (!log.said.includes('Plus bas !')) return 'no advice given';
});
check('trembling at the bottom and at the top', () => {
  const movement = getMovement(byId.get('standard_pushup'));
  const [top, bottom] = [movement.keys[0], movement.keys[1]];
  const s = scene('standard_pushup');
  // The elbow crosses 95 degrees back and forth, then 155 degrees
  const wobble = (around, size) => (t) => pointsOf(mixPose(top, bottom, around + size * Math.sin(t * 60)));
  const { value } = play('standard_pushup', [s.ready(), [2, (t) => pointsOf(mixPose(top, bottom, t * 0.62))], [4, wobble(0.62, 0.08)], [2, (t) => pointsOf(mixPose(top, bottom, 0.62 * (1 - t) + 0.08 * t))], [4, wobble(0.08, 0.06)], s.ready(1)], { camera: SIDE_VIEW, center: s.center });
  if (value !== 1) return `${value} counted for 1`;
});
check('bending the arms while standing is not a push-up', () => {
  const s = scene('standard_pushup');
  const curls = scene('db_bicep_curl');
  const { value } = play('standard_pushup', [s.ready(), ...curls.reps], { camera: SIDE_VIEW, center: s.center });
  if (value !== 0) return `${value} counted`;
});
check('walking to the phone adds nothing', () => {
  const s = scene('standard_pushup', { reps: 4 });
  const { value, log } = play('standard_pushup', [s.arrive, s.ready(), ...s.reps, s.leave, s.stand], { camera: SIDE_VIEW, center: s.center, goal: 20 });
  if (value !== 4) return `${value} counted for 4`;
  if (log.finishedAt === null) return 'the set did not save itself after the rest';
  const waited = (log.finishedAt - log.marks.at(-2)) / 1000;
  if (waited < 3.5 || waited > 8) return `saved ${waited.toFixed(1)} s after standing up`;
});
check('without auto-validation nothing closes', () => {
  const s = scene('standard_pushup', { reps: 3 });
  const { log } = play('standard_pushup', [s.ready(), ...s.reps, s.leave, s.stand], { camera: SIDE_VIEW, center: s.center, goal: 3, autoValidate: false });
  if (log.finishedAt !== null) return 'the set closed itself';
  if (!log.said.some((text) => /Objectif atteint/.test(text))) return 'goal not announced';
});
check('goal reached: extra reps still count, then it closes', () => {
  const s = scene('standard_pushup', { reps: 5 });
  const { value, log } = play('standard_pushup', [s.ready(), ...s.reps, s.ready(6)], { camera: SIDE_VIEW, center: s.center, goal: 4 });
  if (value !== 5) return `${value} counted for 5`;
  if (log.finishedAt === null) return 'did not close';
});
check('a pause in the plank of a push-up does not end the set', () => {
  const s = scene('standard_pushup', { reps: 2 });
  const { value, log } = play('standard_pushup', [s.ready(), ...s.reps, s.ready(9), ...s.reps], { camera: SIDE_VIEW, center: s.center, goal: 10 });
  if (value !== 4 || log.finishedAt !== null) return `${value} counted for 4, closed: ${log.finishedAt !== null}`;
});
check('standing still after squats ends the set', () => {
  const s = scene('bodyweight_squat', { reps: 4 });
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps, s.ready(9)], { camera: { yaw: 40 }, center: s.center, goal: 12 });
  if (value !== 4 || log.finishedAt === null) return `${value} counted for 4, closed: ${log.finishedAt !== null}`;
});
check('leaving the picture ends the set, nobody visible counts nothing', () => {
  const s = scene('bodyweight_squat', { reps: 3 });
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps, [9, null]], { camera: { yaw: 40 }, center: s.center });
  if (value !== 3 || log.finishedAt === null) return `${value} counted for 3, closed: ${log.finishedAt !== null}`;
  const empty = play('bodyweight_squat', [[10, null]], { camera: { yaw: 40 }, center: s.center });
  if (empty.value !== 0 || empty.log.events.includes('go')) return 'started without anybody';
});
check('hands-free start: 3, 2, 1, go', () => {
  const s = scene('standard_pushup', { reps: 0 });
  const { log } = play('standard_pushup', [[2, () => STANDING], s.arrive, s.ready(6)], { camera: SIDE_VIEW, center: s.center });
  const order = log.said.filter((text) => /^[123]$|parti/.test(text)).join(' ');
  if (order !== '3 2 1 C’est parti !') return order || 'silent';
});
check('too close: asked to step back', () => {
  const s = scene('bodyweight_squat');
  const close = s.start.map(([x, y, z]) => [x * 1.8, (y - s.center[1]) * 2.9 + s.center[1], z * 1.8]);
  const { session, log } = play('bodyweight_squat', [[3, () => close]], { camera: { yaw: 90 }, center: s.center });
  if (session.view.message !== 'Recule un peu' || log.events.includes('go')) return session.view.message;
});
check('one side, then the other', () => {
  const [a, b] = [scene('bulgarian_split_squat', { reps: 5 }), scene('bulgarian_split_squat', { reps: 5, mirrored: true })];
  const { value, session, log } = play('bulgarian_split_squat', [a.ready(), ...a.reps, a.ready(2), b.ready(6), ...b.reps, b.ready(8)], { camera: { yaw: 40 }, center: a.center, goal: 5 });
  if (!log.said.includes('Change de côté')) return 'side change not announced';
  if (value !== 5 || session.view.side !== 2 || log.finishedAt === null) return `value ${value}, side ${session.view.side}, closed ${log.finishedAt !== null}`;
});

/* ---------- 3. Holds ---------- */

const heldPose = (id) => pointsOf(getMovement(byId.get(id)).keys[2]);
const near = (value, expected, margin) => Math.abs(value - expected) <= margin;
/** Hips moved up or down, feet and elbows stay in place */
const hipsMoved = (points, cm) => points.map((p, i) => (i === 23 || i === 24 ? [p[0], p[1] + cm, p[2]] : i === 25 || i === 26 ? [p[0], p[1] + cm / 2, p[2]] : p));

for (const [id, yaws] of [['forearm_plank', [0, 25, -20]], ['side_plank', [90, 70]], ['wall_sit', [0, 30]], ['reverse_plank', [0, 20]]]) {
  for (const yaw of yaws) {
    check(`${id} (yaw ${yaw}): 20 s held`, () => {
      const pose = heldPose(id);
      const center = [pose[23][0], 60, 0];
      const { value } = play(id, [[2, () => STANDING], [1, (t) => mixPoints(STANDING, pose, t)], [21.5, () => pose]], { camera: { yaw }, center, usual: pose });
      if (!near(value, 20, 1)) return `${value} s counted`;
    });
  }
}
check('plank: only correct time counts, with the right advice', () => {
  const good = heldPose('forearm_plank');
  const center = [good[23][0], 60, 0];
  const run = play('forearm_plank', [[11.5, () => good], [6, () => hipsMoved(good, -18)], [6, () => good], [6, () => hipsMoved(good, 24)], [5, () => good]], { camera: SIDE_VIEW, center, goal: 60 });
  const [, afterSag, , afterPike] = run.log.countAt;
  if (!near(afterSag, 10, 1)) return `${afterSag} s after the hips dropped, 10 expected`;
  if (!near(afterPike, 15, 2)) return `${afterPike} s after the hips rose, 15 expected`;
  if (!near(run.value, 20, 2)) return `${run.value} s in the end, 20 expected`;
  if (!run.log.said.includes('Relève le bassin')) return 'no advice when the hips drop';
  if (!run.log.said.includes('Baisse le bassin')) return 'no advice when the hips rise';
});
check('lying flat or standing is not a plank', () => {
  const lying = pointsOf(getMovement(byId.get('superman_hold')).keys[0]);
  const { value } = play('forearm_plank', [[10, () => lying], [10, () => STANDING]], { camera: SIDE_VIEW, center: [0, 50, 0] });
  if (value !== 0) return `${value} s counted`;
});
check('hold: milestones and last 10 seconds are said, it closes when released', () => {
  const pose = heldPose('forearm_plank');
  const { value, log } = play('forearm_plank', [[48, () => pose], [1, (t) => mixPoints(pose, STANDING, t)], [5, () => STANDING]], { camera: SIDE_VIEW, center: [pose[23][0], 60, 0], goal: 45 });
  for (const text of ['15 secondes', '30 secondes', 'Tiens bon, plus que 10 secondes !', 'Objectif atteint !']) if (!log.said.includes(text)) return `"${text}" not said`;
  if (!near(value, 47, 1)) return `${value} s counted`;
  if (log.finishedAt === null) return 'did not close';
});

/* ---------- 4. Nothing leaves the phone ---------- */

check('pose library without telemetry', () => {
  const folder = new URL('../node_modules/@mediapipe/tasks-vision/', import.meta.url);
  const { version } = JSON.parse(readFileSync(fileURLToPath(new URL('package.json', folder)), 'utf8'));
  const code = readFileSync(fileURLToPath(new URL('vision_bundle.mjs', folder)), 'utf8');
  const found = code.match(/https?:\/\/[^"'`\s)]+|sendBeacon/);
  if (found) return `version ${version} contains ${found[0]}: versions after 0.10 send usage data to Google`;
});

if (!isMainThread) {
  parentPort.postMessage({ problems, sets });
} else {
  for (const part of await Promise.all(others)) {
    problems.push(...part.problems);
    sets += part.sets;
  }
  report();
}

function report() {
  if (problems.length > 0) {
    console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `- ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log(`${Object.keys(CAMERA_PROFILES).length} exercises with the camera coach, ${sets} sets played: all checks pass`);
}
