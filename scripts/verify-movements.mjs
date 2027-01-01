/**
 * Checks the whole catalog and every tutorial animation, sampled over the full rep:
 *  - ids are unique, variants exist, every exercise has a coaching guide and a movement
 *  - bones keep their length, hands and feet stay on their fixed points
 *  - elbows and knees stay within human range, nothing goes through the floor
 *  - knees bend forward over a foot that is flat on the floor
 *  - the load rises while exhaling and comes down while inhaling
 *  - the written breathing cue never contradicts the movement
 *  - no two exercises share the same animation
 *  - the equipment drawn is the equipment asked for
 */
import { loadSource } from './load-source.mjs';

const { EXERCISES, CORE_EXERCISES, EXERCISE_COACHING, SPECS, getMovement, solvePose, createSampler, phaseStarts, zonesOf, MUSCLE_GROUPS, BONES } =
  await loadSource(`
    export { EXERCISES, CORE_EXERCISES } from './src/data/exercises';
    export { EXERCISE_COACHING } from './src/data/exerciseCoaching';
    export { MUSCLE_GROUPS } from './src/data/muscleGroups';
    export { SPECS, getMovement } from './src/rig/moves';
    export { solvePose, BONES } from './src/rig/skeleton';
    export { createSampler, phaseStarts } from './src/rig/timeline';
    export { zonesOf } from './src/rig/movement';
  `);

const verbose = process.argv.includes('--all');
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
const problems = [];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* ---------- Catalog ---------- */

const ids = new Set();
const names = new Set();
const grouped = new Set(MUSCLE_GROUPS.flatMap((group) => group.muscles));
for (const exercise of EXERCISES) {
  const fail = (message) => problems.push(`${exercise.id}: ${message}`);
  if (ids.has(exercise.id)) fail('duplicate id');
  if (names.has(exercise.name)) fail(`duplicate name "${exercise.name}"`);
  ids.add(exercise.id);
  names.add(exercise.name);
  if (exercise.primaryMuscles.length === 0) fail('no primary muscle');
  for (const muscle of exercise.primaryMuscles) {
    if (!grouped.has(muscle)) fail(`"${muscle}" belongs to no filter group`);
    if (zonesOf([muscle]).length === 0) fail(`"${muscle}" has no zone on the figure`);
  }
  const guide = EXERCISE_COACHING[exercise.id];
  if (!guide) fail('no coaching guide');
  else {
    if (guide.detailedSteps.length !== 4) fail(`${guide.detailedSteps.length} steps`);
    if (guide.detailedMistakes.length !== 3) fail(`${guide.detailedMistakes.length} mistakes`);
    const texts = [...guide.setupChecklist, guide.feelTarget, guide.avoidFeeling, guide.romCue, guide.coachTip, guide.jointTip, ...guide.detailedSteps.flatMap((s) => [s.title, s.action, s.breath]), ...guide.detailedMistakes.flatMap((m) => [m.mistake, m.why, m.correction])];
    if (texts.some((text) => !text?.trim())) fail('empty coaching text');
  }
}
for (const exercise of EXERCISES) {
  for (const key of ['easierId', 'harderId', 'jointFriendlyId']) {
    const target = exercise[key];
    if (target && (!ids.has(target) || target === exercise.id)) problems.push(`${exercise.id}: ${key} "${target}" does not exist`);
  }
}
for (const id of Object.keys(SPECS)) if (!ids.has(id)) problems.push(`${id}: animated but not in the catalog`);

/* ---------- Animations ---------- */

