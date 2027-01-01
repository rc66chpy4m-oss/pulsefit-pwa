/**
 * Golden test for the adaptive program generator.
 *
 * Generates programs for a large grid of profiles and hashes everything the user would see.
 * Any change to an existing exercise (id, equipment, joints, silent flag...) or to catalog order
 * that would alter a generated program makes this fail. Each equipment group is independent, so
 * they are shared between a few threads.
 *
 * Whatever the baseline says, no program may need equipment the person does not have, last much
 * longer than the time they chose, or show a duration that does not match its content.
 *
 *   node scripts/verify-generator.mjs            compare with the recorded baseline
 *   node scripts/verify-generator.mjs --record   record a new baseline (intentional changes only)
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadSource } from './load-source.mjs';

const BASELINE = fileURLToPath(new URL('./generator-baseline.json', import.meta.url));

const DURATIONS = [15, 25, 30, 40, 60];
const EQUIPMENT = [
  [], ['chair'], ['table'], ['towel'], ['pullup_bar'], ['dip_bars'], ['rings'], ['dumbbells'],
  ['dumbbells', 'bench'], ['dumbbells', 'chair'], ['bands'], ['kettlebell'], ['barbell', 'bench'],
  ['pullup_bar', 'bands'],
  ['chair', 'table', 'towel', 'pullup_bar', 'dip_bars', 'rings', 'dumbbells', 'kettlebell', 'bench', 'barbell', 'bands', 'mat'],
].map((items) => ['bodyweight', ...items]);
const GOALS = ['muscle', 'strength', 'endurance', 'fat_loss', 'explosive', 'fitness'];
const JOINTS = [[], ['wrists'], ['shoulders'], ['knees'], ['lower_back'], ['wrists', 'shoulders', 'knees']];
const SKILLS = ['none', 'archer_pushup', 'l_sit', 'pistol_squat', '10_pullups'];
// [pushups, squats, plank, push-up variant, pull-ups, experience, time of day]
const LEVELS = [
  [4, 12, 20, 'knee', 0, 'never', 'morning'],
  [14, 28, 45, 'standard', 2, 'beginner', 'evening'],
  [22, 34, 65, 'standard', 4, 'intermediate', 'midday'],
  [35, 50, 90, 'diamond_decline', 10, 'advanced', 'evening'],
];

async function hashGroups(part, parts) {
  const { generateAdaptiveProgram, createDefaultAppData, getExerciseById, EXERCISES, EACH_SIDE, ISOLATION, DESCRIBED_TEMPO, sessionMinutes } = await loadSource(`
    export { generateAdaptiveProgram } from './src/engine/programGenerator';
    export { createDefaultAppData } from './src/services/storage';
    export { getExerciseById, EXERCISES } from './src/data/exercises';
    export { EACH_SIDE, ISOLATION, DESCRIBED_TEMPO, sessionMinutes } from './src/engine/timing';
  `);
  const base = createDefaultAppData();
  const groups = {};
  const problems = new Set();
  let count = 0;
  for (const id of [...EACH_SIDE, ...ISOLATION, ...Object.keys(DESCRIBED_TEMPO)]) {
    if (!getExerciseById(id)) problems.add(`timing.ts mentions ${id}, which does not exist`);
  }
  for (const { id, isTimed, tempo } of EXERCISES) {
    const written = tempo.match(/\d+(?:[.,]\d+)?\s*s/g)?.length === 3;
    if (!isTimed && !written && !DESCRIBED_TEMPO[id]) problems.add(`${id} has no known duration per rep`);
  }
  for (const equipment of EQUIPMENT.filter((_, i) => i % parts === part)) {
    const hash = createHash('sha256');
    let index = 0;
    for (const goal of GOALS)
      for (const silentMode of [true, false])
        for (const sensitiveJoints of JOINTS)
          for (const skillGoal of SKILLS)
            for (const spaceAvailable of ['small_room', 'large_outdoor'])
              for (const [push, squat, plank, variant, pull, experienceLevel, preferredTimeOfDay] of LEVELS) {
                const profile = {
                  ...base.profile, equipment, goal, silentMode, sensitiveJoints, skillGoal, spaceAvailable,
                  experienceLevel, preferredTimeOfDay,
                  homeNoEquipmentOnly: equipment.length === 1,
                  focusAreas: ['legs', 'core', 'upper_body'],
                  sessionDurationMin: DURATIONS[index++ % DURATIONS.length],
                  preferredDays: ['mon', 'tue', 'wed', 'thu'],
                  sittingHoursPerDay: push < 10 ? 'over_7h' : '4_7h',
                  mobilityAssessment: {
                    hamstrings: 'poor',
                    squatDepth: push < 10 ? 'poor' : 'good',
                    overheadShoulders: 'medium',
                  },
                };
                const benchmark = {
                  ...base.benchmarksHistory[0],
                  pushupsMax: push, squatsMax: squat, plankMaxSec: plank, pushupsVariant: variant, pullupsMax: pull,
                };
                const { name, goal: programGoal, recommendationReasons, sessions } = generateAdaptiveProgram(profile, benchmark);
                for (const { exercises, estimatedMinutes } of sessions) {
                  for (const { exerciseId } of exercises) {
                    const missing = getExerciseById(exerciseId).equipmentRequired.filter((item) => !equipment.includes(item));
                    if (missing.length > 0) problems.add(`${exerciseId} planned without ${missing} (equipment: ${equipment})`);
                  }
                  if (estimatedMinutes !== sessionMinutes(exercises, profile)) problems.add('a displayed duration does not match its session');
                  if (estimatedMinutes > profile.sessionDurationMin + 5) problems.add(`${estimatedMinutes} min planned for ${profile.sessionDurationMin} (${goal}, ${experienceLevel}, equipment: ${equipment})`);
                }
                hash.update(JSON.stringify({ name, programGoal, recommendationReasons, sessions }));
                count++;
              }
    groups[equipment.slice(1).join('+') || 'none'] = hash.digest('hex').slice(0, 24);
  }
  return { groups, count, problems: [...problems] };
}

if (!isMainThread) {
  parentPort.postMessage(await hashGroups(workerData.part, workerData.parts));
  process.exit(0);
}

// Leaves one core free
const parts = Math.max(1, Math.min(6, availableParallelism() - 1));
const results = await Promise.all(
  Array.from({ length: parts }, (_, part) => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { part, parts } });
    worker.once('message', resolve);
    worker.once('error', reject);
  }))
);
const count = results.reduce((sum, result) => sum + result.count, 0);
const found = Object.assign({}, ...results.map((result) => result.groups));
// Same order as the grid, whatever the number of threads
const groups = Object.fromEntries(EQUIPMENT.map((items) => items.slice(1).join('+') || 'none').map((key) => [key, found[key]]));

const problems = [...new Set(results.flatMap((result) => result.problems))];
if (problems.length > 0) {
  console.error(`${problems.length} problem(s):\n${problems.slice(0, 20).map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}

if (process.argv.includes('--record')) {
  writeFileSync(BASELINE, JSON.stringify({ profiles: count, groups }, null, 2) + '\n');
  console.log(`Recorded baseline: ${count} profiles`);
} else if (!existsSync(BASELINE)) {
  console.error('No baseline. Run with --record first.');
  process.exit(1);
} else {
  const expected = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const changed = Object.keys(expected.groups).filter((key) => expected.groups[key] !== groups[key]);
  if (changed.length > 0 || expected.profiles !== count) {
    console.error(`Generator output changed for equipment: ${changed.join(', ') || '(grid size differs)'}`);
    process.exit(1);
  }
  console.log(`Generator unchanged across ${count} profiles`);
}
