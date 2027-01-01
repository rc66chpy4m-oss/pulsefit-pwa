import { normalizeText } from '../lib/text';
import { EquipmentItem, ExerciseCategory, ExerciseDefinition } from '../types';
import { CATEGORY_LABELS } from './exercises';

export type MuscleGroupId =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'mobility';

/** Groups the detailed French muscle names of the catalog into the filters people look for. */
export const MUSCLE_GROUPS: ReadonlyArray<{ id: MuscleGroupId; label: string; muscles: string[] }> = [
  { id: 'chest', label: 'Pectoraux', muscles: ['Pectoraux', 'Haut des pectoraux'] },
  { id: 'back', label: 'Dos', muscles: ['Grand dorsal', 'Haut du dos', 'Lombaires', 'Trapèzes'] },
  {
    id: 'shoulders',
    label: 'Épaules',
    muscles: ['Épaules', 'Épaules avant', 'Épaules arrière', 'Épaules latérales', 'Coiffe des rotateurs'],
  },
  { id: 'biceps', label: 'Biceps', muscles: ['Biceps'] },
  { id: 'triceps', label: 'Triceps', muscles: ['Triceps'] },
  { id: 'forearms', label: 'Avant-bras', muscles: ['Avant-bras', 'Poignets'] },
  { id: 'core', label: 'Abdos & gainage', muscles: ['Abdos', 'Obliques', 'Gainage'] },
  { id: 'quads', label: 'Quadriceps', muscles: ['Quadriceps', 'Adducteurs'] },
  { id: 'hamstrings', label: 'Ischio-jambiers', muscles: ['Ischio-jambiers'] },
  { id: 'glutes', label: 'Fessiers', muscles: ['Fessiers'] },
  { id: 'calves', label: 'Mollets', muscles: ['Mollets'] },
  { id: 'mobility', label: 'Hanches & chevilles', muscles: ['Hanches', 'Chevilles'] },
];

export const DIFFICULTY_LABELS: Record<number, string> = {
  1: 'Facile',
  2: 'Accessible',
  3: 'Intermédiaire',
  4: 'Avancé',
  5: 'Expert',
};

export const EQUIPMENT_LABELS: Record<EquipmentItem, string> = {
  bodyweight: 'Poids du corps',
  chair: 'Chaise',
  table: 'Table',
  towel: 'Serviette',
  pullup_bar: 'Barre traction',
  dip_bars: 'Barres dips',
  rings: 'Anneaux',
  dumbbells: 'Haltères',
  bands: 'Élastique',
  kettlebell: 'Kettlebell',
  bench: 'Banc',
  barbell: 'Barre',
  mat: 'Tapis',
  gym_machines: 'Machine / poulie',
};

export type GearFilterId =
  | 'pullup_bar'
  | 'dip_bars'
  | 'rings'
  | 'dumbbells'
  | 'bands'
  | 'kettlebell'
  | 'barbell_bench'
  | 'home'
  | 'machines';

export const GEAR_FILTERS: ReadonlyArray<{ id: GearFilterId; label: string; items: EquipmentItem[] }> = [
  { id: 'pullup_bar', label: 'Barre traction', items: ['pullup_bar'] },
  { id: 'dip_bars', label: 'Dips', items: ['dip_bars'] },
  { id: 'rings', label: 'Anneaux/TRX', items: ['rings'] },
  { id: 'dumbbells', label: 'Haltères', items: ['dumbbells'] },
  { id: 'bands', label: 'Élastiques', items: ['bands'] },
  { id: 'kettlebell', label: 'Kettlebell', items: ['kettlebell'] },
  { id: 'barbell_bench', label: 'Barre/Banc', items: ['barbell', 'bench'] },
  { id: 'home', label: 'Chaise, table, serviette', items: ['chair', 'table', 'towel'] },
  { id: 'machines', label: 'Machines & poulies', items: ['gym_machines'] },
];

export function needsGear(exercise: ExerciseDefinition): boolean {
  return exercise.equipmentRequired.some((item) => item !== 'bodyweight');
}

export interface LibraryFilters {
  gearMode: 'all' | 'without' | 'with';
  gear: GearFilterId | null;
  category: ExerciseCategory | null;
  muscle: MuscleGroupId | null;
  difficulty: number | null;
  silentOnly: boolean;
}

export const NO_FILTERS: LibraryFilters = {
  gearMode: 'all',
  gear: null,
  category: null,
  muscle: null,
  difficulty: null,
  silentOnly: false,
};

interface SearchEntry {
  name: string;
  haystack: string;
}

const searchIndex = new WeakMap<ExerciseDefinition, SearchEntry>();

function searchEntry(exercise: ExerciseDefinition): SearchEntry {
  let entry = searchIndex.get(exercise);
  if (!entry) {
    const groups = MUSCLE_GROUPS.filter((group) =>
      exercise.primaryMuscles.some((muscle) => group.muscles.includes(muscle))
    ).map((group) => group.label);
    entry = {
      name: normalizeText(exercise.name),
      haystack: normalizeText(
        [
          exercise.name,
          CATEGORY_LABELS[exercise.category],
          ...exercise.primaryMuscles,
          ...groups,
          ...exercise.equipmentRequired.filter((item) => item !== 'bodyweight').map((item) => EQUIPMENT_LABELS[item]),
        ].join(' ')
      ),
    };
    searchIndex.set(exercise, entry);
  }
  return entry;
}

/** Filters, then puts exercises whose name matches the search ahead of muscle or gear matches. */
export function filterExercises(
  exercises: ExerciseDefinition[],
  filters: LibraryFilters,
  query: string
): ExerciseDefinition[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  const muscles = MUSCLE_GROUPS.find((group) => group.id === filters.muscle)?.muscles;
  const gear = GEAR_FILTERS.find((group) => group.id === filters.gear)?.items;

  const matches = exercises.filter((exercise) => {
    if (filters.category && exercise.category !== filters.category) return false;
    if (filters.silentOnly && !exercise.silent) return false;
    if (filters.difficulty && exercise.difficulty !== filters.difficulty) return false;
    if (filters.gearMode === 'without' && needsGear(exercise)) return false;
    if (filters.gearMode === 'with' && !needsGear(exercise)) return false;
    if (gear && !exercise.equipmentRequired.some((item) => gear.includes(item))) return false;
    if (muscles && !exercise.primaryMuscles.some((muscle) => muscles.includes(muscle))) return false;
    if (words.length === 0) return true;
    const { haystack } = searchEntry(exercise);
    return words.every((word) => haystack.includes(word));
  });

  if (words.length === 0) return matches;
  const inName = (exercise: ExerciseDefinition) =>
    words.every((word) => searchEntry(exercise).name.includes(word));
  return [...matches.filter(inName), ...matches.filter((exercise) => !inName(exercise))];
}
