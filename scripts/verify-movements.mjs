/**
 * Biomechanics checks on every tutorial animation, sampled over the whole rep:
 *  - bones keep their length, hands and feet stay on their fixed points
 *  - elbows and knees stay within human range, nothing goes through the floor
 *  - the load rises while exhaling and comes down while inhaling
 *  - timing matches the exercise's written tempo, and holds are real pauses
 *  - no two exercises share the same animation
 */
import { loadSource } from './load-source.mjs';

const { MOVEMENTS, solvePose, createSampler, phaseStarts, BONES, EXERCISE_MAP } = await loadSource(`
  export { MOVEMENTS } from './src/rig/moves';
  export { solvePose, BONES } from './src/rig/skeleton';
  export { createSampler, phaseStarts } from './src/rig/timeline';
  export { EXERCISE_MAP } from './src/data/exercises';
`);

const problems = [];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const signatures = new Map();

for (const movement of MOVEMENTS) {
  const fail = (message) => problems.push(`${movement.id}: ${message}`);
  const exercise = EXERCISE_MAP[movement.id];
  if (!exercise) fail('not in the catalog');
  const sample = createSampler(movement);
  const starts = [...phaseStarts(movement), 1];
  const worst = { bone: 0, miss: 0, floor: 0, jump: 0 };
  const range = { elbow: [999, 0], knee: [999, 0] };
  let previous = null;

  const STEPS = 480;
  for (let i = 0; i <= STEPS; i++) {
    const { joints: j, arms, legs } = solvePose(sample(i / STEPS).pose);
    for (const side of ['L', 'R']) {
      const bones = [
        [j[`shoulder${side}`], j[`elbow${side}`], BONES.upperArm],
        [j[`elbow${side}`], j[`wrist${side}`], BONES.forearm],
        [j[`hip${side}`], j[`knee${side}`], BONES.thigh],
        [j[`knee${side}`], j[`ankle${side}`], BONES.shin],
      ];
      for (const [a, b, expected] of bones) worst.bone = Math.max(worst.bone, Math.abs(distance(a, b) - expected));
      worst.miss = Math.max(worst.miss, arms[side].miss, legs[side].miss);
      const elbow = 180 - arms[side].bend;
      const knee = 180 - legs[side].bend;
      range.elbow = [Math.min(range.elbow[0], elbow), Math.max(range.elbow[1], elbow)];
      range.knee = [Math.min(range.knee[0], knee), Math.max(range.knee[1], knee)];
    }
    for (const point of Object.values(j)) worst.floor = Math.min(worst.floor, point[1]);
    if (previous) for (const name of Object.keys(j)) worst.jump = Math.max(worst.jump, distance(j[name], previous[name]));
    previous = j;
  }
  if (worst.bone > 0.05) fail(`a bone changes length by ${worst.bone.toFixed(2)} cm`);
  if (worst.miss > 0.6) fail(`a hand or foot leaves its fixed point by ${worst.miss.toFixed(1)} cm`);
  if (worst.floor < -0.5) fail(`goes ${(-worst.floor).toFixed(1)} cm through the floor`);
  if (worst.jump > 9) fail(`jumps ${worst.jump.toFixed(1)} cm between two frames`);
  if (range.elbow[0] < 28) fail(`elbow closes to ${range.elbow[0].toFixed(0)} degrees`);
  if (range.knee[0] < 25) fail(`knee closes to ${range.knee[0].toFixed(0)} degrees`);

  const heightAt = (progress) => solvePose(sample(progress).pose).joints[movement.load][1];
  movement.phases.forEach((phase, i) => {
    const travel = heightAt(starts[i + 1] - 1e-4) - heightAt(starts[i] + 1e-4);
    if (phase.kind === 'lift' && travel < 3) fail(`"${phase.label}" exhales but the load moves ${travel.toFixed(0)} cm`);
    if (phase.kind === 'lower' && travel > -3) fail(`"${phase.label}" inhales but the load moves ${travel.toFixed(0)} cm`);
    if (phase.kind === 'hold' && Math.abs(travel) > 0.1) fail(`"${phase.label}" is a hold but moves`);
    if (phase.kind === 'hold' && phase.seconds < 0.5) fail(`"${phase.label}" is too short to read`);
  });

  // "3s descente – 1s pause – 1s montée" in the catalog must be what plays
  const written = [...(exercise?.tempo ?? '').matchAll(/(\d+)\s*s/g)].map((match) => Number(match[1]));
  const played = movement.phases.slice(1).map((phase) => phase.seconds);
  if (written.length === 3 && written.join() !== played.join()) fail(`plays ${played.join('-')}s, catalog says ${written.join('-')}s`);

  const signature = JSON.stringify([movement.start, movement.phases.map((phase) => phase.to), movement.gear]);
  if (signatures.has(signature)) fail(`identical to ${signatures.get(signature)}`);
  signatures.set(signature, movement.id);

  console.log(
    `${movement.id.padEnd(20)} elbow ${range.elbow.map(Math.round).join('-')}  knee ${range.knee.map(Math.round).join('-')}  ` +
      `bone drift ${worst.bone.toFixed(3)} cm  contact drift ${worst.miss.toFixed(2)} cm`
  );
}

if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`${MOVEMENTS.length} movement(s) verified`);
