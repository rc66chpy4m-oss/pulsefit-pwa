import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ShieldCheck,
  Volume2,
  VolumeX,
  Wind,
  X,
  Timer,
  Repeat,
} from 'lucide-react';
import { CATEGORY_LABELS, getExerciseById } from '../data/exercises';
import { ExerciseDefinition } from '../types';
import { ExerciseDiagram } from './ExerciseDiagram';

interface ExerciseTutorialModalProps {
  exercise: ExerciseDefinition | null;
  onClose: () => void;
  /** Optionnel : si fourni, propose un remplacement direct (ex: en pleine séance) */
  onReplaceExercise?: (newExerciseId: string) => void;
  /** Optionnel : permet de naviguer vers une variante sans quitter le tiroir */
  onSelectExercise?: (exerciseId: string) => void;
}

const DIFFICULTY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: 'Facile', color: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30' },
  2: { label: 'Accessible', color: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30' },
  3: { label: 'Intermédiaire', color: 'text-blue-300 bg-blue-500/15 border-blue-500/30' },
  4: { label: 'Avancé', color: 'text-amber-300 bg-amber-500/15 border-amber-500/30' },
  5: { label: 'Expert', color: 'text-rose-300 bg-rose-500/15 border-rose-500/30' },
};

export const ExerciseTutorialModal: React.FC<ExerciseTutorialModalProps> = ({
  exercise,
  onClose,
  onReplaceExercise,
  onSelectExercise,
}) => {
  if (!exercise) return null;

  const easier = exercise.easierId ? getExerciseById(exercise.easierId) : undefined;
  const harder = exercise.harderId ? getExerciseById(exercise.harderId) : undefined;
  const friendly = exercise.jointFriendlyId
    ? getExerciseById(exercise.jointFriendlyId)
    : undefined;
  const diff = DIFFICULTY_LABELS[exercise.difficulty];

  const handleVariantClick = (targetId: string) => {
    if (onReplaceExercise) {
      onReplaceExercise(targetId);
      onClose();
    } else if (onSelectExercise) {
      onSelectExercise(targetId);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-t border-slate-700/80 bg-[#161925] px-4 pb-8 pt-3 shadow-2xl"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-600/60" />

        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              {CATEGORY_LABELS[exercise.category]}
            </p>
            <h2 className="text-xl font-bold text-white">{exercise.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le tutoriel"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-300 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Diagramme vectoriel SVG */}
        <ExerciseDiagram diagramKey={exercise.diagramKey} className="mb-4" />

        {/* Badges */}
        <div className="mb-4 flex flex-wrap gap-2">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${diff.color}`}>
            Niv. {exercise.difficulty}/5 · {diff.label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
              exercise.silent
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
            }`}
          >
            {exercise.silent ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            {exercise.silent ? 'Silencieux' : 'Impact / Sonore'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/60 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200">
            {exercise.isTimed ? <Timer className="h-3.5 w-3.5 text-cyan-400" /> : <Repeat className="h-3.5 w-3.5 text-cyan-400" />}
            {exercise.isTimed ? 'Temps' : 'Répétitions'}
          </span>
          {exercise.primaryMuscles.map((m) => (
            <span
              key={m}
              className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200"
            >
              {m}
            </span>
          ))}
          {exercise.secondaryMuscles.map((m) => (
            <span
              key={m}
              className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300"
            >
              {m}
            </span>
          ))}
        </div>

        {/* Position & Tempo & Respiration */}
        <div className="mb-4 space-y-3">
          <div className="rounded-2xl border border-slate-700/60 bg-[#0f111a] p-3.5">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Position de départ
            </p>
            <p className="text-sm leading-relaxed text-slate-100">{exercise.startingPosition}</p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-700/60 bg-[#0f111a] p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-cyan-400">
                <Timer className="h-3.5 w-3.5" /> Tempo conseillé
              </p>
              <p className="text-sm text-slate-100">{exercise.tempo}</p>
            </div>
            <div className="rounded-2xl border border-slate-700/60 bg-[#0f111a] p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                <Wind className="h-3.5 w-3.5" /> Respiration
              </p>
              <p className="text-sm text-slate-100">{exercise.breathing}</p>
            </div>
          </div>
        </div>

        {/* Exécution pas à pas */}
        <div className="mb-4">
          <h3 className="mb-2 text-sm font-bold text-white">Exécution pas-à-pas</h3>
          <ol className="space-y-2">
            {exercise.steps.map((step, i) => (
              <li
                key={i}
                className="flex gap-3 rounded-xl border border-slate-800 bg-[#0f111a]/80 p-3 text-sm text-slate-200"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-xs font-bold text-cyan-300">
                  {i + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Erreurs fréquentes */}
        <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-amber-300">
            <AlertTriangle className="h-4 w-4" /> Erreurs fréquentes à éviter
          </h3>
          <ul className="space-y-1.5 text-sm text-amber-100/90">
            {exercise.mistakes.map((err, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-amber-400">•</span>
                <span>{err}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Substitutions en 1 clic */}
        {(easier || harder || friendly) && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-white">
              {onReplaceExercise ? 'Remplacer en 1 clic' : 'Variantes & Substitutions'}
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {easier && (
                <button
                  type="button"
                  onClick={() => handleVariantClick(easier.id)}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-700 bg-[#1e2233] px-3.5 py-2.5 text-left active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2 text-sm text-slate-100">
                    <ArrowDownRight className="h-4 w-4 text-emerald-400" />
                    <span>
                      <strong className="text-emerald-300">Plus facile :</strong> {easier.name}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">Niv. {easier.difficulty}</span>
                </button>
              )}
              {harder && (
                <button
                  type="button"
                  onClick={() => handleVariantClick(harder.id)}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-700 bg-[#1e2233] px-3.5 py-2.5 text-left active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2 text-sm text-slate-100">
                    <ArrowUpRight className="h-4 w-4 text-cyan-400" />
                    <span>
                      <strong className="text-cyan-300">Plus difficile :</strong> {harder.name}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">Niv. {harder.difficulty}</span>
                </button>
              )}
              {friendly && friendly.id !== easier?.id && (
                <button
                  type="button"
                  onClick={() => handleVariantClick(friendly.id)}
                  className="flex min-h-[48px] items-center justify-between rounded-xl border border-slate-700 bg-[#1e2233] px-3.5 py-2.5 text-left active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2 text-sm text-slate-100">
                    <ShieldCheck className="h-4 w-4 text-sky-400" />
                    <span>
                      <strong className="text-sky-300">Doux articulations :</strong> {friendly.name}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400">Niv. {friendly.difficulty}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
