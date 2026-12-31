import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BookOpen,
  Check,
  CheckCheck,
  ChevronRight,
  CloudUpload,
  Flame,
  HeartPulse,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  ThumbsUp,
  Timer,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import { applyProgressiveOverload } from '../engine/progression';
import { sendWorkoutToAppleHealth } from '../services/appleHealth';
import {
  playCountdownTick,
  playRestEndBeep,
  playSetValidatedBeep,
  playWorkoutCompleteFanfare,
  triggerHaptic,
  unlockAudio,
} from '../services/audio';
import { disableWakeLock, enableWakeLock } from '../services/wakeLock';
import {
  AppData,
  CompletedExerciseLog,
  CompletedWorkout,
  EnergyCheckIn,
  PlannedExercise,
  RpeFeedback,
  SetLog,
  WorkoutSession,
} from '../types';
import { ExerciseDiagram } from './ExerciseDiagram';
import { ExerciseTutorialModal } from './ExerciseTutorialModal';

interface ActiveWorkoutProps {
  data: AppData;
  programId: string;
  session: WorkoutSession;
  onFinishWorkout: (
    completed: CompletedWorkout,
    shouldSyncDrive: boolean
  ) => Promise<void>;
  onCancel: () => void;
  onToggleSound: () => void;
}

interface WorkingExercise extends PlannedExercise {
  logs: SetLog[];
  rpe?: RpeFeedback;
}

