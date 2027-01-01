import type { ExerciseDefinition, MuscleZone } from '../types';
import { solvePose } from './skeleton';
import type { Four, MoveSpec, Movement, Phase, PhaseKind } from './types';

/** French muscle names of the catalog, as zones of the figure */
const ZONES: Record<string, MuscleZone> = {
  Pectoraux: 'chest',
  'Pectoraux inférieurs': 'chest',
  'Haut des pectoraux': 'chest',
  Triceps: 'triceps',
  Biceps: 'biceps',
  'Avant-bras': 'forearms',
  Poignets: 'wrists',
  Épaules: 'shoulders',
  'Épaules avant': 'shoulders',
  'Épaules latérales': 'shoulders',
  'Épaules arrière': 'shoulders',
  'Coiffe des rotateurs': 'shoulders',
  'Haut du dos': 'upper_back',
  Trapèzes: 'upper_back',
  Posture: 'upper_back',
  'Mobilité thoracique': 'upper_back',
  'Grand dorsal': 'lats',
  Lombaires: 'lower_back',
  Colonne: 'lower_back',
  Abdos: 'core',
  Gainage: 'core',
  'Stabilité dos': 'core',
  Obliques: 'obliques',
  Fessiers: 'glutes',
  Hanches: 'hips',
  Quadriceps: 'quads',
  Adducteurs: 'adductors',
  'Ischio-jambiers': 'hamstrings',
  Mollets: 'calves',
  Chevilles: 'ankles',
};

export function zonesOf(muscles: string[]): MuscleZone[] {
  const zones = muscles.map((name) => ZONES[name]).filter(Boolean);
  return zones.filter((zone, i) => zones.indexOf(zone) === i);
}

const REP: Four<number> = [0.8, 2, 1, 2];
const HOLD: Four<number> = [0.9, 1.4, 3.2, 3.4];

/** "3s descente – 1s pause – 1s montée" gives the last three phases; the first is a short set-up. */
export function secondsFor(spec: MoveSpec, tempo: string): Four<number> {
  if (spec.seconds) return spec.seconds;
  if (spec.kinds.includes('enter')) return HOLD;
  const written = [...tempo.matchAll(/(\d+(?:[.,]\d+)?)\s*s/g)].map((match) => Number(match[1].replace(',', '.')));
  return written.length === 3 ? [REP[0], written[0], written[1], written[2]] : REP;
}

function buildPhases(spec: MoveSpec, seconds: Four<number>): Four<Phase> {
  return spec.kinds.map((kind: PhaseKind, i) => {
    const previous = spec.keys[(i + 3) % 4];
    const key = spec.keys[i];
    return { kind, seconds: seconds[i], path: key === previous ? [] : [...(spec.via?.[i as 0 | 1 | 2 | 3] ?? []), key] };
  }) as unknown as Four<Phase>;
}

/** Wider than tall means the stage can be lower and the view from above is the useful third angle */
function isLying(spec: MoveSpec): boolean {
  const points = spec.keys.flatMap((pose) => Object.values(solvePose(pose).joints));
  const xs = points.map((p) => p[0]);
  const top = Math.max(...points.map((p) => p[1]));
  return Math.max(...xs) - Math.min(...xs) > top * 1.15;
}

export function buildMovement(exercise: ExerciseDefinition, spec: MoveSpec): Movement {
  const lying = isLying(spec);
  const primary = zonesOf(exercise.primaryMuscles);
  return {
    ...spec,
    id: exercise.id,
    phases: buildPhases(spec, secondsFor(spec, exercise.tempo)),
    primary,
    secondary: zonesOf(exercise.secondaryMuscles).filter((zone) => !primary.includes(zone)),
    lying,
    thirdView: spec.thirdView ?? (lying ? 'top' : 'quarter'),
  };
}
