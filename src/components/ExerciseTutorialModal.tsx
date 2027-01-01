import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Repeat,
  ShieldCheck,
  Timer,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getExerciseCoaching } from '../data/exerciseCoaching';
import { CATEGORY_LABELS, getExerciseById } from '../data/exercises';
import { DIFFICULTY_LABELS, EQUIPMENT_LABELS } from '../data/muscleGroups';
import { cx } from '../lib/cx';
import { useLastWhile } from '../lib/motion';
import { ExerciseDefinition } from '../types';
import { Badge } from '../ui/Layout';
import { Sheet } from '../ui/Sheet';
import { ExercisePlayer, ExercisePlayerHandle } from './ExercisePlayer';

interface ExerciseTutorialModalProps {
  exercise: ExerciseDefinition | null;
  onClose: () => void;
  onReplaceExercise?: (newExerciseId: string) => void;
  onSelectExercise?: (exerciseId: string) => void;
}

export const ExerciseTutorialModal: React.FC<ExerciseTutorialModalProps> = ({
  exercise,
  onClose,
  onReplaceExercise,
  onSelectExercise,
}) => {
  const shown = useLastWhile(exercise !== null, exercise);
  if (!shown) return null;

  const handleVariant = (targetId: string) => {
    if (onReplaceExercise) {
      onReplaceExercise(targetId);
      onClose();
    } else {
      onSelectExercise?.(targetId);
    }
  };

  return (
    <Sheet
      open={exercise !== null}
      onClose={onClose}
      label={`Tutoriel — ${shown.name}`}
      eyebrow={CATEGORY_LABELS[shown.category]}
      title={shown.name}
      closeLabel="Fermer le tutoriel"
      size="lg"
    >
      <TutorialContent
        key={shown.id}
        exercise={shown}
        replaces={Boolean(onReplaceExercise)}
        onVariant={handleVariant}
      />
    </Sheet>
  );
};

const Section: React.FC<{ title: string; hint?: string; trailing?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  hint,
  trailing,
  children,
}) => (
  <section>
    <div className="mb-2.5 flex items-baseline justify-between gap-3">
      <h3 className="text-title3 text-ink">{title}</h3>
      {hint && <p className="text-sub text-ink-3">{hint}</p>}
      {trailing}
    </div>
    {children}
  </section>
);

interface TutorialContentProps {
  exercise: ExerciseDefinition;
  replaces: boolean;
  onVariant: (exerciseId: string) => void;
}

