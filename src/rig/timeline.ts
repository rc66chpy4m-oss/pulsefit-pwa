import type { Movement, Phase, PhaseKind, Pose } from './types';
import { mixPose } from './skeleton';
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

/** Key pose at the end of each phase; the cycle always closes on the start pose. */
export function phaseEnds(movement: Movement): Pose[] {
  let current = movement.start;
  return movement.phases.map((phase, i) => {
    if (i === movement.phases.length - 1) current = movement.start;
    else if (phase.to) current = phase.to;
    return current;
  });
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
  const soft = t * t * (3 - 2 * t);
  if (kind === 'lower') return mix(t, soft, 0.75);
  const early = Math.pow(t, 0.82);
  return early * early * (3 - 2 * early);
}

const EFFORT_AT_END: Record<PhaseKind, number> = { hold: 0.9, lower: 0.72, lift: 0.22 };

export function createSampler(movement: Movement): (progress: number) => Sample {
  const ends = phaseEnds(movement);
  const total = totalSeconds(movement);
  const starts = phaseStarts(movement);
  const { phases } = movement;

  const firstMove = phases.findIndex((phase) => phase.kind !== 'hold');
  const effortAfter = phases.map((phase, i) => {
    if (i < firstMove || i === phases.length - 1) return 0.2;
    // The top of a pull or a curl is the hardest point, the bottom of a press too
    if (phase.kind === 'lift') return 0.95;
    return EFFORT_AT_END[phase.kind];
  });
  // Lungs: full after a lowering phase, empty after a lift
  const breathAfter: number[] = [];
  let level = phases[firstMove]?.kind === 'lower' ? 0 : 1;
  phases.forEach((phase: Phase) => {
    if (phase.kind === 'lower') level = 1;
    if (phase.kind === 'lift') level = 0;
    breathAfter.push(level);
  });

  return (progress) => {
    const cycle = ((progress % 1) + 1) % 1;
    let index = phases.length - 1;
    while (index > 0 && cycle < starts[index]) index--;
    const phase = phases[index];
    const t = clamp(((cycle - starts[index]) * total) / phase.seconds, 0, 1);
    const previous = (index + phases.length - 1) % phases.length;
    const moving = phase.kind !== 'hold';
    const drive = phase.kind === 'lift' ? 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.25)) : 0;
    return {
      phaseIndex: index,
      t,
      pose: moving ? mixPose(ends[previous], ends[index], pace(phase.kind, t)) : ends[index],
      effort: clamp(mix(effortAfter[previous], effortAfter[index], t) + drive, 0, 1),
      breath: mix(breathAfter[previous], breathAfter[index], t),
    };
  };
}
