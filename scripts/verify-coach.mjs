/**
 * Checks the camera coach without a camera. The 3D figure of the tutorials plays whole sets in front of a
 * virtual phone (scripts/virtual-phone.mjs) that is as imperfect as the real detector:
 *  - all exercises of the catalog have a camera profile, counted ones in reps and timed ones in seconds
 *  - each of them counts exactly what was done, wherever the phone may be for that exercise
 *  - push-ups with the phone on the floor in front: legs absent or invented, face lost at the bottom
 *  - getting in place, walking away, trembling, half reps and bending an arm count nothing
 *  - holds count the time in position, and only that
 *  - a whole guided workout goes from the first set to Apple Health without a touch
 *  - the pose library is the version that sends nothing to anybody
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadSource } from './load-source.mjs';
import { createPhone, landmarksOf, mixPoints, randomizer } from './virtual-phone.mjs';

const {
  CAMERA_PROFILES, isHold, CoachSession, logSets, adjustLastSet, nextOpenExercise, setDoneText, restEndText, buildAppleHealthPayload, buildShortcutUrl, EXERCISES, EACH_SIDE, getMovement, solvePose, mixPose, createSampler, phaseStarts, totalSeconds,
} = await loadSource(`
    export { CAMERA_PROFILES, isHold } from './src/data/cameraCoach';
    export { CoachSession } from './src/engine/poseCoach';
    export { logSets, adjustLastSet, nextOpenExercise, setDoneText, restEndText } from './src/engine/guidedWorkout';
    export { buildAppleHealthPayload, buildShortcutUrl } from './src/services/appleHealth';
    export { EXERCISES } from './src/data/exercises';
    export { EACH_SIDE } from './src/engine/timing';
    export { getMovement } from './src/rig/moves';
    export { solvePose, mixPose } from './src/rig/skeleton';
    export { createSampler, phaseStarts, totalSeconds } from './src/rig/timeline';
  `);

// Whole sets are replayed picture by picture: shared between a few threads
const THREADS = isMainThread ? Math.max(1, Math.min(6, availableParallelism() - 1)) : workerData.threads;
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
const pointsOf = (pose) => landmarksOf(solvePose(pose));
const wrong = (name, message) => problems.push(`${name}: ${message}`);
let sets = 0;

/* ---------- Playing a set ---------- */

const STANDING = pointsOf(getMovement(byId.get('bodyweight_squat')).keys[0]);

