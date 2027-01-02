import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { getCameraProfile } from '../data/cameraCoach';
import { getExerciseById } from '../data/exercises';
import { MaxTest, bestSoFar, challengeExerciseId, maxTests } from '../engine/maxTest';
import { unlockAudio } from '../services/audio';
import { unlockVoice } from '../services/voice';
import { AppData } from '../types';
import { AlertDialog, DialogAction, Sheet } from '../ui/Sheet';
import { CameraCoachModal } from './CameraCoachModal';

interface CameraLabProps {
  data: AppData;
  /** "challenge" opens the camera directly */
  start: 'menu' | 'challenge';
  onSaveTest: (test: MaxTest, value: number) => void;
  onAddToChallenge: (count: number) => void;
  onClose: () => void;
}

type Job = { kind: 'test'; test: MaxTest } | { kind: 'challenge' };

/** Camera outside a workout: max tests and the daily challenge */
export const CameraLab: React.FC<CameraLabProps> = ({ data, start, onSaveTest, onAddToChallenge, onClose }) => {
  const [job, setJob] = useState<Job | null>(start === 'challenge' ? { kind: 'challenge' } : null);
  const [result, setResult] = useState<number | null>(null);

  const { challengeExercise, targetRepsChallenge, todayCount } = data.dailyGoals;
  const challengeId = challengeExerciseId(data);
  const left = targetRepsChallenge - todayCount;

  const launch = (next: Job) => {
    unlockAudio();
    unlockVoice();
    setResult(null);
    setJob(next);
  };

  if (job && result === null) {
    const exercise = getExerciseById((job.kind === 'test' ? job.test.exerciseId : challengeId) ?? '');
    if (!exercise) return null;
    return (
      <CameraCoachModal
        task={{
          key: job.kind === 'test' ? job.test.id : 'challenge',
          title: exercise.name,
          subtitle: job.kind === 'test' ? 'Test Max' : 'Défi du jour',
          profile: getCameraProfile(exercise.id, exercise.isTimed),
          goal: job.kind === 'challenge' && left > 0 ? left : null,
        }}
        soundEnabled={data.settings.soundEnabled}
        onResult={(value) => {
          if (value > 0) setResult(value);
          else if (start === 'challenge') onClose();
          else setJob(null);
        }}
      />
    );
  }

  if (job && result !== null) {
    const again: DialogAction = { label: 'Recommencer', onSelect: () => launch(job) };
    const drop: DialogAction = { label: 'Ne rien enregistrer', onSelect: onClose };
    if (job.kind === 'challenge') {
      return (
        <AlertDialog
          open
          title={`${result} ${challengeExercise.toLowerCase()} comptées`}
          message={`Total du jour avec cette série : ${todayCount + result} / ${targetRepsChallenge}.`}
          onDismiss={() => undefined}
          actions={[{ label: `Ajouter ${result} au défi du jour`, variant: 'primary', onSelect: () => onAddToChallenge(result) }, again, drop]}
        />
      );
    }
    const best = bestSoFar(data, job.test);
    const unit = job.test.id === 'plank' ? ' s' : '';
    const beaten = result > best;
    return (
      <AlertDialog
        open
        title={`${job.test.label} : ${result}${unit}`}
        message={
          beaten
            ? best > 0
              ? `Nouveau record ! Ton meilleur résultat était ${best}${unit}.`
              : 'Premier résultat : ce sera ta référence.'
            : `Ton record reste ${best}${unit}. Continue, ça viendra !`
        }
        onDismiss={() => undefined}
        actions={
          beaten
            ? [{ label: 'Enregistrer ce record', variant: 'primary', onSelect: () => onSaveTest(job.test, result) }, again, drop]
            : [{ label: 'Terminer', variant: 'primary', onSelect: onClose }, again]
        }
      />
    );
  }

  const rows = [
    ...maxTests(data).map((test) => {
      const best = bestSoFar(data, test);
      return {
        key: test.id as string,
        title: `Max ${test.label.toLowerCase()}`,
        text: `${getExerciseById(test.exerciseId)?.name ?? ''} · ${best > 0 ? `Record : ${best}${test.id === 'plank' ? ' s' : ''}` : 'Pas encore de record'}`,
        job: { kind: 'test', test } as Job,
      };
    }),
    ...(challengeId
      ? [{ key: 'challenge', title: `Défi du jour : ${challengeExercise}`, text: `${todayCount} / ${targetRepsChallenge} aujourd’hui`, job: { kind: 'challenge' } as Job }]
      : []),
  ];

  return (
    <Sheet open onClose={onClose} label="Caméra libre" eyebrow="Coach caméra IA" title="Test Max et défi du jour">
      <p className="text-body text-ink-2">
        Pose ton téléphone devant toi : la caméra compte, corrige ta posture et enregistre tes records. Tout est analysé sur ton appareil, aucune image n’est
        enregistrée ni envoyée.
      </p>
      <ul className="divide-hairline mt-3">
        {rows.map(({ key, title, text, job: next }) => (
          <li key={key}>
            <button type="button" onClick={() => launch(next)} className="press press-soft flex min-h-[64px] w-full items-center gap-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold text-ink">{title}</span>
                <span className="tnum block text-sub text-ink-2">{text}</span>
              </span>
              <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-3" />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sub text-ink-2">Échauffe-toi avant un test max, et arrête-toi à la moindre douleur.</p>
    </Sheet>
  );
};