const signatures = new Map();
let animated = 0;
const missing = [];
for (const exercise of EXERCISES) {
  const movement = getMovement(exercise);
  if (!movement) {
    missing.push(exercise.id);
    continue;
  }
  animated++;
  if (only && !only.includes(exercise.id)) continue;
  const fail = (message) => problems.push(`${exercise.id}: ${message}`);
  const sample = createSampler(movement);
  const starts = [...phaseStarts(movement), 1];
  const worst = { bone: 0, miss: 0, floor: 0, jump: 0, knee: 0 };
  const range = { elbow: [999, 0], knee: [999, 0] };
  let previous = null;

  const STEPS = 240;
  try {
    for (let i = 0; i <= STEPS; i++) {
      const { pose } = sample(i / STEPS);
      const { joints: j, arms, legs } = solvePose(pose);
      for (const side of ['L', 'R']) {
        const bones = [
          [j[`shoulder${side}`], j[`elbow${side}`], BONES.upperArm],
          [j[`elbow${side}`], j[`wrist${side}`], BONES.forearm],
          [j[`hip${side}`], j[`knee${side}`], BONES.thigh],
          [j[`knee${side}`], j[`ankle${side}`], BONES.shin],
        ];
        for (const [a, b, expected] of bones) worst.bone = Math.max(worst.bone, Math.abs(distance(a, b) - expected));
        for (const [limb, name] of [[arms[side], `hand ${side}`], [legs[side], `foot ${side}`]]) {
          if (limb.miss > worst.miss) Object.assign(worst, { miss: limb.miss, where: `${name} at ${Math.round((i / STEPS) * 100)}%` });
        }
        // Distance of the knee behind the hip-ankle line, for someone standing or squatting
        const [hip, knee_, ankle, toe] = [j[`hip${side}`], j[`knee${side}`], j[`ankle${side}`], j[`toe${side}`]];
        if (ankle[1] < 9 && toe[1] < 5 && hip[1] > 20 && j.neck[1] > hip[1] - 2 && legs[side].bend > 14) {
          const t = (knee_[1] - ankle[1]) / (hip[1] - ankle[1]);
          const heading = [toe[0] - ankle[0], toe[2] - ankle[2]].map((v, _, all) => v / Math.hypot(...all));
          const ahead = (knee_[0] - ankle[0] - t * (hip[0] - ankle[0])) * heading[0] + (knee_[2] - ankle[2] - t * (hip[2] - ankle[2])) * heading[1];
          if (ahead < worst.knee) Object.assign(worst, { knee: ahead, kneeAt: `${side} at ${Math.round((i / STEPS) * 100)}%` });
        }
        const elbow = 180 - arms[side].bend;
        const knee = 180 - legs[side].bend;
        range.elbow = [Math.min(range.elbow[0], elbow), Math.max(range.elbow[1], elbow)];
        range.knee = [Math.min(range.knee[0], knee), Math.max(range.knee[1], knee)];
      }
      for (const [name, point] of Object.entries(j)) {
        if (!Number.isFinite(point[0] + point[1] + point[2])) throw new Error(`${name} is not a number`);
        if (point[1] < worst.floor) Object.assign(worst, { floor: point[1], low: name });
      }
      if (previous) for (const name of Object.keys(j)) worst.jump = Math.max(worst.jump, distance(j[name], previous[name]));
      previous = j;
    }
  } catch (error) {
    fail(error.message);
    continue;
  }
  if (worst.bone > 0.05) fail(`a bone changes length by ${worst.bone.toFixed(2)} cm`);
  if (worst.miss > 0.8) fail(`${worst.where} misses its fixed point by ${worst.miss.toFixed(1)} cm`);
  if (worst.knee < -2) fail(`knee ${worst.kneeAt} bends backward by ${(-worst.knee).toFixed(0)} cm`);
  if (worst.floor < -1) fail(`${worst.low} goes ${(-worst.floor).toFixed(1)} cm through the floor`);
  if (worst.jump > 19) fail(`jumps ${worst.jump.toFixed(1)} cm between two samples`);
  if (range.elbow[0] < 24) fail(`elbow closes to ${range.elbow[0].toFixed(0)} degrees`);
  if (range.knee[0] < 22) fail(`knee closes to ${range.knee[0].toFixed(0)} degrees`);

  if (movement.load !== null) {
    const joint = movement.load ?? 'pelvis';
    const heightAt = (progress) => solvePose(sample(progress).pose).joints[joint][1];
    movement.phases.forEach((phase, i) => {
      const travel = heightAt(starts[i + 1] - 1e-4) - heightAt(starts[i] + 1e-4);
      if (phase.kind === 'lift' && travel < 2) fail(`step ${i + 1} is an effort but ${joint} moves ${travel.toFixed(0)} cm`);
      if (phase.kind === 'lower' && travel > -2) fail(`step ${i + 1} is a descent but ${joint} moves ${travel.toFixed(0)} cm`);
    });
  }

  const guide = EXERCISE_COACHING[exercise.id];
  guide?.detailedSteps.forEach(({ breath }, i) => {
    const { kind } = movement.phases[i];
    const [inhales, exhales] = [/inspir/i.test(breath), /expir/i.test(breath)];
    if (['lift', 'exhale'].includes(kind) && inhales && !exhales) fail(`step ${i + 1} exhales but the text says "${breath}"`);
    if (['lower', 'inhale'].includes(kind) && exhales && !inhales) fail(`step ${i + 1} inhales but the text says "${breath}"`);
  });

  const signature = JSON.stringify([movement.keys, movement.gear]);
  if (signatures.has(signature)) fail(`same animation as ${signatures.get(signature)}`);
  signatures.set(signature, exercise.id);

  // What the animation shows and what the catalog asks for must be the same thing
  const shown = new Set((movement.gear ?? []).map((gear) => gear.kind));
  for (const [item, ...kinds] of [['bands', 'band'], ['dumbbells', 'dumbbells', 'dumbbell'], ['barbell', 'barbell'], ['kettlebell', 'kettlebell']]) {
    const drawn = kinds.some((kind) => shown.has(kind));
    if (drawn !== exercise.equipmentRequired.includes(item)) fail(drawn ? `shows ${item} but is not tagged with it` : `is tagged ${item} but the animation shows none`);
  }
  if (shown.has('cable') && !exercise.equipmentRequired.includes('gym_machines')) fail('shows a cable but is not tagged as a machine');
  if ((shown.has('rings') || shown.has('strap')) && !exercise.equipmentRequired.includes('rings')) fail('shows rings or straps but is not tagged with them');
  if (guide?.setupChecklist.some((line) => /^élastique/i.test(line)) && !exercise.equipmentRequired.includes('bands')) fail('the text needs a band but the exercise is not tagged with it');

  if (verbose) {
    const seconds = movement.phases.map((phase) => phase.seconds).join('-');
    console.log(`${exercise.id.padEnd(28)} ${seconds.padEnd(14)} elbow ${range.elbow.map(Math.round).join('-').padEnd(8)} knee ${range.knee.map(Math.round).join('-')}`);
  }
}

if (missing.length > 0) {
  problems.push(`no movement for ${missing.join(', ')}`);
}
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`${EXERCISES.length} exercises (${CORE_EXERCISES.length} original), ${animated} animated: all checks pass`);
