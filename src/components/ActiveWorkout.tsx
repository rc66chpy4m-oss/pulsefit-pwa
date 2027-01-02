import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Flame,
  HeartPulse,
  RefreshCw,
  ThumbsUp,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getEffectiveGoogleClientId } from '../config';
import { getCameraProfile } from '../data/cameraCoach';
import { getExerciseById } from '../data/exercises';
import { adjustLastSet, logSets, nextOpenExercise, setDoneText } from '../engine/guidedWorkout';
import { applyProgressiveOverload } from '../engine/progression';
import { EACH_SIDE, restSecondsFor, sessionMinutes } from '../engine/timing';
import { cx } from '../lib/cx';
import { lazyView, whenIdle } from '../lib/lazyView';
import { ActiveWorkoutSnapshot, WorkingExercise, saveActiveWorkout } from '../services/activeWorkoutStore';
import { leftForShortcuts, sendWorkoutToAppleHealth } from '../services/appleHealth';
import { playSetValidatedBeep, playWorkoutCompleteFanfare, triggerHaptic, unlockAudio } from '../services/audio';
import { loadCameraPrefs } from '../services/cameraPrefs';
import { isDriveSupported } from '../services/googleDrive';
import { hasShortcuts } from '../services/native';
import { speak, unlockVoice } from '../services/voice';
import { disableWakeLock, enableWakeLock } from '../services/wakeLock';
import {
  AppData,
  CompletedExerciseLog,
  CompletedWorkout,
  EnergyCheckIn,
  RpeFeedback,
  WorkoutSession,
} from '../types';
import { Button, IconButton } from '../ui/Button';
import { Stepper } from '../ui/Controls';
import { Card, ProgressBar, Stat } from '../ui/Layout';
import { AlertDialog, DialogAction } from '../ui/Sheet';
import { Toast } from '../ui/Toast';
import { CameraRest } from './CameraRest';
import { ExercisePreview } from './ExercisePlayer';
import { HoldTimer, RestTimer } from './WorkoutTimers';

const ExerciseTutorialModal = lazyView(() =>
  import('./ExerciseTutorialModal').then((m) => m.ExerciseTutorialModal)
);

const CameraCoachModal = lazyView(() => import('./CameraCoachModal').then((m) => m.CameraCoachModal));

interface ActiveWorkoutProps {
  data: AppData;
  programId: string;
  session: WorkoutSession;
  resume?: ActiveWorkoutSnapshot;
  /** Started from "mode Caméra IA" */
  startWithCamera?: boolean;
  /** Called as soon as the workout is over. Calling it twice for the same workout saves it once. */
  onSaveWorkout: (completed: CompletedWorkout) => void;
  onHealthSynced: (workoutId: string) => void;
  onFinishWorkout: (shouldSyncDrive: boolean) => Promise<void>;
  /** Leaves the workout; its progress stays saved */
  onPause: () => void;
  /** Leaves the workout and forgets it */
  onAbandon: () => void;
  onToggleSound: () => void;
}

const PHASE_LABELS = {
  warmup: 'Échauffement',
  main: 'Corps de séance',
  cooldown: 'Retour au calme',
} as const;

const ENERGY_OPTIONS: ReadonlyArray<{
  id: EnergyCheckIn;
  icon: LucideIcon;
  tone: string;
  title: string;
  text: (minutes: number) => string;
}> = [
  {
    id: 'fire',
    icon: Flame,
    tone: 'bg-warn/15 text-warn-ink',
    title: 'En feu',
    text: (minutes) => `Bonus optionnel : +1 série sur les exercices principaux (~${minutes} min)`,
  },
  {
    id: 'normal',
    icon: ThumbsUp,
    tone: 'bg-accent/15 text-accent-ink',
    title: 'Normal',
    text: (minutes) => `Programme exact prévu (~${minutes} min)`,
  },
  {
    id: 'tired',
    icon: BatteryCharging,
    tone: 'bg-ok/15 text-ok-ink',
    title: 'Fatigué / Courbaturé',
    text: (minutes) => `Adapté en douceur : -20 % de volume et +20s de repos (~${minutes} min)`,
  },
];

const RPE_OPTIONS: ReadonlyArray<[RpeFeedback, string, string]> = [
  ['too_easy', 'Trop facile', 'bg-ok/15 text-ok-ink'],
  ['perfect', 'Parfait', 'bg-accent/15 text-accent-ink'],
  ['hard', 'Difficile', 'bg-warn/15 text-warn-ink'],
  ['failed', 'Échec', 'bg-danger/15 text-danger-ink'],
];

