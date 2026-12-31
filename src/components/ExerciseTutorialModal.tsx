import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Eye,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, getExerciseById } from '../data/exercises';
import { getExerciseAnimation } from '../data/exerciseAnimations';
import { ExerciseDefinition } from '../types';
import { DiagramViewMode, ExerciseDiagram } from './ExerciseDiagram';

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
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [viewMode, setViewMode] = useState<DiagramViewMode>('overview');
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);

  useEffect(() => {
    setIsPlaying(true);
    setSpeed(1);
    setViewMode('overview');
    setActivePhaseIndex(0);
  }, [exercise?.id]);

  // Verrouille le scroll de document.body uniquement quand la modale est ouverte
  useEffect(() => {
    if (!exercise || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [exercise]);

  const anim = useMemo(
    () => (exercise ? getExerciseAnimation(exercise.id) : null),
    [exercise]
  );

  if (!exercise || !anim || typeof document === 'undefined') return null;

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

  const handleSelectPhase = (idx: number) => {
    setViewMode('overview');
    setActivePhaseIndex(idx);
    setIsPlaying(false); // Fige exactement sur la posture sélectionnée
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] m-0 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Tutoriel — ${exercise.name}`}
    >
      <div
        className="relative z-10 w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-[#161925] border border-white/10 text-white shadow-2xl opacity-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête fixe toujours visible */}
        <div className="shrink-0 border-b border-slate-800/80 px-4 pb-3 pt-2.5 bg-[#161925]">
          <div className="mx-auto mb-2.5 h-1.5 w-12 rounded-full bg-slate-600/60 sm:hidden" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                {CATEGORY_LABELS[exercise.category]}
              </p>
              <h2 className="truncate text-xl font-bold text-white">{exercise.name}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le tutoriel"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-800 text-slate-200 active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Contenu scrollable */}
        <div
          className="flex-1 overflow-y-auto px-4 pt-3"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
        >
          {/* Animation SVG articulée multi-plans */}
          <ExerciseDiagram
            exerciseId={exercise.id}
            isPlaying={isPlaying}
            speed={speed}
            viewMode={viewMode}
            activePhaseIndex={activePhaseIndex}
            onPhaseChange={setActivePhaseIndex}
            className="mb-2.5"
          />

          {/* Barre de contrôle interactive */}
          <div className="mb-4 space-y-2 rounded-2xl border border-slate-800 bg-[#0f111a]/90 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setViewMode('overview');
                  setIsPlaying((p) => !p);
                }}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3 text-xs font-extrabold text-slate-950 active:scale-95"
              >
                {isPlaying && viewMode === 'overview' ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" /> Lecture
                  </>
                )}
              </button>

              <div className="flex overflow-hidden rounded-xl border border-slate-700/80 bg-[#161925]">
                {([0.5, 1] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`min-h-[40px] px-2.5 text-xs font-bold transition ${
                      speed === s ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400'
                    }`}
                  >
                    {s === 0.5 ? '0.5x' : '1x'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setViewMode((m) => (m === 'overview' ? 'detail' : 'overview'))
                }
                className={`ml-auto flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition active:scale-95 ${
                  viewMode === 'detail'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-700 bg-[#161925] text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {viewMode === 'detail' ? 'Vue profil' : 'Vue détail & posture'}
              </button>
            </div>

            {/* Boutons de plans cliquables synchronisés */}
            <div
              className={`grid gap-1.5 ${
                anim.phases.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {anim.phases.map((ph, idx) => {
                const active = viewMode === 'overview' && activePhaseIndex === idx;
                return (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => handleSelectPhase(idx)}
                    className={`min-h-[38px] rounded-xl border px-2 py-1 text-[11px] font-bold transition active:scale-95 ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-800 bg-[#161925] text-slate-400'
                    }`}
                  >
                    {idx + 1}. {ph.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Badges */}
          <div className="mb-4 flex flex-wrap gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${diff.color}`}
            >
              Niv. {exercise.difficulty}/5 · {diff.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                exercise.silent
                  ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
              }`}
            >
              {exercise.silent ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              {exercise.silent ? 'Silencieux' : 'Impact / Sonore'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/60 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200">
              {exercise.isTimed ? (
                <Timer className="h-3.5 w-3.5 text-cyan-400" />
              ) : (
                <Repeat className="h-3.5 w-3.5 text-cyan-400" />
              )}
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

          {/* Exécution pas à pas SYNCHRONISÉE avec l'animation */}
          <div className="mb-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Exécution pas-à-pas</h3>
              <span className="text-[11px] text-slate-400">Touche une étape pour figer</span>
            </div>
            <ol className="space-y-2">
              {exercise.steps.map((step, i) => {
                const phase = anim.phases[i];
                const isHighlighted = viewMode === 'overview' && activePhaseIndex === i;
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => handleSelectPhase(i)}
                      className={`flex w-full gap-3 rounded-xl border p-3 text-left text-sm transition ${
                        isHighlighted
                          ? 'border-cyan-400/70 bg-cyan-500/15 text-white shadow-sm shadow-cyan-500/10'
                          : 'border-slate-800 bg-[#0f111a]/80 text-slate-300'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isHighlighted
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="flex-1 space-y-1">
                        <span className="block leading-relaxed">{step}</span>
                        {phase && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              phase.breath === 'inhale'
                                ? 'bg-sky-500/20 text-sky-300'
                                : phase.breath === 'exhale'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-cyan-500/15 text-cyan-200'
                            }`}
                          >
                            <Wind className="h-2.5 w-2.5" />
                            {phase.breathLabel}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Erreurs fréquentes (À éviter → Fais plutôt) */}
          <div className="mb-5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4" /> Erreurs fréquentes à éviter
            </h3>
            <ul className="space-y-2 text-sm text-amber-100/90">
              {exercise.mistakes.map((err, i) => (
                <li key={i} className="flex gap-2 leading-relaxed">
                  <span className="text-amber-400">•</span>
                  <span>{err}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 border-t border-amber-500/20 pt-2 text-[11px] text-amber-200/80">
              Repère clé : {anim.detailView.highlightNote}
            </p>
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
    </div>,
    document.body
  );
};
