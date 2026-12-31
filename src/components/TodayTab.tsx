import React from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Play,
  Plus,
  Sparkles,
  TrendingUp,
  VolumeX,
} from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import {
  computeStreakDays,
  getDailyCoachTips,
  getPhotoMilestones,
  isMonthlyBenchmarkDue,
} from '../engine/progression';
import {
  AppData,
  DAY_LABELS,
  WorkoutSession,
  getTodayDayOfWeek,
} from '../types';

interface TodayTabProps {
  data: AppData;
  onStartSession: (programId: string, session: WorkoutSession) => void;
  onIncrementDailyChallenge: (delta: number) => void;
  onOpenStatsTab: (openBenchmark?: boolean) => void;
  onOpenProgramsTab: () => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  data,
  onStartSession,
  onIncrementDailyChallenge,
  onOpenStatsTab,
  onOpenProgramsTab,
}) => {
  const todayDay = getTodayDayOfWeek();
  const activeProgram = data.programs[0];
  const streak = computeStreakDays(data.workoutHistory);
  const tips = getDailyCoachTips(data);
  const dueMilestone = getPhotoMilestones(data).find((m) => m.isDue);
  const monthlyCheck = isMonthlyBenchmarkDue(data);

  const todaySession =
    activeProgram?.sessions.find((s) => s.dayOfWeek === todayDay) ??
    activeProgram?.sessions[0] ??
    null;
  const isRestDayToday = Boolean(
    activeProgram && !activeProgram.sessions.some((s) => s.dayOfWeek === todayDay)
  );
  const todayOtherSports = data.profile.otherSports.filter((sp) => sp.days.includes(todayDay));

  const warmupCount = todaySession?.exercises.filter((e) => e.phase === 'warmup').length ?? 0;
  const mainCount = todaySession?.exercises.filter((e) => e.phase === 'main').length ?? 0;
  const cooldownCount = todaySession?.exercises.filter((e) => e.phase === 'cooldown').length ?? 0;

  const challengePct = Math.min(
    100,
    Math.round((data.dailyGoals.todayCount / Math.max(1, data.dailyGoals.targetRepsChallenge)) * 100)
  );

  const greeting = data.profile.name ? `Salut ${data.profile.name}` : 'Prêt pour ta séance';

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      {/* Header Greeting & Streak */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            {DAY_LABELS[todayDay].full}
          </p>
          <h1 className="text-2xl font-bold text-white">{greeting}</h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/15 px-3.5 py-2">
          <Flame className="h-5 w-5 text-amber-400" />
          <div className="leading-none">
            <p className="text-base font-extrabold text-amber-300">{streak}</p>
            <p className="text-[10px] font-medium text-amber-200/80">j. streak</p>
          </div>
        </div>
      </div>

      {/* Reminders: Monthly Benchmark & Photo Milestone */}
      {monthlyCheck.due && (
        <button
          type="button"
          onClick={() => onOpenStatsTab(true)}
          className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 p-3.5 text-left active:scale-[0.99]"
        >
          <TrendingUp className="h-5 w-5 shrink-0 text-cyan-400" />
          <div className="flex-1">
            <p className="text-sm font-bold text-white">Bilan mensuel des max disponible</p>
            <p className="text-xs text-cyan-200/80">
              {monthlyCheck.daysSinceLast} jours depuis ton dernier test — mesure ta progression !
            </p>
          </div>
        </button>
      )}

      {dueMilestone && (
        <button
          type="button"
          onClick={() => onOpenStatsTab(false)}
          className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-left active:scale-[0.99]"
        >
          <Camera className="h-5 w-5 shrink-0 text-emerald-400" />
          <div className="flex-1">
            <p className="text-sm font-bold text-white">Jalon Photo atteint : {dueMilestone.label}</p>
            <p className="text-xs text-emerald-200/80">
              Prends une photo privée sur ton téléphone pour voir ta transformation !
            </p>
          </div>
        </button>
      )}

      {/* Main Today Workout Card */}
      {todaySession && activeProgram ? (
        <div className="overflow-hidden rounded-3xl border border-slate-700/80 bg-gradient-to-br from-[#161925] via-[#1a1f32] to-[#112432] p-5 shadow-xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cyan-500/20 px-3 py-1 text-xs font-bold text-cyan-300">
              {isRestDayToday ? 'Prochaine séance' : 'Séance du jour'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2.5 py-1 text-xs text-slate-300">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />~{todaySession.estimatedMinutes} min
            </span>
            {data.profile.silentMode && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                <VolumeX className="h-3.5 w-3.5" /> Silencieux
              </span>
            )}
          </div>

          <h2 className="text-xl font-extrabold text-white">{todaySession.title}</h2>
          <p className="mt-1 text-xs text-slate-300">{todaySession.focusLabel}</p>

          {todayOtherSports.length > 0 && (
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Autre sport prévu aujourd’hui :{' '}
              <strong>{todayOtherSports.map((s) => s.name).join(', ')}</strong> — écoute ton énergie.
            </div>
          )}

          {/* Phase pills */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#0f111a]/75 p-2.5 text-center">
              <p className="text-lg font-extrabold text-emerald-300">{warmupCount}</p>
              <p className="text-[11px] text-slate-400">Échauffement</p>
            </div>
            <div className="rounded-2xl bg-[#0f111a]/75 p-2.5 text-center">
              <p className="text-lg font-extrabold text-cyan-300">{mainCount}</p>
              <p className="text-[11px] text-slate-400">Corps séance</p>
            </div>
            <div className="rounded-2xl bg-[#0f111a]/75 p-2.5 text-center">
              <p className="text-lg font-extrabold text-sky-300">{cooldownCount}</p>
              <p className="text-[11px] text-slate-400">Retour calme</p>
            </div>
          </div>

          {/* Preview of main exercises */}
          <div className="mt-4 space-y-1.5">
            {todaySession.exercises
              .filter((e) => e.phase === 'main')
              .slice(0, 4)
              .map((pe) => {
                const def = getExerciseById(pe.exerciseId);
                return (
                  <div
                    key={pe.id}
                    className="flex items-center justify-between rounded-xl bg-[#0f111a]/60 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-200">
                      {def?.name ?? pe.exerciseId}
                    </span>
                    <span className="shrink-0 font-bold text-cyan-300">
                      {pe.sets} × {pe.targetValue}
                      {def?.isTimed ? 's' : ''}
                    </span>
                  </div>
                );
              })}
            {mainCount > 4 && (
              <button
                type="button"
                onClick={onOpenProgramsTab}
                className="w-full py-1 text-center text-xs font-semibold text-cyan-400"
              >
                + {mainCount - 4} autres exercices · Voir le programme
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onStartSession(activeProgram.id, todaySession)}
            className="mt-5 flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-base font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 active:scale-[0.98]"
          >
            <Play className="h-5 w-5 fill-current" />
            Lancer la séance
          </button>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-700 bg-[#161925] p-6 text-center">
          <Dumbbell className="mx-auto mb-3 h-10 w-10 text-cyan-400" />
          <p className="font-semibold text-white">Aucun programme actif</p>
          <button
            type="button"
            onClick={onOpenProgramsTab}
            className="mt-3 min-h-[48px] rounded-2xl bg-cyan-500 px-5 text-sm font-bold text-slate-950"
          >
            Générer mon programme
          </button>
        </div>
      )}

      {/* Daily Goal / Challenge */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Objectif du jour
            </p>
            <h3 className="text-base font-bold text-white">
              {data.dailyGoals.todayCount} / {data.dailyGoals.targetRepsChallenge}{' '}
              {data.dailyGoals.challengeExercise}
            </h3>
          </div>
          {challengePct >= 100 && <CheckCircle2 className="h-6 w-6 text-emerald-400" />}
        </div>
        <div className="mb-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              challengePct >= 100
                ? 'bg-emerald-400'
                : 'bg-gradient-to-r from-cyan-400 to-blue-500'
            }`}
            style={{ width: `${challengePct}%` }}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[5, 10, 20].map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => onIncrementDailyChallenge(inc)}
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-[#1e2233] text-sm font-bold text-cyan-300 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              {inc}
            </button>
          ))}
        </div>
      </div>

      {/* Personalized Coach Tip */}
      {tips.length > 0 && (
        <div className="rounded-3xl border border-cyan-500/20 bg-[#161925] p-4">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
            <Sparkles className="h-4 w-4" />
            Conseil coach personnalisé
          </div>
          <p className="text-sm leading-relaxed text-slate-200">{tips[0]}</p>
        </div>
      )}
    </div>
  );
};