const TutorialContent: React.FC<TutorialContentProps> = ({ exercise, replaces, onVariant }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ExercisePlayerHandle>(null);
  const [phase, setPhase] = useState(0);
  const coaching = getExerciseCoaching(exercise.id);

  // Opening a variant replaces the content in place: start at the top again
  useLayoutEffect(() => {
    rootRef.current?.parentElement?.scrollTo(0, 0);
  }, []);

  const showPhase = (index: number) => {
    playerRef.current?.showPhase(index);
    rootRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const easier = exercise.easierId ? getExerciseById(exercise.easierId) : undefined;
  const harder = exercise.harderId ? getExerciseById(exercise.harderId) : undefined;
  const friendly = exercise.jointFriendlyId ? getExerciseById(exercise.jointFriendlyId) : undefined;
  const variants: Array<{ label: string; icon: LucideIcon; target: ExerciseDefinition }> = [];
  if (easier) variants.push({ label: 'Plus facile', icon: ArrowDownRight, target: easier });
  if (harder) variants.push({ label: 'Plus difficile', icon: ArrowUpRight, target: harder });
  if (friendly && friendly.id !== easier?.id) {
    variants.push({ label: 'Doux articulations', icon: ShieldCheck, target: friendly });
  }

  return (
    <div ref={rootRef} className="lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-8">
      <div className="lg:sticky lg:top-0 lg:self-start">
        <ExercisePlayer ref={playerRef} exercise={exercise} coaching={coaching} onPhaseChange={setPhase} />
      </div>

      <div className="mt-6 space-y-7 lg:mt-0">
        <div className="flex flex-wrap gap-1.5">
          <Badge>
            Niv. {exercise.difficulty}/5 · {DIFFICULTY_LABELS[exercise.difficulty]}
          </Badge>
          <Badge icon={exercise.silent ? VolumeX : Volume2} tone={exercise.silent ? 'neutral' : 'warn'}>
            {exercise.silent ? 'Silencieux' : 'Impact'}
          </Badge>
          <Badge icon={exercise.isTimed ? Timer : Repeat}>{exercise.isTimed ? 'Temps' : 'Reps'}</Badge>
          {exercise.equipmentRequired
            .filter((item) => item !== 'bodyweight')
            .map((item) => (
              <Badge key={item}>{EQUIPMENT_LABELS[item]}</Badge>
            ))}
          {exercise.primaryMuscles.map((muscle) => (
            <Badge key={muscle} tone="accent">
              {muscle}
            </Badge>
          ))}
          {exercise.secondaryMuscles.map((muscle) => (
            <Badge key={muscle}>{muscle}</Badge>
          ))}
        </div>

        <Section title="Avant de commencer">
          <ul className="list-disc space-y-1.5 pl-5 text-body text-ink-2 marker:text-ink-3">
            {coaching.setupChecklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </Section>

        <Section title={`Déroulé en ${coaching.detailedSteps.length} phases`} hint="Touche une phase pour figer">
          <ol className="space-y-2">
            {coaching.detailedSteps.map((step, index) => {
              const active = phase === index;
              return (
                <li key={step.title}>
                  <button
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => showPhase(index)}
                    className={cx(
                      'flex w-full gap-3 rounded-ctl border p-3.5 text-left transition-colors duration-std',
                      active ? 'border-accent/40 bg-accent/10' : 'border-line/10 hover:bg-raised/60'
                    )}
                  >
                    <span
                      className={cx(
                        'tnum mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-sub font-semibold transition-colors duration-std',
                        active ? 'bg-accent text-accent-on' : 'bg-raised text-ink-2'
                      )}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-semibold text-ink">{step.title}</span>
                      <span className="mt-0.5 block text-body text-ink-2">{step.action}</span>
                      <span className="mt-2 flex items-start gap-1.5 text-sub text-ink-2">
                        <Wind aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-ink" />
                        {step.breath}
                      </span>
                      <span className="mt-0.5 block text-sub text-ink-3">{step.postureCue}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Section>

        <Section title="Sensations">
          <dl className="divide-hairline hairline rounded-ctl">
            <div className="p-3.5">
              <dt className="flex items-center gap-2 text-body font-semibold text-ok-ink">
                <CheckCircle2 aria-hidden className="h-[18px] w-[18px]" /> Tu dois sentir
              </dt>
              <dd className="mt-1 text-body text-ink-2">{coaching.feelTarget}</dd>
            </div>
            <div className="p-3.5">
              <dt className="flex items-center gap-2 text-body font-semibold text-danger-ink">
                <CircleAlert aria-hidden className="h-[18px] w-[18px]" /> Stop / Corrige si…
              </dt>
              <dd className="mt-1 text-body text-ink-2">{coaching.avoidFeeling}</dd>
            </div>
          </dl>
        </Section>

        <Section title="Tempo & Amplitude valide" trailing={<Badge>{coaching.tempoCode}</Badge>}>
          <p className="text-body text-ink-2">{coaching.tempoExplained}</p>
          <p className="mt-2 text-body text-ink-2">
            <strong className="font-semibold text-ink">Repère d’amplitude :</strong> {coaching.romCue}
          </p>
        </Section>

        <Section title={`${coaching.detailedMistakes.length} erreurs fréquentes à éviter`}>
          <ul className="divide-hairline hairline rounded-ctl">
            {coaching.detailedMistakes.map((item) => (
              <li key={item.mistake} className="p-3.5">
                <p className="text-body font-semibold text-ink">{item.mistake}</p>
                <p className="mt-1 text-sub text-ink-2">{item.why}</p>
                <p className="mt-1.5 text-body text-ink-2">
                  <strong className="font-semibold text-ok-ink">Correction :</strong> {item.correction}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Conseils du coach">
          <p className="text-body text-ink-2">{coaching.coachTip}</p>
          <p className="mt-2 text-body text-ink-2">
            <strong className="font-semibold text-ink">Adaptation articulaire :</strong> {coaching.jointTip}
          </p>
        </Section>

        {variants.length > 0 && (
          <Section title={replaces ? 'Remplacer en 1 clic' : 'Variantes & Substitutions'}>
            <ul className="divide-hairline hairline overflow-hidden rounded-ctl">
              {variants.map(({ label, icon: Icon, target }) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => onVariant(target.id)}
                    className="flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors duration-micro hover:bg-raised active:bg-raised"
                  >
                    <Icon aria-hidden className="h-5 w-5 shrink-0 text-accent-ink" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sub text-ink-2">
                        {label} · Niv. {target.difficulty}
                        {target.equipmentRequired
                          .filter((item) => item !== 'bodyweight')
                          .map((item) => ` · ${EQUIPMENT_LABELS[item]}`)}
                      </span>
                      <span className="block truncate text-body font-semibold text-ink">{target.name}</span>
                    </span>
                    <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-3" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
    </div>
  );
};
