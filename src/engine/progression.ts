import { getExerciseById } from '../data/exercises';
import {
  AppData,
  CompletedWorkout,
  PersonalRecord,
  WorkoutProgram,
  getTodayDateString,
} from '../types';

export interface OverloadResult {
  updatedPrograms: WorkoutProgram[];
  updatedPersonalRecords: Record<string, PersonalRecord>;
  personalRecordsHit: string[];
  nextAdjustmentsSummary: string[];
}

/**
 * Applique la surcharge progressive automatique après chaque séance terminée :
 * - too_easy : +2 reps (ou +10s) ; à palier suggère la variante supérieure
 * - perfect  : +1 rep (ou +5s)
 * - hard     : consolidation identique
 * - failed   : -12% (min 1) ou +15s de repos
 */
export function applyProgressiveOverload(
  programs: WorkoutProgram[],
  personalRecords: Record<string, PersonalRecord>,
  completed: CompletedWorkout
): OverloadResult {
  const nextPRs: Record<string, PersonalRecord> = { ...personalRecords };
  const prHits: string[] = [];
  const summary: string[] = [];

  const feedbackByExId = new Map(
    completed.exercises.map((log) => [log.exerciseId, log])
  );

  // Calcul des nouveaux PRs
  for (const log of completed.exercises) {
    if (log.phase !== 'main') continue;
    const completedValues = log.sets.filter((s) => s.completed).map((s) => s.value);
    if (completedValues.length === 0) continue;
    const bestSet = Math.max(...completedValues);
    const prev = nextPRs[log.exerciseId];
    if (!prev || bestSet > prev.bestValue) {
      nextPRs[log.exerciseId] = {
        exerciseId: log.exerciseId,
        exerciseName: log.exerciseName,
        bestValue: bestSet,
        isTimed: log.isTimed,
        achievedAt: completed.date,
      };
      if (prev) {
        prHits.push(
          `${log.exerciseName}: ${prev.bestValue}${log.isTimed ? 's' : ''} → ${bestSet}${log.isTimed ? 's' : ''}`
        );
      } else {
        prHits.push(`${log.exerciseName}: ${bestSet}${log.isTimed ? 's' : ''} (1er record)`);
      }
    }
  }

  // Mise à jour du programme concerné
  const updatedPrograms = programs.map((prog) => {
    if (prog.id !== completed.programId) return prog;
    return {
      ...prog,
      sessions: prog.sessions.map((session) => {
        if (session.id !== completed.sessionId) return session;
        return {
          ...session,
          exercises: session.exercises.map((pe) => {
            if (pe.phase !== 'main') return pe;
            const log = feedbackByExId.get(pe.exerciseId);
            if (!log || !log.rpe) return pe;
            const def = getExerciseById(pe.exerciseId);
            const unit = log.isTimed ? 's' : ' reps';
            const next = { ...pe };

            if (log.rpe === 'too_easy') {
              const inc = log.isTimed ? 10 : 2;
              next.targetValue = pe.targetValue + inc;
              const harderName = def?.harderId ? getExerciseById(def.harderId)?.name : undefined;
              if (harderName && next.targetValue >= (log.isTimed ? 60 : 20)) {
                summary.push(
                  `${log.exerciseName} : +${inc}${unit} (tu peux aussi passer à « ${harderName} » !)`
                );
              } else {
                summary.push(`${log.exerciseName} : +${inc}${unit} (prochaine cible ${next.targetValue}${unit})`);
              }
            } else if (log.rpe === 'perfect') {
              const inc = log.isTimed ? 5 : 1;
              next.targetValue = pe.targetValue + inc;
              summary.push(`${log.exerciseName} : +${inc}${unit} (progression fluide → ${next.targetValue}${unit})`);
            } else if (log.rpe === 'hard') {
              summary.push(`${log.exerciseName} : maintenu à ${pe.targetValue}${unit} pour consolider`);
            } else if (log.rpe === 'failed') {
              const reduced = Math.max(
                log.isTimed ? 15 : 3,
                Math.round(pe.targetValue * 0.88)
              );
              next.targetValue = reduced;
              next.restSeconds = Math.min(180, pe.restSeconds + 15);
              summary.push(
                `${log.exerciseName} : ajusté à ${reduced}${unit} et +15s de repos pour relancer`
              );
            }

            return next;
          }),
        };
      }),
    };
  });

  return {
    updatedPrograms,
    updatedPersonalRecords: nextPRs,
    personalRecordsHit: prHits,
    nextAdjustmentsSummary: summary,
  };
}

