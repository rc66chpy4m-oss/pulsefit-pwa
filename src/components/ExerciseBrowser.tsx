import React, { memo, useDeferredValue, useMemo, useState } from 'react';
import { ChevronRight, Plus, Search, SlidersHorizontal, VolumeX, X } from 'lucide-react';
import { CATEGORY_LABELS, EXERCISES } from '../data/exercises';
import {
  DIFFICULTY_LABELS,
  EQUIPMENT_LABELS,
  GEAR_FILTERS,
  LibraryFilters,
  MUSCLE_GROUPS,
  NO_FILTERS,
  filterExercises,
} from '../data/muscleGroups';
import { ExerciseCategory, ExerciseDefinition } from '../types';
import { Button } from '../ui/Button';
import { Chip, Segmented, SwitchRow } from '../ui/Controls';
import { Badge, EmptyState } from '../ui/Layout';
import { Sheet } from '../ui/Sheet';

const CATEGORIES: ExerciseCategory[] = ['push', 'pull', 'legs', 'core', 'mobility'];

/** By type, then from the easiest to the hardest */
const LIBRARY = [...EXERCISES].sort(
  (a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || a.difficulty - b.difficulty
);

interface RowProps {
  exercise: ExerciseDefinition;
  mode: 'open' | 'add';
  onSelect: (exercise: ExerciseDefinition) => void;
}

const ExerciseRow = memo<RowProps>(({ exercise, mode, onSelect }) => {
  const gear = exercise.equipmentRequired.filter((item) => item !== 'bodyweight');
  const Trailing = mode === 'add' ? Plus : ChevronRight;
  return (
    <li className="row-lazy">
      <button
        type="button"
        onClick={() => onSelect(exercise)}
        className="press press-soft hairline flex min-h-[76px] w-full items-center gap-3 rounded-card bg-surface px-4 py-3 text-left shadow-card"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-ink">{exercise.name}</span>
          <span className="block truncate text-sub text-ink-2">{exercise.primaryMuscles.join(', ')}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1">
            <Badge>Niv. {exercise.difficulty}</Badge>
            {gear.map((item) => (
              <Badge key={item}>{EQUIPMENT_LABELS[item]}</Badge>
            ))}
            {exercise.silent && (
              <span className="ml-0.5 text-ink-3" title="Silencieux">
                <VolumeX aria-label="Silencieux" className="h-3.5 w-3.5" />
              </span>
            )}
          </span>
        </span>
        <Trailing aria-hidden className={mode === 'add' ? 'h-5 w-5 shrink-0 text-accent-ink' : 'h-5 w-5 shrink-0 text-ink-3'} />
      </button>
    </li>
  );
});
ExerciseRow.displayName = 'ExerciseRow';

interface ExerciseBrowserProps {
  mode?: 'open' | 'add';
  /** Must be stable: rows are memoized */
  onSelect: (exercise: ExerciseDefinition) => void;
  /** Two columns on wide screens */
  wide?: boolean;
}

export const ExerciseBrowser: React.FC<ExerciseBrowserProps> = ({ mode = 'open', onSelect, wide }) => {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<LibraryFilters>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const deferredQuery = useDeferredValue(query);

  const results = useMemo(
    () => filterExercises(LIBRARY, filters, deferredQuery),
    [filters, deferredQuery]
  );

  const patch = (next: Partial<LibraryFilters>) => setFilters((prev) => ({ ...prev, ...next }));
  const sheetFilterCount = [filters.gear, filters.muscle, filters.difficulty, filters.silentOnly].filter(Boolean).length;
  const resetAll = () => {
    setFilters(NO_FILTERS);
    setQuery('');
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-3"
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            aria-label="Rechercher un exercice"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher (pompes, dos, squats…)"
            className="field pl-10 pr-11"
          />
          {query && (
            <button
              type="button"
              aria-label="Effacer la recherche"
              onClick={() => setQuery('')}
              className="press absolute right-0 top-0 flex h-12 w-11 items-center justify-center text-ink-3"
            >
              <X aria-hidden className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
        <Button
          variant={sheetFilterCount > 0 ? 'tinted' : 'neutral'}
          icon={SlidersHorizontal}
          onClick={() => setShowFilters(true)}
          aria-haspopup="dialog"
          className="tnum shrink-0"
        >
          <span className="max-[359px]:sr-only">Filtres</span>
          {sheetFilterCount > 0 && ` · ${sheetFilterCount}`}
        </Button>
      </div>

      <Segmented
        label="Matériel"
        value={filters.gearMode}
        onChange={(gearMode) => patch({ gearMode, gear: gearMode === 'without' ? null : filters.gear })}
        options={[
          { value: 'all', label: 'Tous' },
          { value: 'without', label: 'Sans matériel' },
          { value: 'with', label: 'Avec matériel' },
        ]}
      />

      <div className="scroll-x -mx-4 gap-2 px-4 py-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Type d’exercice">
        {CATEGORIES.map((category) => (
          <Chip
            key={category}
            selected={filters.category === category}
            onClick={() => patch({ category: filters.category === category ? null : category })}
          >
            {CATEGORY_LABELS[category]}
          </Chip>
        ))}
      </div>

      <p role="status" className="tnum text-sub text-ink-2">
        {results.length} exercice(s) trouvé(s)
      </p>

      {results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Aucun exercice trouvé"
          action={<Button onClick={resetAll}>Effacer la recherche et les filtres</Button>}
        >
          Essaie un autre mot ou retire un filtre.
        </EmptyState>
      ) : (
        <ul className={wide ? 'grid gap-2.5 md:grid-cols-2' : 'grid gap-2.5'}>
          {results.map((exercise) => (
            <ExerciseRow key={exercise.id} exercise={exercise} mode={mode} onSelect={onSelect} />
          ))}
        </ul>
      )}

      <Sheet
        open={showFilters}
        onClose={() => setShowFilters(false)}
        label="Filtrer les exercices"
        title="Filtres"
        footer={
          <div className="flex gap-2">
            <Button onClick={() => patch({ gear: null, muscle: null, difficulty: null, silentOnly: false })}>
              Réinitialiser
            </Button>
            <Button variant="primary" className="tnum flex-1" onClick={() => setShowFilters(false)}>
              Voir {results.length} exercice(s)
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          <fieldset>
            <legend className="mb-2.5 text-title3 text-ink">Groupe musculaire</legend>
            <div className="flex flex-wrap gap-2">
              {MUSCLE_GROUPS.map((group) => (
                <Chip
                  key={group.id}
                  selected={filters.muscle === group.id}
                  onClick={() => patch({ muscle: filters.muscle === group.id ? null : group.id })}
                >
                  {group.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-title3 text-ink">Matériel précis</legend>
            <div className="flex flex-wrap gap-2">
              {GEAR_FILTERS.map((gear) => (
                <Chip
                  key={gear.id}
                  selected={filters.gear === gear.id}
                  onClick={() =>
                    patch(
                      filters.gear === gear.id
                        ? { gear: null }
                        : { gear: gear.id, gearMode: filters.gearMode === 'without' ? 'all' : filters.gearMode }
                    )
                  }
                >
                  {gear.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2.5 text-title3 text-ink">Niveau</legend>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5].map((level) => (
                <Chip
                  key={level}
                  selected={filters.difficulty === level}
                  onClick={() => patch({ difficulty: filters.difficulty === level ? null : level })}
                >
                  {level} · {DIFFICULTY_LABELS[level]}
                </Chip>
              ))}
            </div>
          </fieldset>
          <SwitchRow
            icon={VolumeX}
            label="Silencieux"
            hint="Sans saut ni impact"
            checked={filters.silentOnly}
            onChange={() => patch({ silentOnly: !filters.silentOnly })}
          />
        </div>
      </Sheet>
    </div>
  );
};