/** Runs timed segments [seconds, points at 0..1 | null] through a session, like the camera would */
function play(id, segments, { camera = {}, usual, goal = null, autoValidate = true, fps = 20, seed = 1, target, soft = false, blind = null }) {
  const session = new CoachSession(CAMERA_PROFILES[id], { goal, autoValidate, soft });
  const gauss = randomizer(seed);
  const look = createPhone({ ...camera, target: camera.target ?? target }, gauss);
  const reference = usual ?? segments.find((s) => s[1])[1](0.5);
  const log = { said: [], events: [], finishedAt: null, marks: [], countAt: [], shown: new Set() };
  let now = 1000;
  for (const [seconds, points] of segments) {
    const frames = Math.round(seconds * fps);
    for (let i = 0; i < frames; i++) {
      const body = points?.(i / frames);
      const seen = body && !(blind && blind(body)) ? look(body, reference) : null;
      for (const event of session.update(seen, now)) {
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

const remember = (compute) => {
  const known = new Map();
  return (t) => {
    if (!known.has(t)) known.set(t, compute(t));
    return known.get(t);
  };
};

function scene(id, { reps = 5, depth = 1, mirrored = false, pace = 1 } = {}) {
  const movement = getMovement(byId.get(id));
  const sample = createSampler(movement);
  const profile = CAMERA_PROFILES[id];
  // Start where people start: standing for a squat, even when the animation loops from the bottom
  const starts = phaseStarts(movement);
  const height = (at) => solvePose(sample(at).pose).joints.neck[1];
  const begin = profile.move === 'squat' ? [starts[1], starts[2], starts[3], 0].reduce((best, at) => (height(at) > height(best) + 4 ? at : best)) : starts[1];
  const start = id.startsWith('jump_') || id === 'skater_hops' ? STANDING : pointsOf(sample(begin, mirrored).pose);
  const rep = (flip) => remember((t) => pointsOf(depth === 1 ? sample(begin + t, flip).pose : mixPose(sample(begin, flip).pose, sample(begin + t, flip).pose, depth)));
  const both = [rep(mirrored), rep(!mirrored)];
  const alternate = movement.alternate && !EACH_SIDE.has(id);
  const seconds = Math.max(1.5, totalSeconds(movement)) / pace;
  const all = Array.from({ length: 12 }, (_, i) => both[0](i / 12)).flat();
  const mid = (k) => (Math.min(...all.map((p) => p[k])) + Math.max(...all.map((p) => p[k]))) / 2;
  return {
    target: [mid(0), mid(1), mid(2)],
    arrive: [1.5, (t) => mixPoints(STANDING, start, t)],
    ready: (wait = 4.3) => [wait, () => start],
    reps: Array.from({ length: reps }, (_, i) => [seconds, both[alternate ? i % 2 : 0]]),
    leave: [1.5, (t) => mixPoints(start, STANDING, t)],
    stand: (wait = 7) => [wait, () => STANDING],
    start,
  };
}

/* ---------- 1. The whole catalog ---------- */

const VIEWS = {
  any: [{ yaw: 0 }, { yaw: 45 }, { yaw: 90 }, { yaw: -40, tilt: 12 }, { yaw: 20, portrait: false }],
  front: [{ yaw: 90 }, { yaw: 65 }, { yaw: 115 }],
  side: [{ yaw: 0 }, { yaw: 25 }, { yaw: -25 }],
};
/** Phone on the floor, leaning back, about one meter in front of the face */
const FLOOR = { yaw: 90, tilt: 12, distance: 125, height: 14 };
const floorView = (s, extra = {}) => ({ ...FLOOR, target: [s.start[11][0], s.target[1], 0], ...extra });

const REPS = 5;
for (const exercise of EXERCISES) {
  const { id } = exercise;
  if ((only && !only.includes(id)) || !mine()) continue;
  const profile = CAMERA_PROFILES[id];
  if (!profile) {
    wrong(id, 'has no camera profile');
    continue;
  }
  if (exercise.isTimed !== isHold(profile)) wrong(id, `is ${exercise.isTimed ? 'timed' : 'counted'} but the camera does the opposite`);
  if (EACH_SIDE.has(id) !== Boolean(profile.eachSide)) wrong(id, 'one-sided in the catalog and in the camera profile must match');

  const views = VIEWS[profile.from].map((camera) => ({ ...camera }));
  if (profile.zone === 'upper') views.push({ yaw: profile.from === 'side' ? 15 : 90, hidden: 'absent', legs: 'hidden' });

  if (isHold(profile)) {
    const pose = pointsOf(getMovement(exercise).keys[2]);
    const all = [...pose, ...STANDING];
    const target = [pose[23][0], Math.max(40, (Math.min(...all.map((p) => p[1])) + Math.max(...pose.map((p) => p[1]))) / 2), 0];
    for (const [n, camera] of views.entries()) {
      // Seen arriving, then 15 s in position, then standing up
      const { value, log } = play(id, [[1, () => STANDING], [1.2, (t) => mixPoints(STANDING, pose, t)], [15, () => pose], [1, (t) => mixPoints(pose, STANDING, t)]], { camera, target, usual: pose, seed: n + 1 });
      sets++;
      const [low, high] = profile.kind === 'clock' ? [10, 15] : [11, 16];
      if (value < low || value > high) wrong(`${id} (yaw ${camera.yaw}${camera.legs ? ', legs hidden' : ''})`, `${value} s counted for 15 s held (shown: ${[...log.shown].join(', ')})`);
    }
    continue;
  }

  const s = scene(id, { reps: REPS });
  if (profile.move === 'push' && profile.from === 'any' && profile.zone === 'upper' && s.start[11][1] < 110) {
    views.push(floorView(s, { hidden: 'absent', legs: 'absent' }), floorView(s, { hidden: 'guessed', legs: 'invented' }));
  }
  for (const [n, camera] of views.entries()) {
    const { value, log } = play(id, [s.arrive, s.ready(), ...s.reps, s.ready(1)], { camera, target: s.target, usual: s.start, seed: n + 1 });
    sets++;
    const name = `${id} (yaw ${camera.yaw}${camera.portrait === false ? ', landscape' : ''}${camera.height ? ', phone on the floor' : ''}${camera.legs ? `, legs ${camera.legs}` : ''})`;
    if (value !== REPS) wrong(name, `${value} counted for ${REPS} done${log.events.includes('go') ? '' : ', never started'} (shown: ${[...log.shown].join(', ')})`);
    else if (verbose) console.log('ok', name);
  }
}

const check = (name, run) => {
  if ((only && !only.includes('checks')) || !mine()) return;
  sets++;
  try {
    const message = run();
    if (message) wrong(name, message);
  } catch (error) {
    wrong(name, error.stack);
  }
};

/* ---------- 2. Push-ups, phone on the floor in front ---------- */

/** What the detector does at the bottom: the face touches the lower edge and nobody is recognized */
const faceDown = (body) => body[0][1] < 17;
for (const [label, extra, blind] of [
  ['legs and hips at visibility 0', { hidden: 'absent' }, null],
  ['hips invented by the detector', { hidden: 'guessed' }, null],
  ['nobody detected at the bottom', { hidden: 'absent' }, faceDown],
]) {
  for (const id of ['standard_pushup', 'knee_pushup', 'diamond_pushup', 'decline_pushup']) {
    check(`10 ${id} from the front, ${label}`, () => {
      const s = scene(id, { reps: 10 });
      const { value, log } = play(id, [s.arrive, s.ready(4.5), ...s.reps, s.ready(3)], { camera: floorView(s, extra), usual: s.start, goal: 10, blind });
      if (!log.events.includes('go')) return `never started (shown: ${[...log.shown].join(', ')})`;
      if (value !== 10) return `${value} counted for 10`;
      if (![...log.shown].some((text) => text.startsWith('Haut du corps visible'))) return 'framing message missing';
      if (log.shown.has('Recule un peu')) return 'asked to step back';
      if (log.finishedAt === null) return 'did not save itself at the goal';
    });
  }
}

const { landmarks: KEPT, recordings } = JSON.parse(readFileSync(new URL('./fixtures/real-detections.json', import.meta.url), 'utf8'));
for (const [name, { aspect, frames }] of Object.entries(recordings)) {
  check(`real detections, ${name}`, () => {
    const unpack = (row) => {
      if (!row) return null;
      const empty = () => Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0 }));
      const [image, world] = [empty(), empty()];
      KEPT.forEach((i, n) => {
        const [x, y, visibility, wx, wy, wz] = row.slice(n * 6, n * 6 + 6).map((q) => q / 1000);
        image[i] = { x, y, z: 0, visibility };
        world[i] = { x: wx, y: wy, z: wz, visibility };
      });
      return { image, world, aspect };
    };
    const loop = frames.map(unpack);
    for (const soft of [false, true]) {
      const session = new CoachSession(CAMERA_PROFILES[name.split(',')[0]], { goal: null, autoValidate: false, soft });
      let now = 1000;
      const see = (frame) => {
        session.update(frame, now);
        now += 1000 / 15;
      };
      for (let i = 0; i < 70; i++) see(loop[i % 8]);
      for (let rep = 0; rep < 10; rep++) loop.forEach(see);
      if (session.value() !== 10) return `${session.value()} counted for 10${soft ? ' in tolerant mode' : ''}`;
    }
  });
}

/* ---------- 3. Pace, tolerance and traps ---------- */

const SIDE_VIEW = { yaw: 10 };
const KEYS = getMovement(byId.get('standard_pushup')).keys;
/** Push-up at a depth: 0 = arms straight, 1 = chest near the floor */
const pushupAt = (depth) => pointsOf(mixPose(KEYS[0], KEYS[1], depth));
/** Reps between two depths */
const between = (from, to, seconds, count) => Array.from({ length: count }, () => [seconds, (t) => pushupAt(from + (to - from) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)))]);