function adaptExercisesForEnergy(session: WorkoutSession, energy: EnergyCheckIn): WorkingExercise[] {
  return session.exercises.flatMap((pe) => {
    const def = getExerciseById(pe.exerciseId);
    // An id this version does not know (newer backup) must not block the whole session
    if (!def) return [];
    let { sets, targetValue, restSeconds } = pe;

    if (pe.phase === 'main') {
      if (energy === 'fire') {
        if (sets < 5) sets = sets + 1;
      } else if (energy === 'tired') {
        targetValue = Math.max(def.isTimed ? 15 : 3, Math.round(targetValue * 0.8));
        restSeconds = restSeconds + 20;
      }
    }
    return [{ ...pe, sets, targetValue, restSeconds, logs: [] }];
  });
}

export const ActiveWorkout: React.FC<ActiveWorkoutProps> = ({
  data,
  programId,
  session,
  resume,
  startWithCamera = false,
  onSaveWorkout,
  onHealthSynced,
  onFinishWorkout,
  onPause,
  onAbandon,
  onToggleSound,
}) => {
  const [stage, setStage] = useState<'checkin' | 'active' | 'summary'>(
    resume ? (resume.completed ? 'summary' : 'active') : 'checkin'
  );
  const [energy, setEnergy] = useState<EnergyCheckIn>(resume?.energy ?? 'normal');
  const [startedAt] = useState(() => Date.now() - (resume?.elapsedMs ?? 0));
  const [items, setItems] = useState<WorkingExercise[]>(resume?.items ?? []);
  const [currentIndex, setCurrentIndex] = useState(resume?.currentIndex ?? 0);
  const [inputValue, setInputValue] = useState(
    () => resume?.items[resume.currentIndex]?.targetValue ?? 10
  );
  const [restEndTime, setRestEndTime] = useState<number | null>(() =>
    resume?.restEndTime && resume.restEndTime > Date.now() ? resume.restEndTime : null
  );
  const [completedWorkout, setCompletedWorkout] = useState<CompletedWorkout | null>(resume?.completed ?? null);

  const [tutorialExId, setTutorialExId] = useState<string | null>(null);
  const [tutorialUsed, setTutorialUsed] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  /** The camera leads the whole workout: sets, rests, next exercise */
  const [cameraMode, setCameraMode] = useState(startWithCamera);
  /** Exercise of the last saved set, during the rest that follows */
  const [doneIndex, setDoneIndex] = useState(0);
  const [cameraAwake, setCameraAwake] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [undo, setUndo] = useState<{
    items: WorkingExercise[];
    index: number;
    restEndTime: number | null;
    label: string;
  } | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentItem = items[currentIndex];
  const currentDef = currentItem ? getExerciseById(currentItem.exerciseId) : undefined;
  const soundEnabled = data.settings.soundEnabled;
  const isLastExercise = currentIndex >= items.length - 1;

  useEffect(() => {
    if (stage === 'active') enableWakeLock().catch(() => undefined);
    else disableWakeLock().catch(() => undefined);
    return () => {
      disableWakeLock().catch(() => undefined);
    };
  }, [stage]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    whenIdle(() => {
      ExerciseTutorialModal.preload();
      CameraCoachModal.preload();
    });
    return () => {
      document.body.style.overflow = previous;
      window.clearTimeout(undoTimer.current);
    };
  }, []);

  // Save after every step and when the phone locks, so a closed app never loses a workout
  useEffect(() => {
    // Once finished, the workout is already in the history
    if (stage !== 'active' || items.length === 0) return;
    const save = () =>
      saveActiveWorkout({
        version: 1,
        programId,
        session,
        energy,
        elapsedMs: Date.now() - startedAt,
        savedAt: Date.now(),
        items,
        currentIndex,
        restEndTime,
        completed: completedWorkout,
      });
    save();
    const onHide = () => {
      if (document.visibilityState === 'hidden') save();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [stage, programId, session, energy, startedAt, items, currentIndex, restEndTime, completedWorkout]);

  const { plannedSets, doneSets } = useMemo(
    () => ({
      plannedSets: Math.max(1, items.reduce((sum, item) => sum + item.sets, 0)),
      doneSets: items.reduce((sum, item) => sum + item.logs.filter((log) => log.completed).length, 0),
    }),
    [items]
  );
  const progress = Math.min(1, doneSets / plannedSets);

  const goTo = (index: number, list: WorkingExercise[] = items) => {
    setCurrentIndex(index);
    setInputValue(list[index].targetValue);
    scrollRef.current?.scrollTo(0, 0);
  };

  const startWithEnergy = (selected: EnergyCheckIn) => {
    unlockAudio();
    const adapted = adaptExercisesForEnergy(session, selected);
    setEnergy(selected);
    setItems(adapted);
    goTo(0, adapted);
    setStage('active');
  };

  const buildCompletedSummary = (finalItems: WorkingExercise[]): CompletedWorkout => {
    const durationMinutes = Math.max(1, Math.round((Date.now() - startedAt) / 60_000));
    let totalReps = 0;
    let totalSecondsHeld = 0;

    const exerciseLogs: CompletedExerciseLog[] = finalItems.map((it) => {
      const def = getExerciseById(it.exerciseId);
      const isTimed = Boolean(def?.isTimed);
      for (const s of it.logs) {
        if (s.completed) {
          if (isTimed) totalSecondsHeld += s.value;
          else totalReps += s.value;
        }
      }
      return {
        exerciseId: it.exerciseId,
        exerciseName: def?.name ?? it.exerciseId,
        phase: it.phase,
        isTimed,
        targetValue: it.targetValue,
        sets: it.logs,
        rpe: it.rpe,
      };
    });

    const estimatedCalories = Math.max(
      20,
      Math.round(durationMinutes * (data.profile.weightKg * 0.115))
    );

    const draft: CompletedWorkout = {
      id: `wk_${Date.now()}`,
      programId,
      sessionId: session.id,
      sessionTitle: session.title,
      date: new Date().toISOString(),
      durationMinutes,
      energyLevel: energy,
      totalReps,
      totalSecondsHeld,
      estimatedCalories,
      exercises: exerciseLogs,
      personalRecordsHit: [],
      nextAdjustmentsSummary: [],
    };

    // Preview progressive overload result
    const preview = applyProgressiveOverload(data.programs, data.personalRecords, draft);
    draft.personalRecordsHit = preview.personalRecordsHit;
    draft.nextAdjustmentsSummary = preview.nextAdjustmentsSummary;
    return draft;
  };

  const finalizeSession = (finalItems: WorkingExercise[]) => {
    setRestEndTime(null);
    setLeaving(false);
    clearUndo();
    setCompletedWorkout(buildCompletedSummary(finalItems));
    setStage('summary');
    playWorkoutCompleteFanfare(soundEnabled);
  };

  const advance = (list: WorkingExercise[] = items) => {
    if (currentIndex >= list.length - 1) finalizeSession(list);
    else goTo(currentIndex + 1, list);
  };

  const clearUndo = () => {
    window.clearTimeout(undoTimer.current);
    setUndo(null);
  };

  /** Main exercises then ask how it felt: that answer drives the next session's targets. */
  const afterSets = (nextItems: WorkingExercise[]) => {
    const item = nextItems[currentIndex];
    const exerciseComplete = item.logs.length >= item.sets;
    if (exerciseComplete && isLastExercise) {
      if (item.phase === 'main') setRestEndTime(null);
      else finalizeSession(nextItems);
      return;
    }
    setRestEndTime(Date.now() + item.restSeconds * 1000);
    if (exerciseComplete && item.phase !== 'main') goTo(currentIndex + 1, nextItems);
  };

  const handleValidateSingleSet = (value = inputValue) => {
    if (!currentItem) return;
    unlockAudio();
    playSetValidatedBeep(soundEnabled);
    triggerHaptic(35);
    const nextItems = logSets(items, currentIndex, value);
    setItems(nextItems);
    afterSets(nextItems);
  };

  const handleValidateAllExercise = () => {
    if (!currentItem) return;
    unlockAudio();
    playSetValidatedBeep(soundEnabled);
    triggerHaptic(45);

    window.clearTimeout(undoTimer.current);
    setUndo({ items, index: currentIndex, restEndTime, label: `${currentDef?.name ?? 'Exercice'} validé` });
    undoTimer.current = window.setTimeout(() => setUndo(null), 4000);

    const nextItems = logSets(items, currentIndex, inputValue, Math.max(0, currentItem.sets - currentItem.logs.length));
    setItems(nextItems);
    afterSets(nextItems);
  };

  const openCamera = () => {
    // Inside the tap: iOS only allows sound and voice from there
    unlockAudio();
    unlockVoice();
    setCameraOpen(true);
  };

  /** Validated: logged as is, and the rest starts. Otherwise the number waits in the field, to be adjusted. */
  const handleCameraResult = (value: number, validated: boolean) => {
    setCameraOpen(false);
    if (value < 1) return;
    if (validated) handleValidateSingleSet(value);
    else setInputValue(value);
  };

  const say = (text: string) => {
    if (loadCameraPrefs().voice) speak(text, true);
  };

  /* ---------- Workout led by the camera ---------- */

  const startCameraMode = () => {
    unlockAudio();
    unlockVoice();
    clearUndo();
    // An exercise that only waits for its rating is over
    const index = nextOpenExercise(items, currentIndex);
    if (index === null) {
      finalizeSession(items);
      return;
    }
    if (index !== currentIndex) goTo(index);
    setDoneIndex(items[index].logs.length > 0 ? index : Math.max(0, index - 1));
    setCameraAwake(false);
    setCameraMode(true);
  };

  /** Same workout, by hand: nothing that was saved is lost */
  const leaveCameraMode = (value = 0) => {
    setCameraMode(false);
    if (value > 0) setInputValue(value);
  };

  const handleGuidedResult = (value: number, validated: boolean) => {
    if (!validated) {
      leaveCameraMode(value);
      return;
    }
    playSetValidatedBeep(soundEnabled);
    const nextItems = logSets(items, currentIndex, value);
    const next = nextOpenExercise(nextItems, currentIndex);
    say(setDoneText(nextItems, currentIndex, next));
    setItems(nextItems);
    if (next === null) {
      finalizeSession(nextItems);
      return;
    }
    const { restSeconds } = nextItems[currentIndex];
    setDoneIndex(currentIndex);
    setCameraAwake(false);
    setRestEndTime(restSeconds > 0 ? Date.now() + restSeconds * 1000 : null);
    goTo(next, nextItems);
  };

  const handleUndo = () => {
    if (!undo) return;
    setItems(undo.items);
    setRestEndTime(undo.restEndTime && undo.restEndTime > Date.now() ? undo.restEndTime : null);
    goTo(undo.index, undo.items);
    clearUndo();
  };

  const handleSetRpe = (rpe: RpeFeedback) => {
    clearUndo();
    const nextItems = items.map((item, index) => (index === currentIndex ? { ...item, rpe } : item));
    setItems(nextItems);
    advance(nextItems);
  };

  const handleReplaceCurrentExercise = (newExerciseId: string) => {
    const newDef = getExerciseById(newExerciseId);
    if (!newDef) return;
    const targetValue = newDef.isTimed ? 30 : currentItem.targetValue;
    // The rest follows the new exercise and keeps any change made to the old one
    const before = currentDef ? restSecondsFor(currentDef, currentItem.targetValue, data.profile) : 0;
    const ratio = before > 0 ? currentItem.restSeconds / before : 1;
    const rest = restSecondsFor(newDef, targetValue, data.profile) * ratio;
    const restSeconds = Math.max(0, Math.min(300, Math.round(rest / 5) * 5));
    setItems((prev) =>
      prev.map((item, index) =>
        index === currentIndex ? { ...item, exerciseId: newExerciseId, targetValue, restSeconds } : item
      )
    );
    setInputValue(targetValue);
  };

  const openTutorial = (exerciseId: string) => {
    setTutorialUsed(true);
    setTutorialExId(exerciseId);
  };

  const cameraSwitch = (
    <button
      type="button"
      role="switch"
      aria-checked={cameraMode}
      onClick={() => setCameraMode((on) => !on)}
      className={cx(
        'press press-soft flex min-h-[76px] w-full items-center gap-4 rounded-card border-2 p-4 text-left',
        cameraMode ? 'border-accent bg-accent/15' : 'border-line/10 bg-surface'
      )}
    >
      <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-full', cameraMode ? 'bg-accent text-accent-on' : 'bg-accent/15 text-accent-ink')}>
        {cameraMode ? <Check aria-hidden className="h-6 w-6" strokeWidth={3} /> : <Camera aria-hidden className="h-6 w-6" />}
      </span>
      <span>
        <span className="block text-title3 text-ink">Lancer l’entraînement en mode Caméra IA</span>
        <span className="block text-sub text-ink-2">
          {cameraMode ? 'Activé : choisis ton énergie pour commencer.' : 'Mains libres : la caméra compte, valide tes séries et enchaîne les repos.'}
        </span>
      </span>
    </button>
  );

  /* ---------- Stage 1: express check-in ---------- */
  if (stage === 'checkin') {
    return (
      <section aria-label="Check-in express" className="safe-top safe-bottom fixed inset-0 z-40 overflow-y-auto bg-bg px-4">
        <div className="mx-auto flex min-h-full w-full max-w-lg flex-col justify-between gap-8 pb-4">
          <IconButton icon={X} label="Annuler" onClick={onAbandon} />
          <div className="anim-view">
            <p className="text-body font-medium text-accent-ink">{session.title}</p>
            <h1 className="mt-1 text-title1 text-ink">Comment est ton énergie aujourd’hui ?</h1>
            <p className="mt-2 text-body text-ink-2">
              On adapte automatiquement la séance à la volée pour garder la régularité sans te blesser.
            </p>
          </div>
          <div className="stagger space-y-3">
            {cameraSwitch}
            {ENERGY_OPTIONS.map(({ id, icon: Icon, tone, title, text }) => (
              <button
                key={id}
                type="button"
                onClick={() => startWithEnergy(id)}
                className="press press-soft hairline flex min-h-[80px] w-full items-center gap-4 rounded-card bg-surface p-4 text-left shadow-card"
              >
                <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-full', tone)}>
                  <Icon aria-hidden className="h-6 w-6" />
                </span>
                <span>
                  <span className="block text-title3 text-ink">{title}</span>
                  <span className="block text-sub text-ink-2">{text(sessionMinutes(adaptExercisesForEnergy(session, id), data.profile))}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  /* ---------- Stage 3: summary ---------- */
  if (stage === 'summary' && completedWorkout) {
    return (
      <WorkoutSummary data={data} workout={completedWorkout} onSave={onSaveWorkout} onHealthSynced={onHealthSynced} onFinish={onFinishWorkout} />
    );
  }

  /* ---------- Stage 2: workout ---------- */
  if (!currentItem || !currentDef) return null;

  const unit = currentDef.isTimed ? 's' : '';
  const cameraProfile = getCameraProfile(currentDef.id, currentDef.isTimed);
  const resting = restEndTime !== null;
  const record = data.personalRecords[currentItem.exerciseId];
  const exerciseDone = currentItem.logs.length >= currentItem.sets;
  const nextDef = isLastExercise ? undefined : getExerciseById(items[currentIndex + 1].exerciseId);

  const leaveActions: DialogAction[] = [
    { label: 'Continuer la séance', variant: 'primary', onSelect: () => setLeaving(false) },
    { label: 'Mettre en pause', onSelect: onPause },
  ];
  if (doneSets > 0) {
    leaveActions.push({ label: 'Terminer maintenant', onSelect: () => finalizeSession(items) });
  }
  leaveActions.push({ label: 'Abandonner la séance', variant: 'danger', onSelect: onAbandon });

  return (
    <section aria-label="Séance en cours" className="fixed inset-0 z-40 flex flex-col bg-bg">
      <div className="safe-top shrink-0 px-4 pb-3">
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center justify-between gap-3">
            <IconButton icon={X} label="Quitter la séance" onClick={() => setLeaving(true)} />
            <div className="min-w-0 text-center">
              <p className="truncate text-body font-semibold text-ink">{PHASE_LABELS[currentItem.phase]}</p>
              <p className="tnum text-sub text-ink-2">
                Exercice {currentIndex + 1} sur {items.length}
              </p>
            </div>
            <div className="flex gap-2">
              <IconButton icon={Camera} label="Passer en mode Caméra IA" tone="accent" aria-pressed={cameraMode} onClick={startCameraMode} />
              <IconButton
                icon={soundEnabled ? Volume2 : VolumeX}
                label={soundEnabled ? 'Couper le son' : 'Activer le son'}
                onClick={onToggleSound}
              />
            </div>
          </div>
          <ProgressBar label="Progression de la séance" value={progress} />
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-2">
        <div key={`${currentIndex}-${currentItem.exerciseId}`} className="anim-view mx-auto max-w-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-title2 text-ink">{currentDef.name}</h1>
              <p className="tnum mt-0.5 text-sub text-ink-2">
                {currentDef.primaryMuscles.join(' · ')}
                {record ? ` · Record : ${record.bestValue}${unit}` : ''}
              </p>
            </div>
            <Button
              size="sm"
              variant="tinted"
              icon={BookOpen}
              className="shrink-0"
              aria-label={`Tutoriel : ${currentDef.name}`}
              onClick={() => openTutorial(currentDef.id)}
            >
              Tuto
            </Button>
          </div>

          <ExercisePreview exercise={currentDef} className="mt-3.5" />

          <ol className="mt-4 flex gap-1.5" aria-label="Séries">
            {Array.from({ length: currentItem.sets }, (_, i) => {
              const log = currentItem.logs[i];
              const isCurrent = i === currentItem.logs.length;
              return (
                <li
                  key={i}
                  className={cx(
                    'tnum flex min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center rounded-chip border text-sub font-semibold transition-colors duration-std',
                    log
                      ? 'border-transparent bg-ok/15 text-ok-ink'
                      : isCurrent
                        ? 'border-accent bg-accent/10 text-ink'
                        : 'border-line/10 text-ink-3'
                  )}
                >
                  <span className="text-cap font-medium">{log ? <Check aria-label="Faite" className="h-3.5 w-3.5" strokeWidth={3} /> : `S${i + 1}`}</span>
                  {log ? log.value : currentItem.targetValue}
                  {unit}
                </li>
              );
            })}
          </ol>

          {!exerciseDone && (
            <Card className="mt-4">
              <Stepper
                decreaseLabel={currentDef.isTimed ? 'Retirer 5 secondes' : 'Retirer une répétition'}
                increaseLabel={currentDef.isTimed ? 'Ajouter 5 secondes' : 'Ajouter une répétition'}
                onDecrease={() => setInputValue((v) => Math.max(1, v - (currentDef.isTimed ? 5 : 1)))}
                onIncrease={() => setInputValue((v) => v + (currentDef.isTimed ? 5 : 1))}
              >
                <p aria-live="polite" className="tnum text-ink">
                  <span className="text-display">{inputValue}</span>
                  <span className="ml-1 text-body font-medium text-ink-2">{currentDef.isTimed ? 'sec' : 'reps'}</span>
                </p>
                <p className="tnum text-sub text-ink-2">
                  Cible : {currentItem.targetValue}
                  {unit}
                  {EACH_SIDE.has(currentItem.exerciseId) ? ' par côté' : ''} · Repos {currentItem.restSeconds}s
                </p>
              </Stepper>
              <Button variant="tinted" block icon={Camera} className="mt-4" onClick={openCamera}>
                Compter à la caméra IA
              </Button>
              {currentDef.isTimed && (
                <div className="hairline-t mt-4 pt-4">
                  <HoldTimer
                    key={`${currentIndex}-${currentItem.logs.length}`}
                    seconds={inputValue}
                    soundEnabled={soundEnabled}
                  />
                </div>
              )}
            </Card>
          )}

          {currentItem.note && <p className="mt-3 text-sub text-ink-2">{currentItem.note}</p>}

          <Button
            variant="plain"
            size="sm"
            icon={RefreshCw}
            block
            className="mt-3"
            onClick={() => openTutorial(currentDef.id)}
          >
            Remplacer par plus facile / plus dur
          </Button>

          <div className="mt-1 flex items-center gap-2">
            {currentIndex > 0 && (
              <IconButton icon={ChevronLeft} label="Exercice précédent" onClick={() => goTo(currentIndex - 1)} />
            )}
            {nextDef && (
              <button
                type="button"
                onClick={() => goTo(currentIndex + 1)}
                className="press press-soft flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-3 rounded-ctl px-3 text-left hover:bg-raised"
              >
                <span className="min-w-0">
                  <span className="block text-sub text-ink-3">Ensuite</span>
                  <span className="block truncate text-body font-medium text-ink-2">{nextDef.name}</span>
                </span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Always within thumb reach */}
      <div className="bar-glass hairline-t safe-bottom relative shrink-0 px-4 pt-3">
        <Toast message={undo?.label ?? null} action={{ label: 'Annuler', onSelect: handleUndo }} />
        <div className="mx-auto max-w-2xl">
          {resting && !cameraMode && (
            <RestTimer endTime={restEndTime} soundEnabled={soundEnabled} onChange={setRestEndTime} />
          )}
          {exerciseDone && currentItem.phase === 'main' ? (
            <div className="anim-view">
              <p className="mb-2.5 text-center text-body font-semibold text-ink">
                Comment as-tu ressenti cet exercice ?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {RPE_OPTIONS.map(([value, label, tone]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleSetRpe(value)}
                    className={cx('press min-h-[50px] rounded-ctl text-body font-semibold', tone)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <Button variant="plain" size="sm" block className="mt-1" onClick={() => advance()}>
                Continuer sans noter
              </Button>
            </div>
          ) : exerciseDone ? (
            <Button variant="primary" size="lg" block trailingIcon={ChevronRight} onClick={() => advance()}>
              Continuer
            </Button>
          ) : (
            <>
              <Button
                variant="primary"
                size="lg"
                block
                icon={Check}
                className="tnum"
                onClick={() => handleValidateSingleSet()}
              >
                Valider la série {currentItem.logs.length + 1}/{currentItem.sets}
              </Button>
              <Button variant="plain" size="sm" block icon={CheckCheck} className="mt-1" onClick={handleValidateAllExercise}>
                Valider tout l’exercice
              </Button>
            </>
          )}
        </div>
      </div>

      <AlertDialog
        open={leaving}
        title="Quitter la séance ?"
        message="Ta progression est enregistrée au fur et à mesure. En pause, tu la retrouves dans l’onglet Aujourd’hui."
        onDismiss={() => setLeaving(false)}
        actions={leaveActions}
      />

      {cameraOpen && !cameraMode && (
        <Suspense fallback={null}>
          <CameraCoachModal
            task={{ key: 'single', title: currentDef.name, subtitle: `Série ${currentItem.logs.length + 1}/${currentItem.sets}`, profile: cameraProfile, goal: inputValue }}
            soundEnabled={soundEnabled}
            onResult={handleCameraResult}
          />
        </Suspense>
      )}

      {cameraMode && !exerciseDone && (
        <Suspense fallback={<div className="fixed inset-0 z-[9999] bg-black" />}>
          <CameraCoachModal
            guided
            task={{
              key: `${currentIndex}-${currentItem.exerciseId}-${currentItem.logs.length}`,
              title: currentDef.name,
              subtitle: `Série ${currentItem.logs.length + 1}/${currentItem.sets} · Exercice ${currentIndex + 1}/${items.length}`,
              profile: cameraProfile,
              goal: currentItem.targetValue,
            }}
            soundEnabled={soundEnabled}
            standby={resting ? (cameraAwake ? 'warm' : 'off') : null}
            onResult={handleGuidedResult}
          >
            {resting && (
              <CameraRest
                items={items}
                doneIndex={doneIndex}
                nextIndex={currentIndex}
                endTime={restEndTime}
                soundEnabled={soundEnabled}
                rpeOptions={RPE_OPTIONS}
                onAdjust={(delta) => setItems((list) => adjustLastSet(list, doneIndex, delta))}
                onRate={(rpe) => setItems((list) => list.map((item, i) => (i === doneIndex ? { ...item, rpe } : item)))}
                onExtend={() => {
                  setCameraAwake(false);
                  setRestEndTime((end) => (end ?? Date.now()) + 15_000);
                }}
                onWake={() => setCameraAwake(true)}
                onEnd={() => setRestEndTime(null)}
                onManual={() => leaveCameraMode()}
              />
            )}
          </CameraCoachModal>
        </Suspense>
      )}

      {/* The rest timer keeps running behind the tutorial */}
      {tutorialUsed && (
        <Suspense fallback={null}>
          <ExerciseTutorialModal
            exercise={tutorialExId ? getExerciseById(tutorialExId) ?? null : null}
            onClose={() => setTutorialExId(null)}
            onReplaceExercise={handleReplaceCurrentExercise}
          />
        </Suspense>
      )}
    </section>
  );
};

/* ---------- Summary ---------- */

const WorkoutSummary: React.FC<{
  data: AppData;
  workout: CompletedWorkout;
  onSave: (workout: CompletedWorkout) => void;
  onHealthSynced: (workoutId: string) => void;
  onFinish: (shouldSyncDrive: boolean) => Promise<void>;
}> = ({ data, workout, onSave, onHealthSynced, onFinish }) => {
  const [saving, setSaving] = useState(false);
  const [healthFeedback, setHealthFeedback] = useState<string | null>(null);
  const shortcutName = data.settings.appleShortcutName.trim();
  const healthSynced = Boolean(data.workoutHistory.find(({ id }) => id === workout.id)?.healthSynced);

  const sendToHealth = async () => {
    setHealthFeedback('Envoi vers Apple Santé…');
    const left = leftForShortcuts();
    const { copiedToClipboard } = await sendWorkoutToAppleHealth(workout, data.settings.appleShortcutName);
    if (await left) {
      onHealthSynced(workout.id);
      setHealthFeedback('Séance envoyée à Apple Santé.');
    } else {
      setHealthFeedback(`Raccourcis ne s’est pas ouvert. Touche « Renvoyer vers Apple Santé »${copiedToClipboard ? ', ou colle le JSON déjà copié' : ''}.`);
    }
  };
  const latest = useRef({ onSave, sendToHealth });
  latest.current = { onSave, sendToHealth };
  const sent = useRef(false);

  // Saved first, whatever happens next. Then Apple Health, without a tap.
  useEffect(() => {
    latest.current.onSave(workout);
    const automatic = data.settings.autoHealthSync !== false && shortcutName !== '' && hasShortcuts() && !healthSynced;
    if (!automatic || sent.current) return;
    setHealthFeedback('Envoi vers Apple Santé…');
    const timer = window.setTimeout(() => {
      sent.current = true;
      void latest.current.sendToHealth();
    }, 800);
    return () => window.clearTimeout(timer);
    // Once per finished workout
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workout.id]);

  const driveReady = isDriveSupported() && getEffectiveGoogleClientId(data.settings.googleClientId) !== '';

  const finish = (sync: boolean) => {
    if (saving) return;
    setSaving(true);
    void onFinish(sync);
  };

  return (
    <section aria-label="Bilan de la séance" className="fixed inset-0 z-40 flex flex-col bg-bg">
      <div className="safe-top min-h-0 flex-1 overflow-y-auto px-4">
        <div className="stagger mx-auto max-w-lg space-y-5 py-6">
          <div className="text-center">
            <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-ok text-ok-on">
              <Check aria-hidden className="h-8 w-8" strokeWidth={3} />
            </span>
            <h1 className="text-title1 text-ink">Séance terminée !</h1>
            <p className="mt-1 text-body text-ink-2">{workout.sessionTitle}</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <Stat value={workout.durationMinutes} label="minutes" />
            <Stat value={workout.totalReps} label="répétitions" />
            <Stat value={`~${workout.estimatedCalories}`} label="kcal est." />
          </div>

          {workout.personalRecordsHit.length > 0 && (
            <Card title="Nouveaux records personnels" icon={Trophy}>
              <ul className="tnum space-y-1.5 text-body text-ink-2">
                {workout.personalRecordsHit.map((record) => (
                  <li key={record}>{record}</li>
                ))}
              </ul>
            </Card>
          )}

          {workout.nextAdjustmentsSummary.length > 0 && (
            <Card title="Adaptations calculées pour la prochaine séance">
              <ul className="tnum space-y-1.5 text-body text-ink-2">
                {workout.nextAdjustmentsSummary.map((adjustment) => (
                  <li key={adjustment}>{adjustment}</li>
                ))}
              </ul>
            </Card>
          )}

          <div>
            <Button
              block
              icon={healthSynced ? Check : HeartPulse}
              onClick={() => void sendToHealth()}
            >
              {healthSynced || healthFeedback ? 'Renvoyer vers Apple Santé' : 'Envoyer à Apple Santé'}
            </Button>
            {healthFeedback && (
              <p role="status" className="mt-2 text-center text-sub text-ink-2">
                {healthFeedback}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="bar-glass hairline-t safe-bottom shrink-0 px-4 pt-3">
        <div className={cx('mx-auto flex max-w-lg flex-col gap-2', !driveReady && 'flex-col-reverse')}>
          {isDriveSupported() && (
            <Button
              variant={driveReady ? 'primary' : 'neutral'}
              size={driveReady ? 'lg' : 'md'}
              block
              icon={CloudUpload}
              disabled={saving}
              onClick={() => finish(true)}
            >
              {saving ? 'Enregistrement…' : 'Terminer & Synchroniser sur Google Drive'}
            </Button>
          )}
          <Button
            variant={driveReady ? 'neutral' : 'primary'}
            size={driveReady ? 'md' : 'lg'}
            block
            disabled={saving}
            onClick={() => finish(false)}
          >
            Terminer (sauvegarde locale uniquement)
          </Button>
        </div>
      </div>
    </section>
  );
};
