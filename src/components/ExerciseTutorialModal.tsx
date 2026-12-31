import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Lightbulb,
  Pause,
  Play,
  Repeat,
  ShieldCheck,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS, getExerciseById } from '../data/exercises';
import { getExerciseAnimation } from '../data/exerciseAnimations';
import { getExerciseCoaching } from '../data/exerciseCoaching';
import { CameraAngle, ExerciseDefinition } from '../types';
import { ExerciseDiagram } from './ExerciseDiagram';

interface ExerciseTutorialModalProps {
  exercise: ExerciseDefinition | null;
  onClose: () => void;
  onReplaceExercise?: (newExerciseId: string) => void;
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
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [angle, setAngle] = useState<CameraAngle>('side');
  const [showGuides, setShowGuides] = useState(true);
  const [cycleProgress, setCycleProgress] = useState(0);
  const [activePhaseIndex, setActivePhaseIndex] = useState(0);

  useEffect(() => {
    setIsPlaying(true);
    setSpeed(1);
    setAngle('side');
    setShowGuides(true);
    setCycleProgress(0);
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
  const coaching = useMemo(
    () => (exercise ? getExerciseCoaching(exercise.id) : null),
    [exercise]
  );

  // Calcule la position normalisée 0..1 du début de chaque phase pour un saut exact
  const phaseStartProgress = useMemo(() => {
    if (!anim) return [0, 0.25, 0.5, 0.75];
    const total = anim.phases.reduce((sum, ph) => sum + Math.max(300, ph.durationMs), 0);
    let acc = 0;
    return anim.phases.map((ph) => {
      const start = acc / total;
      acc += Math.max(300, ph.durationMs);
      return start;
    });
  }, [anim]);

  const handleProgressChange = useCallback((p: number, phaseIdx: number) => {
    setCycleProgress(p);
    setActivePhaseIndex(phaseIdx);
  }, []);

  if (!exercise || !anim || !coaching || typeof document === 'undefined') return null;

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
    setIsPlaying(false);
    setActivePhaseIndex(idx);
    setCycleProgress(phaseStartProgress[idx] ?? 0);
  };

  const thirdAngleLabel = anim.thirdViewMode === 'top' ? 'Dessus' : 'Vue 3/4';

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
        <div className="shrink-0 border-b border-slate-800/80 bg-[#161925] px-4 pb-3 pt-2.5">
          <div className="mx-auto mb-2 h-1.5 w-12 rounded-full bg-slate-600/60 sm:hidden" />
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
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 28px)' }}
        >
          {/* Lecteur multi-caméras 100 % animé (horloge unique synchronisée) */}
          <ExerciseDiagram
            exerciseId={exercise.id}
            isPlaying={isPlaying}
            speed={speed}
            angle={angle}
            showGuides={showGuides}
            cycleProgress={cycleProgress}
            onProgressChange={handleProgressChange}
            className="mb-2.5"
          />

