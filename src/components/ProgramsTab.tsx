import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { BookOpen, Calendar, Dumbbell, Edit3, Play, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { EXERCISES, getExerciseById } from '../data/exercises';
import { exerciseSeconds, restSecondsFor, sessionMinutes } from '../engine/timing';
import { cx } from '../lib/cx';
import { lazyView, whenIdle } from '../lib/lazyView';
import {
  AppData,
  DAY_LABELS,
  DAY_ORDER,
  ExerciseDefinition,
  PlannedExercise,
  WorkoutSession,
  getTodayDayOfWeek,
} from '../types';
import { Button, IconButton } from '../ui/Button';
import { Chip, NumberField, Segmented } from '../ui/Controls';
import { Badge, Card, EmptyState, PageHeader } from '../ui/Layout';
import { AlertDialog, Sheet } from '../ui/Sheet';
import { ExerciseBrowser } from './ExerciseBrowser';

const ExerciseTutorialModal = lazyView(() =>
  import('./ExerciseTutorialModal').then((m) => m.ExerciseTutorialModal)
);

interface ProgramsTabProps {
  data: AppData;
  onStartSession: (programId: string, session: WorkoutSession) => void;
  onRegenerateProgram: () => void;
  onUpdateSession: (programId: string, session: WorkoutSession) => void;
}

type SubTab = 'planning' | 'library' | 'editor';

const PHASE_LABELS = { warmup: 'Échauffement', main: 'Principal', cooldown: 'Retour calme' } as const;

export const ProgramsTab: React.FC<ProgramsTabProps> = ({
  data,
  onStartSession,
  onRegenerateProgram,
  onUpdateSession,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('planning');
  const [tutorialExId, setTutorialExId] = useState<string | null>(null);
  const [tutorialUsed, setTutorialUsed] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  const activeProgram = data.programs[0];

  useEffect(() => whenIdle(() => ExerciseTutorialModal.preload()), []);

  const openTutorial = useCallback((exercise: ExerciseDefinition) => {
    setTutorialUsed(true);
    setTutorialExId(exercise.id);
  }, []);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Programmes"
        trailing={<span className="tnum mb-1 text-sub font-medium text-ink-2">{EXERCISES.length} exercices</span>}
      />

      <Segmented<SubTab>
        kind="tabs"
        label="Section"
        value={subTab}
        onChange={setSubTab}
        className="md:max-w-md"
        options={[
          { value: 'planning', label: 'Planning', icon: Calendar },
          { value: 'library', label: 'Exercices', icon: BookOpen },
          { value: 'editor', label: 'Éditeur', icon: Edit3 },
        ]}
      />

      <div key={subTab} className="anim-view">
        {subTab === 'planning' &&
          (activeProgram ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)] lg:items-start">
              <Card>
                <p className="text-sub font-medium text-ink-2">Programme actif</p>
                <h2 className="mt-0.5 text-title2 text-ink">{activeProgram.name}</h2>
                <h3 className="mb-2 mt-4 text-body font-semibold text-ink">Pourquoi ce programme ?</h3>
                <ul className="space-y-2">
                  {activeProgram.recommendationReasons.slice(0, 4).map((reason) => (
                    <li key={reason} className="text-sub text-ink-2">
                      {reason}
                    </li>
                  ))}
                </ul>
                <Button icon={RefreshCw} size="sm" className="mt-4" onClick={() => setConfirmRegenerate(true)}>
                  Régénérer
                </Button>
              </Card>

              <WeekPlan data={data} onStartSession={onStartSession} />
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={Dumbbell}
                title="Aucun programme actif"
                action={
                  <Button variant="primary" onClick={onRegenerateProgram}>
                    Générer mon programme
                  </Button>
                }
              />
            </Card>
          ))}

        {subTab === 'library' && <ExerciseBrowser onSelect={openTutorial} wide />}

        {subTab === 'editor' && activeProgram && (
          <SessionEditor data={data} onUpdateSession={onUpdateSession} onOpenTutorial={openTutorial} />
        )}
      </div>

      {tutorialUsed && (
        <Suspense fallback={null}>
          <ExerciseTutorialModal
            exercise={tutorialExId ? getExerciseById(tutorialExId) ?? null : null}
            onClose={() => setTutorialExId(null)}
            onSelectExercise={setTutorialExId}
          />
        </Suspense>
      )}

      <AlertDialog
        open={confirmRegenerate}
        title="Régénérer le programme ?"
        message="Les séances, tes modifications dans l’éditeur et les cibles ajustées au fil des séances seront recalculées à partir de ton profil. Ton historique et tes records sont conservés."
        onDismiss={() => setConfirmRegenerate(false)}
        actions={[
          {
            label: 'Régénérer',
            variant: 'primary',
            onSelect: () => {
              setConfirmRegenerate(false);
              onRegenerateProgram();
            },
          },
          { label: 'Annuler', onSelect: () => setConfirmRegenerate(false) },
        ]}
      />
    </div>
  );
};

