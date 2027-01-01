/**
 * Golden test for the adaptive program generator.
 *
 * Generates programs for a large grid of profiles and hashes everything the user would see.
 * Any change to an existing exercise (id, equipment, joints, silent flag...) or to catalog order
 * that would alter a generated program makes this fail.
 *
 *   node scripts/verify-generator.mjs            compare with the recorded baseline
 *   node scripts/verify-generator.mjs --record   record a new baseline (intentional changes only)
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadSource } from './load-source.mjs';

const BASELINE = fileURLToPath(new URL('./generator-baseline.json', import.meta.url));

const { generateAdaptiveProgram, createDefaultAppData } = await loadSource(`
  export { generateAdaptiveProgram } from './src/engine/programGenerator';
  export { createDefaultAppData } from './src/services/storage';
`);

const base = createDefaultAppData();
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

const groups = {};
let count = 0;
for (const equipment of EQUIPMENT) {
  const hash = createHash('sha256');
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
                sessionDurationMin: 60,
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
              hash.update(JSON.stringify({ name, programGoal, recommendationReasons, sessions }));
              count++;
            }
  groups[equipment.slice(1).join('+') || 'none'] = hash.digest('hex').slice(0, 24);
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
