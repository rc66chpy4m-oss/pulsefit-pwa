import React from 'react';
import { Camera, Check, ChevronRight, Dumbbell, Flame, Play, Plus, TrendingUp, VolumeX } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getExerciseById } from '../data/exercises';
import {
  computeStreakDays,
  getDailyCoachTips,
  getPhotoMilestones,
  isMonthlyBenchmarkDue,
} from '../engine/progression';
import { challengeExerciseId } from '../engine/maxTest';
import { sessionMinutes } from '../engine/timing';
import { ActiveWorkoutSnapshot } from '../services/activeWorkoutStore';
import { AppData, DAY_LABELS, WorkoutSession, getTodayDayOfWeek } from '../types';
import { Button } from '../ui/Button';
import { Badge, Card, EmptyState, Notice, PageHeader, ProgressBar } from '../ui/Layout';

interface TodayTabProps {
  data: AppData;
  pausedWorkout: ActiveWorkoutSnapshot | null;
  onResumeWorkout: () => void;
  onDiscardWorkout: () => void;
  onStartSession: (programId: string, session: WorkoutSession, camera?: boolean) => void;
  onIncrementDailyChallenge: (delta: number) => void;
  /** Camera outside a workout: choice of a max test, or straight to the daily challenge */
  onOpenCamera: (start: 'menu' | 'challenge') => void;
  onOpenStatsTab: (openBenchmark?: boolean) => void;
  onOpenProgramsTab: () => void;
}