/* ---------- Weekly planning ---------- */

const WeekPlan: React.FC<Pick<ProgramsTabProps, 'data' | 'onStartSession'>> = ({ data, onStartSession }) => {
  const program = data.programs[0];
  const today = getTodayDayOfWeek();

  return (
    <Card flush>
      <ol className="divide-hairline">
        {DAY_ORDER.map((day) => {
          const session = program.sessions.find((s) => s.dayOfWeek === day);
          const otherSports = data.profile.otherSports.filter((sport) => sport.days.includes(day));
          return (
            <li key={day} className={cx('flex items-center gap-3 px-4 sm:px-5', session ? 'py-3.5' : 'py-3')}>
              <div className="w-11 shrink-0">
                <p className={cx('text-sub font-semibold', day === today ? 'text-accent-ink' : 'text-ink-2')}>
                  <abbr title={DAY_LABELS[day].full} className="no-underline">
                    {DAY_LABELS[day].short}
                  </abbr>
                </p>
              </div>
              <div className="min-w-0 flex-1">
                {session ? (
                  <>
                    <p className="text-body font-semibold text-ink">{session.title}</p>
                    <p className="tnum text-sub text-ink-2">
                      ~{sessionMinutes(session.exercises, data.profile)} min · {session.rationale}
                    </p>
                  </>
                ) : (
                  <p className="text-body text-ink-3">
                    {otherSports.length > 0 ? 'Sport externe / Récupération' : 'Jour de repos actif'}
                  </p>
                )}
                {otherSports.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {otherSports.map((sport) => (
                      <Badge key={sport.name} tone="warn">
                        {sport.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              {session && (
                <Button
                  variant="tinted"
                  size="sm"
                  icon={Play}
                  fillIcon
                  className="shrink-0"
                  aria-label={`Lancer ${session.title}, ${DAY_LABELS[day].full}`}
                  onClick={() => onStartSession(program.id, session)}
                >
                  Lancer
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
};

/* ---------- Session editor ---------- */

const SessionEditor: React.FC<
  Pick<ProgramsTabProps, 'data' | 'onUpdateSession'> & { onOpenTutorial: (exercise: ExerciseDefinition) => void }
> = ({ data, onUpdateSession, onOpenTutorial }) => {
  const program = data.programs[0];
  const [sessionId, setSessionId] = useState(program.sessions[0]?.id ?? '');
  const [picking, setPicking] = useState(false);
  const session = program.sessions.find((s) => s.id === sessionId) ?? program.sessions[0] ?? null;

  const save = useCallback(
    (exercises: PlannedExercise[]) => {
      if (session) onUpdateSession(program.id, { ...session, exercises });
    },
    [onUpdateSession, program.id, session]
  );

  const updateItem = (itemId: string, patch: Partial<PlannedExercise>) =>
    session && save(session.exercises.map((pe) => (pe.id === itemId ? { ...pe, ...patch } : pe)));

  const addExercise = useCallback(
    (exercise: ExerciseDefinition) => {
      if (!session) return;
      const isMobility = exercise.category === 'mobility';
      const targetValue = exercise.isTimed ? 30 : 10;
      // The setting acts as a personal pace: 75 s means the recommended rest
      const pace = data.settings.defaultRestSeconds / 75;
      const rest = Math.round((restSecondsFor(exercise, targetValue, data.profile) * pace) / 5) * 5;
      save([
        ...session.exercises,
        {
          id: `custom_${Date.now()}`,
          exerciseId: exercise.id,
          phase: isMobility ? 'warmup' : 'main',
          sets: isMobility ? 1 : 3,
          targetValue,
          restSeconds: isMobility ? 15 : Math.max(15, Math.min(300, rest)),
        },
      ]);
      setPicking(false);
    },
    [data.profile, data.settings.defaultRestSeconds, save, session]
  );

  if (!session) return null;

  return (
    <div className="space-y-4">
      <div className="scroll-x -mx-4 gap-2 px-4 py-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Séance à modifier">
        {program.sessions.map((s) => (
          <Chip key={s.id} selected={session.id === s.id} onClick={() => setSessionId(s.id)}>
            {DAY_LABELS[s.dayOfWeek].short} · {s.title.split(' ')[0]}
          </Chip>
        ))}
      </div>

      {session.exercises.length > 0 && (
        <p role="status" className="tnum text-sub text-ink-2">
          Durée estimée : ~{sessionMinutes(session.exercises, data.profile)} min, repos et installation compris
        </p>
      )}

      {session.exercises.length === 0 ? (
        <Card>
          <EmptyState icon={Dumbbell} title="Cette séance est vide">
            Ajoute au moins un exercice pour pouvoir la lancer.
          </EmptyState>
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {session.exercises.map((pe) => {
            const def = getExerciseById(pe.exerciseId);
            const name = def?.name ?? pe.exerciseId;
            return (
              <li key={pe.id} className="hairline rounded-card bg-surface p-4 shadow-card">
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="tnum text-sub font-medium text-ink-2">
                      {PHASE_LABELS[pe.phase]} · ~{Math.max(1, Math.round(exerciseSeconds(pe, data.profile) / 60))} min
                    </p>
                    {def ? (
                      <button
                        type="button"
                        onClick={() => onOpenTutorial(def)}
                        className="hit-44 block max-w-full truncate text-left text-title3 text-ink hover:text-accent-ink"
                      >
                        {name}
                      </button>
                    ) : (
                      <p className="truncate text-title3 text-ink">{name}</p>
                    )}
                  </div>
                  <IconButton
                    icon={Trash2}
                    bare
                    label={`Supprimer ${name}`}
                    className="-mr-2 -mt-1"
                    onClick={() => save(session.exercises.filter((item) => item.id !== pe.id))}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <NumberField
                    label="Séries"
                    min={1}
                    max={10}
                    value={pe.sets}
                    onCommit={(sets) => updateItem(pe.id, { sets })}
                  />
                  <NumberField
                    label={def?.isTimed ? 'Secondes' : 'Reps'}
                    min={1}
                    max={180}
                    value={pe.targetValue}
                    onCommit={(targetValue) => updateItem(pe.id, { targetValue })}
                  />
                  <NumberField
                    label="Repos (s)"
                    min={0}
                    max={300}
                    step={5}
                    value={pe.restSeconds}
                    onCommit={(restSeconds) => updateItem(pe.id, { restSeconds })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Button variant="tinted" icon={Plus} block className="md:w-auto" onClick={() => setPicking(true)}>
        Ajouter un exercice
      </Button>

      <Sheet
        open={picking}
        onClose={() => setPicking(false)}
        label="Ajouter un exercice"
        eyebrow={`${DAY_LABELS[session.dayOfWeek].full} · ${session.title}`}
        title="Ajouter un exercice"
      >
        <ExerciseBrowser mode="add" onSelect={addExercise} />
      </Sheet>
    </div>
  );
};