/**
 * Calcule la série active (streak) en jours consécutifs d'entraînement ou défi validé.
 */
export function computeStreakDays(history: CompletedWorkout[]): number {
  if (history.length === 0) return 0;
  const uniqueDates = new Set(history.map((w) => w.date.slice(0, 10)));
  const sorted = Array.from(uniqueDates).sort().reverse();

  const today = new Date();
  const toIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const todayStr = toIso(today);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayStr = toIso(yesterday);

  if (!uniqueDates.has(todayStr) && !uniqueDates.has(yesterdayStr)) {
    return 0;
  }

  let streak = 0;
  const cursor = new Date(uniqueDates.has(todayStr) ? today : yesterday);
  while (uniqueDates.has(toIso(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return Math.max(streak, sorted.length > 0 && (uniqueDates.has(todayStr) || uniqueDates.has(yesterdayStr)) ? streak : 0);
}

/**
 * Génère des conseils coach personnalisés selon le profil.
 */
export function getDailyCoachTips(data: AppData): string[] {
  const tips: string[] = [];
  const { profile, workoutHistory } = data;

  if (profile.recovery.sleepHours === 'under_6h') {
    tips.push('Sommeil court détecté : vise 20 min de coucher plus tôt ce soir, c’est pendant le sommeil que le muscle se construit.');
  }
  if (profile.recovery.stressLevel === 'high') {
    tips.push('Période chargée : mieux vaut une séance propre à 80 % que zéro séance. Privilégie la respiration lente entre les séries.');
  }
  if (profile.sittingHoursPerDay === 'over_7h') {
    tips.push('Beaucoup de temps assis : pense à serrer tes omoplates 5 secondes toutes les 2 heures et à bien respirer debout.');
  }
  if (profile.silentMode) {
    tips.push('En mode silencieux, joue sur le tempo (3s descente lente) : tension musculaire maximale sans aucun bruit.');
  }
  if (profile.sensitiveJoints.includes('wrists')) {
    tips.push('Poignets sensibles : garde les poignets alignés (poings ou support incliné) et stoppe dès la moindre gêne aiguë.');
  }
  if (workoutHistory.length < 4) {
    tips.push('Les 2 premières semaines installent l’habitude : régularité > perfection. Chaque séance compte !');
  } else {
    tips.push('Les transformations physiques durables se jouent sur 6 à 12 mois : compare-toi surtout à toi d’il y a 30 jours.');
  }

  return tips;
}

export interface PhotoMilestoneStatus {
  id: string;
  label: string;
  daysTarget: number;
  isDue: boolean;
  isCompleted: boolean;
  daysRemaining: number;
}

export function getPhotoMilestones(data: AppData): PhotoMilestoneStatus[] {
  const baseline = data.bodyTracking.photoBaselineDate;
  const defs = [
    { id: 'd30', label: 'J+30 (1 mois)', daysTarget: 30 },
    { id: 'm3', label: '3 mois', daysTarget: 90 },
    { id: 'm6', label: '6 mois', daysTarget: 180 },
    { id: 'y1', label: '1 an', daysTarget: 365 },
    { id: 'y2', label: '2 ans', daysTarget: 730 },
  ];

  const todayMs = Date.parse(getTodayDateString());
  const baseMs = baseline ? Date.parse(baseline) : null;
  const elapsedDays = baseMs && Number.isFinite(baseMs)
    ? Math.max(0, Math.floor((todayMs - baseMs) / 86_400_000))
    : 0;

  return defs.map((d) => {
    const isCompleted = data.bodyTracking.photoMilestonesCompleted.includes(d.id);
    const isDue = Boolean(baseline) && elapsedDays >= d.daysTarget && !isCompleted;
    return {
      ...d,
      isDue,
      isCompleted,
      daysRemaining: Math.max(0, d.daysTarget - elapsedDays),
    };
  });
}

export function isMonthlyBenchmarkDue(data: AppData): { due: boolean; daysSinceLast: number } {
  const last = data.benchmarksHistory[data.benchmarksHistory.length - 1];
  if (!last) return { due: true, daysSinceLast: 999 };
  const lastMs = Date.parse(last.date);
  const todayMs = Date.parse(getTodayDateString());
  const days = Math.max(0, Math.floor((todayMs - lastMs) / 86_400_000));
  return { due: days >= 30, daysSinceLast: days };
}