const Reminder: React.FC<{ icon: LucideIcon; title: string; text: string; onClick: () => void }> = ({
  icon: Icon,
  title,
  text,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="press press-soft hairline flex w-full items-center gap-3.5 rounded-card bg-surface p-4 text-left shadow-card"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent-ink">
      <Icon aria-hidden className="h-5 w-5" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-body font-semibold text-ink">{title}</span>
      <span className="block text-sub text-ink-2">{text}</span>
    </span>
    <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-ink-3" />
  </button>
);

export const TodayTab: React.FC<TodayTabProps> = ({
  data,
  pausedWorkout,
  onResumeWorkout,
  onDiscardWorkout,
  onStartSession,
  onIncrementDailyChallenge,
  onOpenCamera,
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
    activeProgram?.sessions.find((s) => s.dayOfWeek === todayDay) ?? activeProgram?.sessions[0] ?? null;
  const isRestDayToday = Boolean(
    activeProgram && !activeProgram.sessions.some((s) => s.dayOfWeek === todayDay)
  );
  const todayOtherSports = data.profile.otherSports.filter((sp) => sp.days.includes(todayDay));

  const countPhase = (phase: 'warmup' | 'main' | 'cooldown') =>
    todaySession?.exercises.filter((e) => e.phase === phase).length ?? 0;
  const mainCount = countPhase('main');

  const { todayCount, targetRepsChallenge, challengeExercise } = data.dailyGoals;
  const challengeDone = todayCount >= targetRepsChallenge;

  const pausedSets = pausedWorkout?.items.reduce((sum, item) => sum + item.logs.length, 0) ?? 0;
  const pausedTotal = pausedWorkout?.items.reduce((sum, item) => sum + item.sets, 0) ?? 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={DAY_LABELS[todayDay].full}
        title={data.profile.name ? `Salut ${data.profile.name}` : 'Prêt pour ta séance'}
        trailing={
          <span
            className="tnum mb-1 flex items-center gap-1.5 text-body font-semibold text-ink"
            aria-label={`Série en cours : ${streak} jour(s)`}
          >
            <Flame aria-hidden className={streak > 0 ? 'h-5 w-5 fill-warn text-warn' : 'h-5 w-5 text-ink-3'} />
            {streak} j
          </span>
        }
      />

      {pausedWorkout && (
        <Card className="anim-pop">
          <p className="text-sub font-semibold text-accent-ink">Séance en pause</p>
          <p className="mt-0.5 text-title3 text-ink">{pausedWorkout.session.title}</p>
          <p className="tnum mt-0.5 text-sub text-ink-2">
            {pausedWorkout.completed
              ? 'Terminée, il reste à l’enregistrer.'
              : `${pausedSets} série(s) validée(s) sur ${pausedTotal}`}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="primary" icon={Play} fillIcon className="flex-1" onClick={onResumeWorkout}>
              Reprendre
            </Button>
            <Button onClick={onDiscardWorkout}>Abandonner</Button>
          </div>
        </Card>
      )}

      {monthlyCheck.due && (
        <Reminder
          icon={TrendingUp}
          title="Bilan mensuel des max disponible"
          text={`${monthlyCheck.daysSinceLast} jours depuis ton dernier test — mesure ta progression !`}
          onClick={() => onOpenStatsTab(true)}
        />
      )}
      {dueMilestone && (
        <Reminder
          icon={Camera}
          title={`Jalon Photo atteint : ${dueMilestone.label}`}
          text="Prends une photo privée sur ton téléphone pour voir ta transformation !"
          onClick={() => onOpenStatsTab(false)}
        />
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        {todaySession && activeProgram ? (
          <Card className="sm:p-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="accent">{isRestDayToday ? 'Prochaine séance' : 'Séance du jour'}</Badge>
              {data.profile.silentMode && <Badge icon={VolumeX}>Silencieux</Badge>}
            </div>

            <h2 className="mt-3 text-title2 text-ink sm:text-title1">{todaySession.title}</h2>
            <p className="mt-1 text-body text-ink-2">{todaySession.focusLabel}</p>

            {todayOtherSports.length > 0 && (
              <Notice tone="warn" className="mt-4">
                Autre sport prévu aujourd’hui : <strong>{todayOtherSports.map((s) => s.name).join(', ')}</strong> —
                écoute ton énergie.
              </Notice>
            )}

            <dl className="mt-5 flex gap-6">
              {(
                [
                  [`~${sessionMinutes(todaySession.exercises, data.profile)}`, 'minutes'],
                  [countPhase('warmup'), 'Échauffement'],
                  [mainCount, 'Corps séance'],
                  [countPhase('cooldown'), 'Retour calme'],
                ] as const
              ).map(([value, label]) => (
                <div key={label} className="flex flex-col-reverse">
                  <dt className="text-cap text-ink-2">{label}</dt>
                  <dd className="tnum text-title2 text-ink">{value}</dd>
                </div>
              ))}
            </dl>

            <ul className="divide-hairline hairline-t mt-5">
              {todaySession.exercises
                .filter((e) => e.phase === 'main')
                .slice(0, 4)
                .map((pe) => {
                  const def = getExerciseById(pe.exerciseId);
                  return (
                    <li key={pe.id} className="flex min-h-[46px] items-center justify-between gap-3">
                      <span className="truncate text-body text-ink">{def?.name ?? pe.exerciseId}</span>
                      <span className="tnum shrink-0 text-body text-ink-2">
                        {pe.sets} × {pe.targetValue}
                        {def?.isTimed ? 's' : ''}
                      </span>
                    </li>
                  );
                })}
            </ul>
            {mainCount > 4 && (
              <Button variant="plain" size="sm" block onClick={onOpenProgramsTab}>
                + {mainCount - 4} autres exercices · Voir le programme
              </Button>
            )}

            <Button
              variant={pausedWorkout ? 'tinted' : 'primary'}
              size="lg"
              block
              icon={Play}
              fillIcon
              className="mt-4"
              onClick={() => onStartSession(activeProgram.id, todaySession)}
            >
              Lancer la séance
            </Button>
            <Button size="lg" block icon={Camera} className="mt-2" onClick={() => onStartSession(activeProgram.id, todaySession, true)}>
              Lancer l’entraînement en mode Caméra IA
            </Button>
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon={Dumbbell}
              title="Aucun programme actif"
              action={
                <Button variant="primary" onClick={onOpenProgramsTab}>
                  Générer mon programme
                </Button>
              }
            />
          </Card>
        )}

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
          <Card
            title="Objectif du jour"
            trailing={
              challengeDone && (
                <span className="anim-pop flex h-6 w-6 items-center justify-center rounded-full bg-ok text-ok-on">
                  <Check aria-label="Objectif atteint" className="h-4 w-4" strokeWidth={3} />
                </span>
              )
            }
          >
            <p className="tnum text-ink">
              <span className="text-title1">{todayCount}</span>
              <span className="text-body text-ink-2">
                {' '}
                / {targetRepsChallenge} {challengeExercise}
              </span>
            </p>
            <ProgressBar
              className="mb-4 mt-3"
              label={`Objectif du jour : ${challengeExercise}`}
              value={todayCount / Math.max(1, targetRepsChallenge)}
              tone={challengeDone ? 'ok' : 'accent'}
            />
            <div className="grid grid-cols-3 gap-2">
              {[5, 10, 20].map((inc) => (
                <Button
                  key={inc}
                  size="sm"
                  icon={Plus}
                  className="tnum"
                  aria-label={`Ajouter ${inc} ${challengeExercise}`}
                  onClick={() => onIncrementDailyChallenge(inc)}
                >
                  {inc}
                </Button>
              ))}
            </div>
            {challengeExerciseId(data) && (
              <Button size="sm" variant="tinted" icon={Camera} block className="mt-2" onClick={() => onOpenCamera('challenge')}>
                Compter à la caméra IA
              </Button>
            )}
          </Card>

          <Card title="Caméra libre" icon={Camera}>
            <p className="text-body text-ink-2">
              Teste ton max de pompes, tractions, squats, dips ou gainage : la caméra compte et corrige ta posture.
            </p>
            <Button size="sm" block className="mt-3" onClick={() => onOpenCamera('menu')}>
              Faire un Test Max
            </Button>
          </Card>

          {tips.length > 0 && (
            <Card title="Conseil coach personnalisé">
              <p className="text-body text-ink-2">{tips[0]}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