for (const [id, camera] of [['standard_pushup', SIDE_VIEW], ['standard_pushup', 'floor'], ['bodyweight_squat', { yaw: 60 }], ['db_bicep_curl', { yaw: 70 }], ['pullup_pronated', { yaw: 90 }]]) {
  for (const [label, seconds, fps] of [['1 s', 1, 24], ['0.8 s', 0.8, 30], ['6 s', 6, 15]]) {
    check(`12 ${id} at ${label} per rep${camera === 'floor' ? ', from the front' : ''}`, () => {
      const movement = getMovement(byId.get(id));
      const s = scene(id, { reps: 12, pace: Math.max(1.5, totalSeconds(movement)) / seconds });
      const { value } = play(id, [s.arrive, s.ready(), ...s.reps, s.ready(1)], { camera: camera === 'floor' ? floorView(s, { hidden: 'absent' }) : camera, target: s.target, usual: s.start, fps });
      if (value !== 12) return `${value} counted for 12`;
    });
  }
}
check('arms never quite straight again: every rep counts', () => {
  const s = scene('standard_pushup');
  const { value } = play('standard_pushup', [s.ready(), [1, (t) => pushupAt(t)], ...between(1, 0.2, 2, 8), [1, (t) => pushupAt(1 - t)], s.ready(1)], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  if (value !== 9) return `${value} counted for 9`;
});
check('half push-ups', () => {
  const s = scene('standard_pushup');
  const { value, log } = play('standard_pushup', [s.arrive, s.ready(), ...between(0, 0.31, 2, 6)], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  if (value !== 0) return `${value} counted`;
  if (!log.said.includes('Descends plus bas')) return 'no advice given';
});
check('the tolerant mode accepts a little less, not half a rep', () => {
  const s = scene('standard_pushup');
  const run = (depth, soft) => play('standard_pushup', [s.ready(), ...between(0, depth, 2, 6), s.ready(1)], { camera: SIDE_VIEW, target: s.target, usual: s.start, soft }).value;
  const [normal, soft, tiny] = [run(0.4, false), run(0.4, true), run(0.25, true)];
  if (normal !== 0 || soft < 4 || tiny !== 0) return `normal ${normal}, tolerant ${soft}, tiny reps ${tiny}`;
});
check('correct push-ups get no advice', () => {
  const s = scene('standard_pushup', { reps: 8 });
  const { log } = play('standard_pushup', [s.arrive, s.ready(), ...s.reps], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  const advice = log.said.filter((text) => /bras|plus bas|bassin/.test(text));
  if (advice.length > 0) return advice.join(', ');
});
check('sagging hips: advice, and every rep counts', () => {
  const s = scene('standard_pushup', { reps: 6 });
  const sag = (list) => list.map((p, i) => ([23, 24].includes(i) ? [p[0], p[1] - 22, p[2]] : p));
  const { value, log } = play('standard_pushup', [[4.3, () => sag(s.start)], ...s.reps.map(([t, pose]) => [t, (x) => sag(pose(x))]), [1, () => sag(s.start)]], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  if (value !== 6) return `${value} counted for 6`;
  if (!log.said.includes('Gaine le bassin')) return 'no advice given';
});
check('trembling at the bottom and at the top', () => {
  const s = scene('standard_pushup');
  const wobble = (around, size) => [4, (t) => pushupAt(around + size * Math.sin(t * 60))];
  const { value } = play('standard_pushup', [s.ready(), [2, (t) => pushupAt(t * 0.9)], wobble(0.9, 0.08), [2, (t) => pushupAt(0.9 - 0.82 * t)], wobble(0.08, 0.06), s.ready(1)], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  if (value !== 1) return `${value} counted for 1`;
});
for (const yaw of [10, 90]) {
  check(`bending the arms while standing is not a push-up (yaw ${yaw})`, () => {
    const curls = scene('db_bicep_curl', { reps: 6 });
    const { value } = play('standard_pushup', [curls.ready(), ...curls.reps], { camera: { yaw }, target: curls.target, usual: curls.start });
    if (value !== 0) return `${value} counted`;
  });
}
check('standing up after the set adds nothing and ends it', () => {
  const s = scene('standard_pushup', { reps: 4 });
  const { value, log } = play('standard_pushup', [s.arrive, s.ready(), ...s.reps, s.leave, s.stand()], { camera: SIDE_VIEW, target: s.target, usual: s.start, goal: 20 });
  if (value !== 4) return `${value} counted for 4`;
  if (log.finishedAt === null) return 'the set did not save itself after the rest';
  const waited = (log.finishedAt - log.marks.at(-2)) / 1000;
  if (waited < 2.5 || waited > 5.5) return `saved ${waited.toFixed(1)} s after standing up`;
});
check('without auto-validation nothing closes', () => {
  const s = scene('standard_pushup', { reps: 3 });
  const { log } = play('standard_pushup', [s.ready(), ...s.reps, s.leave, s.stand()], { camera: SIDE_VIEW, target: s.target, goal: 3, autoValidate: false });
  if (log.finishedAt !== null) return 'the set closed itself';
  if (!log.said.some((text) => /Objectif atteint/.test(text))) return 'goal not announced';
});
check('goal reached: one more rep still counts, then it closes', () => {
  const s = scene('standard_pushup', { reps: 5 });
  const { value, log } = play('standard_pushup', [s.ready(), ...s.reps, s.ready(6)], { camera: SIDE_VIEW, target: s.target, usual: s.start, goal: 4 });
  if (value !== 5) return `${value} counted for 5`;
  if (log.finishedAt === null) return 'did not close';
});
check('still for 4 seconds after some reps: the set is saved', () => {
  const s = scene('bodyweight_squat', { reps: 4 });
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps, s.ready(7)], { camera: { yaw: 40 }, target: s.target, usual: s.start, goal: 12 });
  if (value !== 4 || log.finishedAt === null) return `${value} counted for 4, closed: ${log.finishedAt !== null}`;
  const waited = (log.finishedAt - log.marks.at(-2)) / 1000;
  if (waited < 3 || waited > 5.5) return `saved after ${waited.toFixed(1)} s`;
});
check('sitting down after squats ends the set', () => {
  const s = scene('bodyweight_squat', { reps: 5 });
  const low = pointsOf(getMovement(byId.get('bodyweight_squat')).keys[2]);
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps, [1, (t) => mixPoints(s.start, low, t)], [9, () => low]], { camera: { yaw: 40 }, target: s.target, usual: s.start, goal: 12 });
  if (value !== 5 || log.finishedAt === null) return `${value} counted for 5, closed: ${log.finishedAt !== null}`;
});
check('a little lower than the start after the goal: the set still closes', () => {
  const s = scene('standard_pushup', { reps: 5 });
  const { value, log } = play('standard_pushup', [s.ready(), ...s.reps, [0.5, (t) => pushupAt(t * 0.14)], [6, () => pushupAt(0.14)]], { camera: SIDE_VIEW, target: s.target, usual: s.start, goal: 5 });
  if (value !== 5 || log.finishedAt === null) return `${value} counted for 5, closed: ${log.finishedAt !== null}`;
});
check('leaving the picture ends the set, nobody visible counts nothing', () => {
  const s = scene('bodyweight_squat', { reps: 3 });
  const { value, log } = play('bodyweight_squat', [s.ready(), ...s.reps, [9, null]], { camera: { yaw: 40 }, target: s.target, usual: s.start });
  if (value !== 3 || log.finishedAt === null) return `${value} counted for 3, closed: ${log.finishedAt !== null}`;
  const empty = play('bodyweight_squat', [[10, null]], { camera: { yaw: 40 }, target: s.target, usual: s.start });
  if (empty.value !== 0 || empty.log.events.includes('go')) return 'started without anybody';
});
check('hands-free start: 3, 2, 1, go', () => {
  const s = scene('standard_pushup', { reps: 0 });
  const { log } = play('standard_pushup', [s.ready(6)], { camera: SIDE_VIEW, target: s.target });
  const order = log.said.filter((text) => /^[123]$|parti/.test(text)).join(' ');
  if (order !== '3 2 1 C’est parti !') return order || 'silent';
});
check('starting during the countdown loses at most the first rep', () => {
  const s = scene('standard_pushup', { reps: 8, pace: 3 });
  const { value } = play('standard_pushup', [s.ready(2), ...s.reps, s.ready(1)], { camera: SIDE_VIEW, target: s.target, usual: s.start });
  if (value < 6 || value > 8) return `${value} counted for 8`;
});
check('squats with the knees out of the picture are not blocked', () => {
  const s = scene('bodyweight_squat', { reps: 6 });
  const { value, log } = play('bodyweight_squat', [s.ready(10), ...s.reps, s.ready(1)], { camera: { yaw: 90, hidden: 'absent' }, target: s.target, usual: s.start });
  if (value !== 6) return `${value} counted for 6 (shown: ${[...log.shown].join(', ')})`;
});
check('one side, then the other', () => {
  const [a, b] = [scene('bulgarian_split_squat', { reps: 5 }), scene('bulgarian_split_squat', { reps: 5, mirrored: true })];
  const { value, session, log } = play('bulgarian_split_squat', [a.ready(), ...a.reps, a.ready(2), b.ready(7), ...b.reps, b.ready(8)], { camera: { yaw: 40 }, target: a.target, usual: a.start, goal: 5 });
  if (!log.said.includes('Change de côté')) return 'side change not announced';
  if (value !== 5 || session.view.side !== 2 || log.finishedAt === null) return `value ${value}, side ${session.view.side}, closed ${log.finishedAt !== null}`;
});

/* ---------- 4. Holds ---------- */

const heldPose = (id) => pointsOf(getMovement(byId.get(id)).keys[2]);
const near = (value, expected, margin) => Math.abs(value - expected) <= margin;
const hipsMoved = (points, cm) => points.map((p, i) => (i === 23 || i === 24 ? [p[0], p[1] + cm, p[2]] : i === 25 || i === 26 ? [p[0], p[1] + cm / 2, p[2]] : p));
const plankTarget = [heldPose('forearm_plank')[23][0], 60, 0];

check('plank: only correct time counts, with the right advice', () => {
  const good = heldPose('forearm_plank');
  const run = play('forearm_plank', [[11.5, () => good], [3, () => hipsMoved(good, -27)], [6, () => good], [3, () => hipsMoved(good, 34)], [5, () => good]], { camera: SIDE_VIEW, target: plankTarget, usual: good, goal: 60 });
  const [, afterSag, , afterPike] = run.log.countAt;
  if (!near(afterSag, 10, 1)) return `${afterSag} s after the hips dropped, 10 expected`;
  if (!near(afterPike, 15, 2)) return `${afterPike} s after the hips rose, 15 expected`;
  if (!near(run.value, 20, 2)) return `${run.value} s in the end, 20 expected`;
  if (!run.log.said.includes('Relève le bassin')) return 'no advice when the hips drop';
  if (!run.log.said.includes('Baisse le bassin')) return 'no advice when the hips rise';
});
check('standing in front of the phone is not a plank, nor is lying flat', () => {
  const lying = pointsOf(getMovement(byId.get('superman_hold')).keys[0]);
  const standing = play('forearm_plank', [[12, () => STANDING]], { camera: SIDE_VIEW, target: [0, 80, 0], usual: STANDING });
  if (standing.value !== 0) return `${standing.value} s counted while standing`;
  const flat = play('forearm_plank', [[5, () => lying]], { camera: SIDE_VIEW, target: [0, 50, 0], usual: lying });
  if (flat.value !== 0) return `${flat.value} s counted while lying`;
});
check('hold: milestones and last 10 seconds are said, it closes when released', () => {
  const pose = heldPose('forearm_plank');
  const { value, log } = play('forearm_plank', [[48, () => pose], [1, (t) => mixPoints(pose, STANDING, t)], [5, () => STANDING]], { camera: SIDE_VIEW, target: plankTarget, usual: pose, goal: 45 });
  for (const text of ['15 secondes', '30 secondes', 'Tiens bon, plus que 10 secondes !', 'Objectif atteint !']) if (!log.said.includes(text)) return `"${text}" not said`;
  if (!near(value, 47, 1)) return `${value} s counted`;
  if (log.finishedAt === null) return 'did not close';
});

/* ---------- 5. A whole workout led by the camera ---------- */

check('guided workout: every set, every rest, then Apple Health', () => {
  const plan = [
    ['jumping_jacks', 'warmup', 1, 12, 15], ['standard_pushup', 'main', 2, 6, 90], ['bulgarian_split_squat', 'main', 1, 5, 60],
    ['bodyweight_squat', 'main', 2, 8, 75], ['forearm_plank', 'main', 2, 14, 45], ['child_pose_breathing', 'cooldown', 1, 12, 0],
  ];
  let items = plan.map(([exerciseId, phase, count, targetValue, restSeconds], i) => ({ id: 'x' + i, exerciseId, phase, sets: count, targetValue, restSeconds, logs: [] }));
  const spoken = [];
  let index = nextOpenExercise(items, 0);
  let guard = 0;
  while (index !== null && guard++ < 20) {
    const { exerciseId: id, targetValue: goal } = items[index];
    const profile = CAMERA_PROFILES[id];
    const session = new CoachSession(profile, { goal, autoValidate: true, stopAtGoal: true });
    const gauss = randomizer(guard);
    let segments;
    let camera;
    let usual;
    if (isHold(profile)) {
      usual = pointsOf(getMovement(byId.get(id)).keys[2]);
      camera = { yaw: 20, target: [usual[23][0], 60, 0] };
      segments = [[1.5, (t) => mixPoints(STANDING, usual, t)], [25, () => usual]];
    } else {
      const s = scene(id, { reps: goal });
      const other = profile.eachSide ? scene(id, { reps: goal, mirrored: true }) : null;
      usual = s.start;
      camera = id === 'standard_pushup' ? floorView(s, { hidden: 'absent' }) : { yaw: 50, target: s.target };
      segments = [s.arrive, s.ready(), ...s.reps, s.ready(other ? 2 : 5), ...(other ? [other.ready(7), ...other.reps, other.ready(5)] : [])];
    }
    const look = createPhone(camera, gauss);
    let now = 1000;
    let finished = false;
    for (const [seconds, points] of segments) {
      for (let i = 0; i < seconds * 20 && !finished; i++) {
        finished = session.update(look(points(i / (seconds * 20)), usual), now).some(({ type }) => type === 'finish');
        now += 50;
      }
    }
    if (!finished) return `${id}: the set did not save itself (${session.value()} of ${goal}, ${session.view.stage}, "${session.view.message}")`;
    if (session.value() !== goal) return `${id}: ${session.value()} saved for ${goal}`;
    items = logSets(items, index, session.value());
    const next = nextOpenExercise(items, index);
    spoken.push(setDoneText(items, index, next));
    if (next !== null) spoken.push(restEndText(items, next));
    index = next;
  }
  const done = items.map((item) => item.logs.length).join(' ');
  if (done !== '1 2 1 2 2 1') return `sets done: ${done}`;
  for (const text of [
    'Série validée, 6 répétitions ! Repos 1 minute 30.',
    'Série validée, 6 répétitions ! Repos 1 minute 30. Ensuite : Squat bulgare (chaise).',
    'Prêt pour la série suivante : Gainage planche avant-bras',
    'Série validée, 12 secondes ! Séance terminée, bravo !',
  ]) if (!spoken.includes(text)) return `"${text}" not said, but: ${spoken.join(' / ')}`;

  items = adjustLastSet(items, 1, -2);
  if (items[1].logs.map(({ value }) => value).join() !== '6,4') return 'the last set cannot be corrected';
  const url = buildShortcutUrl('LogSportSante', buildAppleHealthPayload({
    date: '2027-01-02T10:00:00.000Z', durationMinutes: 31, estimatedCalories: 240, totalReps: 33, sessionTitle: 'Full Body & Cardio', exercises: items, personalRecordsHit: [],
  }));
  const [address, query] = url.split('?');
  const sent = new URLSearchParams(query);
  if (address !== 'shortcuts://run-shortcut' || sent.get('name') !== 'LogSportSante' || sent.get('input') !== 'text') return url;
  const payload = JSON.parse(sent.get('text'));
  if (payload.durationMinutes !== 31 || payload.totalReps !== 33 || !payload.notes.includes('Full Body & Cardio')) return JSON.stringify(payload);
});

/* ---------- 6. Nothing leaves the phone ---------- */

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
  console.log(`${Object.keys(CAMERA_PROFILES).length} exercises out of ${EXERCISES.length} with the camera coach, ${sets} sets played: all checks pass`);
}
