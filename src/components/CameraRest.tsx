import React, { useRef } from 'react';
import { Hand, Minus, Plus, SkipForward } from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import { restEndText } from '../engine/guidedWorkout';
import { EACH_SIDE } from '../engine/timing';
import { cx } from '../lib/cx';
import type { WorkingExercise } from '../services/activeWorkoutStore';
import { playCountdownTick, playRestEndBeep, triggerHaptic } from '../services/audio';
import { loadCameraPrefs } from '../services/cameraPrefs';
import { speak } from '../services/voice';
import type { RpeFeedback } from '../types';
import { Button } from '../ui/Button';
import { ExercisePreview } from './ExercisePlayer';
import { formatClock, useCountdown } from './WorkoutTimers';

/** Seconds before the end of the rest when the camera wakes up and the next set is announced */
export const WAKE_SECONDS = 5;

interface CameraRestProps {
  items: WorkingExercise[];
  /** Exercise of the set that was just saved */
  doneIndex: number;
  nextIndex: number;
  endTime: number;
  soundEnabled: boolean;
  rpeOptions: ReadonlyArray<[RpeFeedback, string, string]>;
  onAdjust: (delta: number) => void;
  onRate: (rpe: RpeFeedback) => void;
  onExtend: () => void;
  /** The camera can start again */
  onWake: () => void;
  onEnd: () => void;
  onManual: () => void;
}

/** Full screen rest of a guided workout, readable from two meters away */
export const CameraRest: React.FC<CameraRestProps> = ({
  items, doneIndex, nextIndex, endTime, soundEnabled, rpeOptions, onAdjust, onRate, onExtend, onWake, onEnd, onManual,
}) => {
  const announced = useRef(false);
  const remaining = useCountdown(
    endTime,
    (second) => {
      if (second > WAKE_SECONDS) {
        announced.current = false;
        return;
      }
      if (!announced.current) {
        announced.current = true;
        onWake();
        if (loadCameraPrefs().voice) speak(restEndText(items, nextIndex), true);
      }
      playCountdownTick(soundEnabled);
    },
    () => {
      playRestEndBeep(soundEnabled);
      triggerHaptic([120, 60, 120]);
      onEnd();
    }
  );

  const done = items[doneIndex];
  const doneDef = getExerciseById(done.exerciseId);
  const last = done.logs[done.logs.length - 1]?.value ?? 0;
  const next = items[nextIndex];
  const nextDef = getExerciseById(next.exerciseId);
  const step = doneDef?.isTimed ? 5 : 1;
  const unit = doneDef?.isTimed ? ' s' : last > 1 ? ' reps' : ' rep';
  const exerciseDone = done.logs.length >= done.sets;

  return (
    <div
      role="group"
      aria-label="Repos entre les séries"
      className="safe-top safe-bottom absolute inset-0 overflow-y-auto bg-[#0a0b0f]"
      style={{ paddingLeft: 'max(env(safe-area-inset-left), 16px)', paddingRight: 'max(env(safe-area-inset-right), 16px)' }}
    >
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-4 landscape:max-w-5xl landscape:flex-row landscape:items-center landscape:gap-8">
        <div className="text-center landscape:flex-1">
          <p className="text-title2 text-white/70">Repos</p>
          <p
            role="timer"
            className={cx('tnum text-[clamp(110px,36vmin,300px)] font-bold leading-none tracking-tight', remaining <= WAKE_SECONDS && 'text-[#34d399]')}
          >
            {formatClock(remaining)}
          </p>
          <p className="mt-2 text-title3 text-white/70">{nextIndex === doneIndex ? 'Série suivante' : 'Exercice suivant'}</p>
          <p className="text-[clamp(26px,7vmin,48px)] font-bold leading-tight">{nextDef?.name ?? next.exerciseId}</p>
          <p className="tnum mt-1 text-title2 text-white/80">
            Série {next.logs.length + 1}/{next.sets} · {next.targetValue}
            {nextDef?.isTimed ? ' s' : ' reps'}
            {EACH_SIDE.has(next.exerciseId) ? ' par côté' : ''}
          </p>
        </div>

        <div className="flex flex-col gap-3 landscape:w-[44%]">
          <div className="flex gap-2">
            <Button size="lg" className="tnum" aria-label="Ajouter 15 secondes" onClick={onExtend}>
              +15s
            </Button>
            <Button variant="primary" size="lg" icon={SkipForward} className="flex-1" onClick={onEnd}>
              Passer le repos
            </Button>
          </div>
          <Button icon={Hand} block onClick={onManual}>
            Quitter caméra / Mode manuel
          </Button>

          <div className="flex items-center gap-3 rounded-3xl bg-white/10 p-3">
            <Button icon={Minus} aria-label={doneDef?.isTimed ? 'Retirer 5 secondes à la dernière série' : 'Retirer une répétition à la dernière série'} onClick={() => onAdjust(-step)} />
            <div className="min-w-0 flex-1 text-center">
              <p className="text-sub text-white/70">Ajuster les reps</p>
              <p aria-live="polite" className="tnum truncate text-title3">
                {doneDef?.name} : {last}
                {unit}
              </p>
            </div>
            <Button icon={Plus} aria-label={doneDef?.isTimed ? 'Ajouter 5 secondes à la dernière série' : 'Ajouter une répétition à la dernière série'} onClick={() => onAdjust(step)} />
          </div>

          {exerciseDone && done.phase === 'main' && (
            <div className="rounded-3xl bg-white/10 p-3">
              <p className="mb-2 text-center text-body font-semibold">Comment as-tu ressenti « {doneDef?.name} » ?</p>
              <div className="grid grid-cols-2 gap-2">
                {rpeOptions.map(([value, label, tone]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={done.rpe === value}
                    onClick={() => onRate(value)}
                    className={cx('press min-h-[48px] rounded-ctl text-body font-semibold', tone, done.rpe === value && 'ring-2 ring-white')}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nextDef && nextIndex !== doneIndex && <ExercisePreview exercise={nextDef} className="mx-auto w-full max-w-sm landscape:hidden" />}
        </div>
      </div>
    </div>
  );
};