function adaptExercisesForEnergy(
  session: WorkoutSession,
  energy: EnergyCheckIn
): WorkingExercise[] {
  return session.exercises.map((pe) => {
    const def = getExerciseById(pe.exerciseId);
    let sets = pe.sets;
    let targetValue = pe.targetValue;
    let restSeconds = pe.restSeconds;

    if (pe.phase === 'main') {
      if (energy === 'fire') {
        if (sets < 5) sets = sets + 1;
      } else if (energy === 'tired') {
        targetValue = Math.max(def?.isTimed ? 15 : 3, Math.round(targetValue * 0.8));
        restSeconds = restSeconds + 20;
      }
    }

    return {
      ...pe,
      sets,
      targetValue,
      restSeconds,
      logs: [],
    };
  });
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export const ActiveWorkout: React.FC<ActiveWorkoutProps> = ({
  data,
  programId,
  session,
  onFinishWorkout,
  onCancel,
  onToggleSound,
}) => {
  const [stage, setStage] = useState<'checkin' | 'active' | 'summary'>('checkin');
  const [energy, setEnergy] = useState<EnergyCheckIn>('normal');
  const [startedAt] = useState<number>(() => Date.now());
  const [items, setItems] = useState<WorkingExercise[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputValue, setInputValue] = useState(10);

  // Rest timer (timestamp-based for iOS Safari reliability)
  const [restEndTime, setRestEndTime] = useState<number | null>(null);
  const [restRemainingSec, setRestRemainingSec] = useState(0);
  const lastTickSecRef = useRef<number | null>(null);

  // Optional hold timer for timed exercises
  const [holdEndTime, setHoldEndTime] = useState<number | null>(null);
  const [holdRemainingSec, setHoldRemainingSec] = useState(0);

  // Tutorial modal
  const [tutorialExId, setTutorialExId] = useState<string | null>(null);

  // Undo toast for "Valider tout l'exercice"
  const [undoSnapshot, setUndoSnapshot] = useState<{
    prevItems: WorkingExercise[];
    prevIndex: number;
    label: string;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Summary state
  const [completedWorkout, setCompletedWorkout] = useState<CompletedWorkout | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [healthFeedback, setHealthFeedback] = useState<string | null>(null);

  const currentItem = items[currentIndex];
  const currentDef = currentItem ? getExerciseById(currentItem.exerciseId) : undefined;
  const soundEnabled = data.settings.soundEnabled;

  // Enable/disable Wake Lock while active
  useEffect(() => {
    if (stage === 'active') {
      enableWakeLock().catch(() => undefined);
    } else {
      disableWakeLock().catch(() => undefined);
    }
    return () => {
      disableWakeLock().catch(() => undefined);
    };
  }, [stage]);

  // Sync inputValue when switching exercise
  useEffect(() => {
    if (currentItem) {
      setInputValue(currentItem.targetValue);
      setHoldEndTime(null);
      setHoldRemainingSec(currentItem.targetValue);
    }
  }, [currentIndex, currentItem?.exerciseId]);

  // Timestamp-based Rest Timer loop
  useEffect(() => {
    if (!restEndTime) {
      setRestRemainingSec(0);
      lastTickSecRef.current = null;
      return;
    }

    const update = () => {
      const rem = (restEndTime - Date.now()) / 1000;
      if (rem <= 0) {
        setRestEndTime(null);
        setRestRemainingSec(0);
        lastTickSecRef.current = null;
        playRestEndBeep(soundEnabled);
        triggerHaptic([120, 60, 120]);
        return;
      }
      const ceilRem = Math.ceil(rem);
      setRestRemainingSec(ceilRem);
      if (ceilRem <= 3 && ceilRem > 0 && lastTickSecRef.current !== ceilRem) {
        lastTickSecRef.current = ceilRem;
        playCountdownTick(soundEnabled);
      }
    };

    update();
    const id = window.setInterval(update, 200);
    const onVis = () => update();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [restEndTime, soundEnabled]);

  // Timestamp-based Hold Timer for timed exercises
  useEffect(() => {
    if (!holdEndTime) return;
    const update = () => {
      const rem = (holdEndTime - Date.now()) / 1000;
      if (rem <= 0) {
        setHoldEndTime(null);
        setHoldRemainingSec(0);
        playRestEndBeep(soundEnabled);
        triggerHaptic([100, 50, 100]);
        return;
      }
      setHoldRemainingSec(Math.ceil(rem));
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [holdEndTime, soundEnabled]);

  // Progress calculation
  const { totalPlannedSets, totalDoneSets } = useMemo(() => {
    const planned = items.reduce((acc, it) => acc + it.sets, 0);
    const done = items.reduce((acc, it) => acc + it.logs.filter((l) => l.completed).length, 0);
    return { totalPlannedSets: Math.max(1, planned), totalDoneSets: done };
  }, [items]);

  const progressPct = Math.min(100, Math.round((totalDoneSets / totalPlannedSets) * 100));

  const startWithEnergy = (selected: EnergyCheckIn) => {
    unlockAudio();
    setEnergy(selected);
    const adapted = adaptExercisesForEnergy(session, selected);
    setItems(adapted);
    setCurrentIndex(0);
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
    const done = buildCompletedSummary(finalItems);
    setCompletedWorkout(done);
    setStage('summary');
    playWorkoutCompleteFanfare(soundEnabled);
  };

  const handleValidateSingleSet = () => {
    if (!currentItem) return;
    unlockAudio();
    playSetValidatedBeep(soundEnabled);
    triggerHaptic(35);

    const nextItems = items.map((it, idx) => {
      if (idx !== currentIndex) return it;
      const newLog: SetLog = {
        setNumber: it.logs.length + 1,
        value: Math.max(1, inputValue),
        completed: true,
        timestamp: new Date().toISOString(),
      };
      return { ...it, logs: [...it.logs, newLog] };
    });
    setItems(nextItems);

    const updatedCurrent = nextItems[currentIndex];
    const isLastSetOfExercise = updatedCurrent.logs.length >= updatedCurrent.sets;

    if (isLastSetOfExercise) {
      if (currentIndex >= nextItems.length - 1) {
        if (currentItem.phase !== 'main') {
          finalizeSession(nextItems);
        } else {
          // Allow RPE selection on final main exercise
          setRestEndTime(null);
        }
      } else {
        setRestEndTime(Date.now() + updatedCurrent.restSeconds * 1000);
        if (currentItem.phase !== 'main') {
          setCurrentIndex((i) => i + 1);
        }
      }
    } else {
      setRestEndTime(Date.now() + updatedCurrent.restSeconds * 1000);
    }
  };

  const handleValidateAllExercise = () => {
    if (!currentItem) return;
    unlockAudio();
    playSetValidatedBeep(soundEnabled);
    triggerHaptic(45);

    // Save snapshot for 4s undo toast
    setUndoSnapshot({
      prevItems: items.map((it) => ({ ...it, logs: [...it.logs] })),
      prevIndex: currentIndex,
      label: `${currentDef?.name ?? 'Exercice'} validé`,
    });
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => setUndoSnapshot(null), 4000);

    const remainingCount = Math.max(0, currentItem.sets - currentItem.logs.length);
    const addedLogs: SetLog[] = Array.from({ length: remainingCount }, (_, idx) => ({
      setNumber: currentItem.logs.length + idx + 1,
      value: Math.max(1, inputValue),
      completed: true,
      timestamp: new Date().toISOString(),
    }));

    const nextItems = items.map((it, idx) =>
      idx === currentIndex ? { ...it, logs: [...it.logs, ...addedLogs] } : it
    );
    setItems(nextItems);

    if (currentIndex >= nextItems.length - 1) {
      finalizeSession(nextItems);
    } else {
      setRestEndTime(Date.now() + currentItem.restSeconds * 1000);
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setItems(undoSnapshot.prevItems);
    setCurrentIndex(undoSnapshot.prevIndex);
    setUndoSnapshot(null);
  };

  const handleSetRpe = (rpe: RpeFeedback) => {
    const nextItems = items.map((it, idx) => (idx === currentIndex ? { ...it, rpe } : it));
    setItems(nextItems);

    const updatedCurrent = nextItems[currentIndex];
    if (updatedCurrent.logs.length >= updatedCurrent.sets) {
      if (currentIndex >= nextItems.length - 1) {
        finalizeSession(nextItems);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    }
  };

  const handleReplaceCurrentExercise = (newExerciseId: string) => {
    const newDef = getExerciseById(newExerciseId);
    if (!newDef) return;
    setItems((prev) =>
      prev.map((it, idx) =>
        idx === currentIndex
          ? { ...it, exerciseId: newExerciseId, targetValue: newDef.isTimed ? 30 : it.targetValue }
          : it
      )
    );
  };

  const lastPerf = currentItem ? data.personalRecords[currentItem.exerciseId] : undefined;
  const exerciseDone = currentItem ? currentItem.logs.length >= currentItem.sets : false;

  // STAGE 1: CHECK-IN EXPRESS
  if (stage === 'checkin') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-[#0f111a] px-4 safe-top safe-bottom">
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between py-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onCancel}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 text-slate-300"
            >
              <X className="h-5 w-5" />
            </button>
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Check-in express
            </span>
            <div className="w-11" />
          </div>

          <div className="animate-fade-up space-y-6">
            <div className="text-center">
              <p className="text-sm font-medium text-cyan-300">{session.title}</p>
              <h1 className="mt-1 text-2xl font-extrabold text-white">
                Comment est ton énergie aujourd’hui ?
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                On adapte automatiquement la séance à la volée pour garder la régularité sans te
                blesser.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => startWithEnergy('fire')}
                className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-amber-500/40 bg-amber-500/10 p-4 text-left active:scale-[0.98]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                  <Flame className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-base font-bold text-white">En feu</p>
                  <p className="text-xs text-amber-200/80">
                    Bonus optionnel : +1 série sur les exercices principaux
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => startWithEnergy('normal')}
                className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-cyan-500/40 bg-cyan-500/10 p-4 text-left active:scale-[0.98]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-400">
                  <ThumbsUp className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-base font-bold text-white">Normal</p>
                  <p className="text-xs text-cyan-200/80">
                    Programme exact prévu (~{session.estimatedMinutes} min)
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => startWithEnergy('tired')}
                className="flex min-h-[76px] w-full items-center gap-4 rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-left active:scale-[0.98]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
                  <BatteryCharging className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-base font-bold text-white">Fatigué / Courbaturé</p>
                  <p className="text-xs text-emerald-200/80">
                    Adapté en douceur : -20 % de volume et +20s de repos
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div />
        </div>
      </div>
    );
  }

  // STAGE 3: SUMMARY & SYNC
  if (stage === 'summary' && completedWorkout) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#0f111a] px-4 safe-top safe-bottom">
        <div className="mx-auto max-w-lg py-6 animate-fade-up space-y-5">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/20 text-emerald-400">
              <CheckCheck className="h-8 w-8" />
            </div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Séance terminée !
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-white">{completedWorkout.sessionTitle}</h1>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-3 text-center">
              <p className="text-xl font-extrabold text-white">{completedWorkout.durationMinutes}</p>
              <p className="text-[11px] text-slate-400">minutes</p>
            </div>
            <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-3 text-center">
              <p className="text-xl font-extrabold text-cyan-300">{completedWorkout.totalReps}</p>
              <p className="text-[11px] text-slate-400">répétitions</p>
            </div>
            <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-3 text-center">
              <p className="text-xl font-extrabold text-amber-300">
                ~{completedWorkout.estimatedCalories}
              </p>
              <p className="text-[11px] text-slate-400">kcal est.</p>
            </div>
          </div>

          {completedWorkout.personalRecordsHit.length > 0 && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4">
              <h3 className="mb-2 text-sm font-bold text-amber-300">Nouveaux records personnels</h3>
              <ul className="space-y-1 text-sm text-amber-100">
                {completedWorkout.personalRecordsHit.map((pr, idx) => (
                  <li key={idx}>• {pr}</li>
                ))}
              </ul>
            </div>
          )}

          {completedWorkout.nextAdjustmentsSummary.length > 0 && (
            <div className="rounded-2xl border border-cyan-500/30 bg-[#161925] p-4">
              <h3 className="mb-2 text-sm font-bold text-cyan-300">
                Adaptations calculées pour la prochaine séance
              </h3>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
                {completedWorkout.nextAdjustmentsSummary.map((adj, idx) => (
                  <li key={idx}>• {adj}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                await onFinishWorkout(completedWorkout, true);
                setSyncing(false);
              }}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-base font-extrabold text-slate-950 shadow-lg active:scale-[0.98] disabled:opacity-60"
            >
              <CloudUpload className="h-5 w-5" />
              {syncing ? 'Synchronisation…' : 'Terminer & Synchroniser sur Google Drive'}
            </button>

            <button
              type="button"
              onClick={async () => {
                const res = await sendWorkoutToAppleHealth(
                  completedWorkout,
                  data.settings.appleShortcutName
                );
                setHealthFeedback(
                  res.copiedToClipboard
                    ? 'Raccourci lancé + JSON copié dans le presse-papiers en secours.'
                    : 'Ouverture de Raccourcis iOS en cours…'
                );
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 text-sm font-bold text-rose-200 active:scale-[0.98]"
            >
              <HeartPulse className="h-5 w-5" />
              Envoyer à Apple Santé
            </button>
            {healthFeedback && (
              <p className="text-center text-xs text-slate-400">{healthFeedback}</p>
            )}

            <button
              type="button"
              onClick={() => onFinishWorkout(completedWorkout, false)}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-slate-700 bg-[#161925] text-sm font-semibold text-slate-300"
            >
              Terminer (sauvegarde locale uniquement)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // STAGE 2: ACTIVE WORKOUT
  if (!currentItem || !currentDef) return null;

  const phaseLabel =
    currentItem.phase === 'warmup'
      ? 'Échauffement'
      : currentItem.phase === 'cooldown'
      ? 'Retour au calme'
      : 'Corps de séance';

  const isResting = restEndTime !== null && restRemainingSec > 0;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0f111a]">
      {/* Top Progress Bar */}
      <div className="border-b border-slate-800/80 bg-[#0f111a]/95 px-4 pb-3 safe-top">
        <div className="mx-auto max-w-lg">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={onCancel}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 text-slate-300"
              aria-label="Quitter la séance"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                {phaseLabel} · Exo {currentIndex + 1}/{items.length}
              </p>
              <p className="text-xs text-slate-400">{progressPct} % terminé</p>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 text-slate-200"
              aria-label="Activer ou couper le son"
            >
              {soundEnabled ? <Volume2 className="h-5 w-5 text-cyan-400" /> : <VolumeX className="h-5 w-5 text-slate-500" />}
            </button>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col overflow-y-auto px-4 py-4">
        {/* Floating Rest Timer Banner (timestamp-based) */}
        {isResting && (
          <div className="mb-4 rounded-3xl border border-cyan-400/40 bg-gradient-to-r from-cyan-950/90 to-blue-950/90 p-4 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Timer className="h-4 w-4" /> Repos en cours
              </span>
              <span className="font-mono text-3xl font-extrabold text-white">
                {formatClock(restRemainingSec)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setRestEndTime((prev) => (prev ? Math.max(Date.now() + 1000, prev - 15_000) : null))
                }
                className="min-h-[44px] rounded-xl bg-slate-800/90 text-xs font-bold text-slate-200 active:scale-95"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() =>
                  setRestEndTime((prev) => (prev ? prev + 15_000 : Date.now() + 15_000))
                }
                className="min-h-[44px] rounded-xl bg-slate-800/90 text-xs font-bold text-slate-200 active:scale-95"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestEndTime(null)}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-cyan-500 text-xs font-extrabold text-slate-950 active:scale-95"
              >
                <SkipForward className="h-4 w-4" /> Passer
              </button>
            </div>
          </div>
        )}

        {/* Current Exercise Card */}
        <div className="mb-4 rounded-3xl border border-slate-700/80 bg-[#161925] p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="text-2xl font-extrabold leading-tight text-white">{currentDef.name}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {currentDef.primaryMuscles.join(' · ')}
                {lastPerf ? ` · Record: ${lastPerf.bestValue}${currentDef.isTimed ? 's' : ''}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTutorialExId(currentDef.id)}
              className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 active:scale-95"
            >
              <BookOpen className="h-4 w-4" />
              Tuto & Détails
            </button>
          </div>

          {/* Aperçu animé compact (pausable d'un tap, n'affecte jamais le timer) */}
          <ExerciseDiagram
            exerciseId={currentDef.id}
            compact
            className="mb-3.5"
          />

          {/* Sets Tracker Dots */}
          <div className="mb-4 flex flex-wrap gap-2">
            {Array.from({ length: currentItem.sets }, (_, i) => {
              const log = currentItem.logs[i];
              return (
                <div
                  key={i}
                  className={`flex min-w-[54px] flex-col items-center rounded-xl border px-2.5 py-2 text-xs font-bold ${
                    log
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                      : i === currentItem.logs.length
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-700/70 bg-[#0f111a] text-slate-500'
                  }`}
                >
                  <span>S{i + 1}</span>
                  <span className="text-[11px] font-semibold">
                    {log ? `${log.value}${currentDef.isTimed ? 's' : ''}` : `${currentItem.targetValue}${currentDef.isTimed ? 's' : ''}`}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Timed exercise hold timer */}
          {currentDef.isTimed && !exerciseDone && (
            <div className="mb-4 flex items-center justify-between rounded-2xl border border-slate-700/70 bg-[#0f111a] p-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase text-slate-400">Chrono maintien</p>
                <p className="font-mono text-2xl font-extrabold text-cyan-300">
                  {formatClock(holdEndTime ? holdRemainingSec : inputValue)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                    if (holdEndTime) {
                      setHoldEndTime(null);
                    } else {
                      setHoldEndTime(Date.now() + inputValue * 1000);
                    }
                  }}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 text-xs font-extrabold text-slate-950"
                >
                  {holdEndTime ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {holdEndTime ? 'Pause' : 'Démarrer'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHoldEndTime(null);
                    setHoldRemainingSec(inputValue);
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Reps / Seconds Adjustment */}
          {!exerciseDone && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[#0f111a] p-3">
              <button
                type="button"
                onClick={() =>
                  setInputValue((v) => Math.max(1, v - (currentDef.isTimed ? 5 : 1)))
                }
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-white active:scale-95"
              >
                <Minus className="h-5 w-5" />
              </button>
              <div className="text-center">
                <p className="text-3xl font-extrabold text-white">
                  {inputValue}
                  <span className="ml-1 text-base font-semibold text-cyan-400">
                    {currentDef.isTimed ? 'sec' : 'reps'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-400">
                  Cible : {currentItem.targetValue} · Repos {currentItem.restSeconds}s
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInputValue((v) => v + (currentDef.isTimed ? 5 : 1))}
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800 text-white active:scale-95"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          )}

          {/* Quick swap button */}
          <button
            type="button"
            onClick={() => setTutorialExId(currentDef.id)}
            className="mb-3 flex w-full items-center justify-center gap-1.5 py-1 text-xs font-semibold text-slate-400 hover:text-cyan-300"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Remplacer par plus facile / plus dur
          </button>

          {/* RPE feedback when exercise sets are done */}
          {exerciseDone && currentItem.phase === 'main' ? (
            <div className="space-y-2.5">
              <p className="text-center text-sm font-bold text-white">
                Comment as-tu ressenti cet exercice ?
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['too_easy', 'Trop facile', 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'],
                    ['perfect', 'Parfait', 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'],
                    ['hard', 'Difficile', 'border-amber-400/40 bg-amber-500/15 text-amber-200'],
                    ['failed', 'Échec', 'border-rose-400/40 bg-rose-500/15 text-rose-200'],
                  ] as Array<[RpeFeedback, string, string]>
                ).map(([val, label, cls]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleSetRpe(val)}
                    className={`min-h-[50px] rounded-2xl border text-sm font-bold active:scale-95 ${cls}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {/* Validation mode 1 */}
              <button
                type="button"
                onClick={handleValidateSingleSet}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-base font-extrabold text-slate-950 shadow-lg active:scale-[0.98]"
              >
                <Check className="h-5 w-5" />
                Valider la série {currentItem.logs.length + 1}/{currentItem.sets}
              </button>

              {/* Validation mode 2 */}
              <button
                type="button"
                onClick={handleValidateAllExercise}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 text-sm font-bold text-emerald-200 active:scale-[0.98]"
              >
                <CheckCheck className="h-4 w-4" />
                Valider tout l’exercice
              </button>
            </div>
          )}
        </div>

        {/* Up next preview */}
        {currentIndex < items.length - 1 && (
          <button
            type="button"
            onClick={() => setCurrentIndex((i) => Math.min(items.length - 1, i + 1))}
            className="flex min-h-[50px] w-full items-center justify-between rounded-2xl border border-slate-800 bg-[#161925]/70 px-4 text-left"
          >
            <div>
              <p className="text-[10px] font-semibold uppercase text-slate-500">Ensuite</p>
              <p className="text-sm font-semibold text-slate-200">
                {getExerciseById(items[currentIndex + 1].exerciseId)?.name}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-slate-500" />
          </button>
        )}
      </div>

      {/* Undo Toast (4s) */}
      {undoSnapshot && (
        <div
          className="fixed inset-x-4 z-50 mx-auto max-w-md"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}
        >
          <div className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 shadow-2xl">
            <span className="text-sm font-medium text-white">{undoSnapshot.label}</span>
            <button
              type="button"
              onClick={handleUndo}
              className="flex items-center gap-1 rounded-xl bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-300"
            >
              <Undo2 className="h-4 w-4" />
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Tutorial Drawer (does not interrupt timer!) */}
      <ExerciseTutorialModal
        exercise={tutorialExId ? getExerciseById(tutorialExId) ?? null : null}
        onClose={() => setTutorialExId(null)}
        onSelectExercise={(id) => setTutorialExId(id)}
        onReplaceExercise={(newId) => handleReplaceCurrentExercise(newId)}
      />
    </div>
  );
};
