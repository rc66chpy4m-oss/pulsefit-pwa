import { mirrorPose, mixPose } from './skeleton';
import type { Movement, Phase, PhaseKind, Pose } from './types';
import { BREATH_OF } from './types';
import { clamp, mix } from './vec';

export interface Sample {
  phaseIndex: number;
  /** 0..1 inside the phase */
  t: number;
  pose: Pose;
  /** 0..1, drives the muscle highlight */
  effort: number;
  /** 0..1, how full the lungs are */
  breath: number;
}

export const totalSeconds = (movement: Movement): number =>
  movement.phases.reduce((sum, phase) => sum + phase.seconds, 0);

/** Start of each phase as a 0..1 position in the cycle */
export function phaseStarts(movement: Movement): number[] {
  const total = totalSeconds(movement);
  let elapsed = 0;
  return movement.phases.map((phase) => {
    const start = elapsed / total;
    elapsed += phase.seconds;
    return start;
  });
}

/** Lowering is steady and controlled; lifting drives early, then slows into lockout. */
function pace(kind: PhaseKind, t: number): number {
  const soft = (v: number) => v * v * (3 - 2 * v);
  if (kind === 'lower') return mix(t, soft(t), 0.75);
  if (kind === 'lift') return soft(Math.pow(t, 0.82));
  // A hold is kept for most of its last phase, then released
  if (kind === 'release') return soft(clamp((t - 0.62) / 0.38, 0, 1));
  return soft(t);
}

/** Position along the poses a phase crosses, each leg taking the same share of time */
function along(from: Pose, path: Pose[], t: number): Pose {
  if (path.length === 0) return from;
  const position = t * path.length;
  const leg = Math.min(path.length - 1, Math.floor(position));
  return mixPose(leg === 0 ? from : path[leg - 1], path[leg], position - leg);
}

export function createSampler(movement: Movement): (progress: number, mirrored?: boolean) => Sample {
  const { phases, keys } = movement;
  const total = totalSeconds(movement);
  const starts = phaseStarts(movement);
  const isHold = phases.some((phase) => phase.kind === 'enter');

  const firstMove = phases.findIndex((phase) => phase.path.length > 0);
  const effortAfter = phases.map((phase, i) => {
    if (i < firstMove || i === phases.length - 1) return 0.2;
    if (phase.kind === 'lower') return 0.72;
    return phase.kind === 'hold' ? 0.9 : 0.95;
  });
  // Lungs: full after an inhale, empty after an exhale
  const breathAfter: number[] = [];
  const firstBreath = phases.find((phase) => BREATH_OF[phase.kind] !== 'steady');
  let level = firstBreath && BREATH_OF[firstBreath.kind] === 'inhale' ? 0 : 1;
  phases.forEach((phase: Phase) => {
    const cue = BREATH_OF[phase.kind];
    if (cue === 'inhale') level = 1;
    if (cue === 'exhale') level = 0;
    breathAfter.push(level);
  });
  const calmBreaths = Math.max(1, Math.round(total / 3.4));

  return (progress, mirrored = false) => {
    const cycle = ((progress % 1) + 1) % 1;
    let index = phases.length - 1;
    while (index > 0 && cycle < starts[index]) index--;
    const phase = phases[index];
    const t = clamp(((cycle - starts[index]) * total) / phase.seconds, 0, 1);
    const previous = (index + phases.length - 1) % phases.length;
    const eased = pace(phase.kind, t);
    const drive = phase.kind === 'lift' ? 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.25)) : 0;
    const pose = along(keys[previous], phase.path, eased);
    return {
      phaseIndex: index,
      t,
      pose: mirrored ? mirrorPose(pose) : pose,
      effort: clamp(mix(effortAfter[previous], effortAfter[index], phase.kind === 'release' ? eased : t) + drive, 0, 1),
      // Static holds breathe calmly all along; reps breathe with the movement
      breath: isHold
        ? 0.5 - 0.5 * Math.cos(cycle * calmBreaths * Math.PI * 2)
        : mix(breathAfter[previous], breathAfter[index], t),
    };
  };
}