          {/* 4 onglets d'angles TOUS animés (changement sans reset de la répétition) */}
          <div className="mb-2 grid grid-cols-4 gap-1 rounded-2xl border border-slate-800 bg-[#0f111a] p-1">
            {(
              [
                ['side', 'Profil'],
                ['front', 'Face'],
                ['top_or_3q', thirdAngleLabel],
                ['good_vs_bad', 'Bon/Erreur'],
              ] as Array<[CameraAngle, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAngle(id)}
                className={`min-h-[38px] rounded-xl px-1.5 text-[11px] font-bold transition active:scale-95 ${
                  angle === id
                    ? id === 'good_vs_bad'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Barre de contrôle : Play/Pause, 0.5x/1x/1.5x, Repères ON/OFF, 4 phases */}
          <div className="mb-4 space-y-2 rounded-2xl border border-slate-800 bg-[#0f111a]/90 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3 text-xs font-extrabold text-slate-950 active:scale-95"
              >
                {isPlaying ? (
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
                {([0.5, 1, 1.5] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`min-h-[38px] px-2 text-[11px] font-bold transition ${
                      speed === s ? 'bg-cyan-500/25 text-cyan-200' : 'text-slate-400'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowGuides((v) => !v)}
                className={`ml-auto flex min-h-[38px] items-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold active:scale-95 ${
                  showGuides
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-[#161925] text-slate-400'
                }`}
              >
                {showGuides ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                Repères
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {anim.phases.map((ph, idx) => {
                const active = activePhaseIndex === idx;
                return (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => handleSelectPhase(idx)}
                    className={`min-h-[36px] truncate rounded-xl border px-2 py-1 text-[10.5px] font-bold transition active:scale-95 ${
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

          {/* Badges muscles & difficulté */}
          <div className="mb-4 flex flex-wrap gap-1.5">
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
              {exercise.silent ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {exercise.silent ? 'Silencieux' : 'Impact'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-600/60 bg-slate-800/80 px-2.5 py-1 text-xs text-slate-200">
              {exercise.isTimed ? <Timer className="h-3.5 w-3.5 text-cyan-400" /> : <Repeat className="h-3.5 w-3.5 text-cyan-400" />}
              {exercise.isTimed ? 'Temps' : 'Reps'}
            </span>
            {exercise.primaryMuscles.map((m) => (
              <span key={m} className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-medium text-cyan-200">
                {m}
              </span>
            ))}
            {exercise.secondaryMuscles.map((m) => (
              <span key={m} className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                {m}
              </span>
            ))}
          </div>

          {/* 1. Checklist Avant de commencer */}
          <div className="mb-4 rounded-2xl border border-slate-700/60 bg-[#0f111a] p-3.5">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-cyan-300">
              <ClipboardCheck className="h-4 w-4" /> Avant de commencer
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-200">
              {coaching.setupChecklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-0.5 text-cyan-400">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Déroulé détaillé en 4 phases synchronisé en direct */}
          <div className="mb-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Déroulé en 4 phases</h3>
              <span className="text-[11px] text-slate-400">Touche une phase pour figer</span>
            </div>
            <ol className="space-y-2">
              {coaching.detailedSteps.map((st, i) => {
                const isHighlighted = activePhaseIndex === i;
                const breathType = anim.phases[i]?.breath ?? 'steady';
                return (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => handleSelectPhase(i)}
                      className={`flex w-full gap-3 rounded-xl border p-3 text-left transition ${
                        isHighlighted
                          ? 'border-cyan-400/75 bg-cyan-500/15 text-white'
                          : 'border-slate-800 bg-[#0f111a]/80 text-slate-300'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          isHighlighted ? 'bg-cyan-400 text-slate-950' : 'bg-cyan-500/20 text-cyan-300'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <div className="flex-1 space-y-1">
                        <p className="text-xs font-bold text-white">{st.title}</p>
                        <p className="text-xs leading-relaxed text-slate-200">{st.action}</p>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              breathType === 'inhale'
                                ? 'bg-sky-500/20 text-sky-300'
                                : breathType === 'exhale'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-cyan-500/15 text-cyan-200'
                            }`}
                          >
                            <Wind className="h-2.5 w-2.5" />
                            {st.breath}
                          </span>
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            {st.postureCue}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* 3. Encart « Ce que tu dois sentir » */}
          <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> Tu dois sentir
              </p>
              <p className="text-xs leading-relaxed text-emerald-100/90">{coaching.feelTarget}</p>
            </div>
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-rose-300">
                <AlertTriangle className="h-4 w-4" /> Stop / Corrige si…
              </p>
              <p className="text-xs leading-relaxed text-rose-100/90">{coaching.avoidFeeling}</p>
            </div>
          </div>

          {/* 4. Tempo & Amplitude valide */}
          <div className="mb-4 rounded-2xl border border-slate-700/60 bg-[#0f111a] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                <Timer className="h-4 w-4" /> Tempo & Amplitude valide
              </p>
              <span className="rounded-lg bg-cyan-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
                {coaching.tempoCode}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-200">{coaching.tempoExplained}</p>
            <p className="border-t border-slate-800 pt-2 text-xs text-emerald-200/90">
              <strong>Repère d’amplitude :</strong> {coaching.romCue}
            </p>
          </div>

          {/* 5. 3 Erreurs fréquentes détaillées */}
          <div className="mb-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4" /> 3 erreurs fréquentes à éviter
            </h3>
            <div className="space-y-2.5">
              {coaching.detailedMistakes.map((m, i) => (
                <div key={i} className="rounded-xl bg-[#0f111a]/70 p-2.5 text-xs leading-relaxed">
                  <p className="font-bold text-rose-300">✕ {m.mistake}</p>
                  <p className="mt-0.5 text-slate-300">
                    <strong className="text-amber-200">Pourquoi :</strong> {m.why}
                  </p>
                  <p className="mt-0.5 text-emerald-300">
                    <strong>✓ Correction :</strong> {m.correction}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 6. Astuce coach & Adaptation articulaire */}
          <div className="mb-5 space-y-2 rounded-2xl border border-cyan-500/25 bg-[#0f111a] p-3.5 text-xs leading-relaxed">
            <p className="flex items-start gap-2 text-cyan-100">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
              <span>
                <strong className="text-cyan-300">Astuce coach :</strong> {coaching.coachTip}
              </span>
            </p>
            <p className="flex items-start gap-2 border-t border-slate-800 pt-2 text-sky-100">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <span>
                <strong className="text-sky-300">Adaptation articulaire :</strong> {coaching.jointTip}
              </span>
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
