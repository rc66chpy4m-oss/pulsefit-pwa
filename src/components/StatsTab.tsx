import React, { useMemo, useState } from 'react';
import { Activity, Camera, Check, HeartPulse, History, Scale, TrendingUp, Trophy } from 'lucide-react';
import { getPhotoMilestones } from '../engine/progression';
import { cx } from '../lib/cx';
import { formatShortDate, localDayOfIso, toLocalDateKey } from '../lib/dates';
import { parseHealthImport } from '../services/appleHealth';
import { AppData, BenchmarkEntry, CompletedWorkout, HealthMetricEntry, getTodayDateString } from '../types';
import { Button, IconButton } from '../ui/Button';
import { ColumnChart, LineChart } from '../ui/Charts';
import { NumberField } from '../ui/Controls';
import { Badge, Card, EmptyState, PageHeader, Stat } from '../ui/Layout';
import { Sheet } from '../ui/Sheet';

interface StatsTabProps {
  data: AppData;
  initialOpenBenchmark?: boolean;
  /** Max tests counted by the camera */
  onOpenCamera: () => void;
  onResendToHealth: (workout: CompletedWorkout) => void;
  onAddWeight: (weightKg: number) => void;
  onAddBenchmark: (entry: BenchmarkEntry) => void;
  onCompletePhotoMilestone: (id: string) => void;
  onSetPhotoBaselineToday: () => void;
  onImportHealthMetrics: (entries: HealthMetricEntry[]) => void;
}

function percentDelta(start: number, current: number): string {
  if (start <= 0) return current > 0 ? '+∞' : '0 %';
  const delta = Math.round(((current - start) / start) * 100);
  return `${delta > 0 ? '+' : ''}${delta} %`;
}

export const StatsTab: React.FC<StatsTabProps> = ({
  data,
  initialOpenBenchmark = false,
  onOpenCamera,
  onResendToHealth,
  onAddWeight,
  onAddBenchmark,
  onCompletePhotoMilestone,
  onSetPhotoBaselineToday,
  onImportHealthMetrics,
}) => {
  const [showBenchmark, setShowBenchmark] = useState(initialOpenBenchmark);

  const firstBm = data.benchmarksHistory[0];
  const lastBm = data.benchmarksHistory[data.benchmarksHistory.length - 1];

  const totals = useMemo(
    () => ({
      reps: data.workoutHistory.reduce((sum, w) => sum + w.totalReps, 0),
      minutes: data.workoutHistory.reduce((sum, w) => sum + w.durationMinutes, 0),
    }),
    [data.workoutHistory]
  );

  const volume = useMemo(
    () =>
      data.workoutHistory
        .slice(0, 10)
        .reverse()
        .map((w) => ({ key: w.id, label: formatShortDate(w.date), value: w.totalReps })),
    [data.workoutHistory]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Statistiques"
        trailing={
          <Button size="sm" variant="tinted" icon={TrendingUp} onClick={() => setShowBenchmark(true)}>
            Tester mes max
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-2.5 md:gap-5">
        <Stat value={data.workoutHistory.length} label="Séances" />
        <Stat value={totals.reps.toLocaleString('fr-FR')} label="Reps totales" />
        <Stat value={totals.minutes.toLocaleString('fr-FR')} label="Minutes" />
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <div className="space-y-5">
          <Card title="Volume par séance (10 dernières)" icon={Activity}>
            {volume.length === 0 ? (
              <EmptyState icon={Activity} title="Pas encore de séance">
                Termine ta première séance pour voir apparaître ta courbe de volume.
              </EmptyState>
            ) : (
              <ColumnChart
                caption="Répétitions par séance"
                points={volume}
                format={(value) => `${value} reps`}
              />
            )}
          </Card>

          {firstBm && lastBm && (
            <Card
              title="Progression des max vs Jour 1"
              icon={Trophy}
              trailing={
                <span className="tnum shrink-0 text-sub text-ink-2">{data.benchmarksHistory.length} bilan(s)</span>
              }
            >
              <ul className="divide-hairline">
                {(
                  [
                    ['Pompes max', firstBm.pushupsMax, lastBm.pushupsMax, ''],
                    ['Squats max', firstBm.squatsMax, lastBm.squatsMax, ''],
                    ['Planche max', firstBm.plankMaxSec, lastBm.plankMaxSec, 's'],
                  ] as const
                ).map(([label, start, current, unit]) => (
                  <li key={label} className="flex min-h-[48px] items-center justify-between gap-3">
                    <span className="text-body text-ink">{label}</span>
                    <span className="tnum flex items-center gap-2.5 text-body text-ink-2">
                      <span>
                        {start}
                        {unit} → <strong className="font-semibold text-ink">{current}{unit}</strong>
                      </span>
                      <Badge tone={current > start ? 'ok' : 'neutral'} className="min-w-[52px] justify-center">
                        {percentDelta(start, current)}
                      </Badge>
                    </span>
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="tinted" icon={Camera} block className="mt-3" onClick={onOpenCamera}>
                Test Max avec la caméra IA
              </Button>
            </Card>
          )}

          <HealthCard data={data} onImport={onImportHealthMetrics} />
        </div>

        <div className="space-y-5">
          <AttendanceCard data={data} />
          <HistoryCard data={data} onResend={onResendToHealth} />
          <WeightCard data={data} onAddWeight={onAddWeight} />
          <PhotoCard data={data} onStart={onSetPhotoBaselineToday} onComplete={onCompletePhotoMilestone} />
        </div>
      </div>

      <BenchmarkSheet
        open={showBenchmark}
        last={lastBm}
        onClose={() => setShowBenchmark(false)}
        onSave={(entry) => {
          onAddBenchmark(entry);
          setShowBenchmark(false);
        }}
      />
    </div>
  );
};

/* ---------- Attendance ---------- */

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const AttendanceCard: React.FC<{ data: AppData }> = ({ data }) => {
  const { days, offset, doneCount } = useMemo(() => {
    const done = new Set(data.workoutHistory.map((w) => localDayOfIso(w.date)));
    const today = new Date();
    const list = Array.from({ length: 28 }, (_, i) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27 + i);
      const key = toLocalDateKey(date);
      return { key, date, done: done.has(key), isToday: i === 27 };
    });
    return {
      days: list,
      offset: (list[0].date.getDay() + 6) % 7,
      doneCount: list.filter((day) => day.done).length,
    };
  }, [data.workoutHistory]);

  return (
    <Card
      title="Assiduité (28 derniers jours)"
      trailing={<span className="tnum shrink-0 text-sub text-ink-2">{doneCount} j actifs</span>}
    >
      <div aria-hidden className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-cap font-medium text-ink-3">
        {WEEKDAYS.map((day, i) => (
          <span key={i}>{day}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {days.map((day, i) => (
          <li
            key={day.key}
            aria-label={`${day.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${day.done ? 'séance faite' : 'pas de séance'}`}
            style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
            className={cx(
              'tnum flex h-9 items-center justify-center rounded-chip text-sub font-medium',
              day.done ? 'bg-ok text-ok-on' : 'bg-raised text-ink-3',
              day.isToday && 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
            )}
          >
            {day.date.getDate()}
          </li>
        ))}
      </ol>
    </Card>
  );
};

/* ---------- Past workouts ---------- */

const HistoryCard: React.FC<{ data: AppData; onResend: (workout: CompletedWorkout) => void }> = ({ data, onResend }) => {
  const [shown, setShown] = useState(5);
  if (data.workoutHistory.length === 0) return null;
  return (
    <Card title="Historique des séances" icon={History}>
      <ul className="divide-hairline">
        {data.workoutHistory.slice(0, shown).map((workout) => (
          <li key={workout.id} className="flex min-h-[60px] items-center justify-between gap-3 py-1.5">
            <span className="min-w-0">
              <span className="block truncate text-body font-medium text-ink">{workout.sessionTitle}</span>
              <span className="tnum block text-sub text-ink-2">
                {formatShortDate(workout.date)} · {workout.durationMinutes} min · {workout.totalReps} reps
                {workout.healthSynced ? ' · Apple Santé ✓' : ''}
              </span>
            </span>
            <IconButton icon={HeartPulse} label={`Renvoyer vers Apple Santé : ${workout.sessionTitle}, ${formatShortDate(workout.date)}`} onClick={() => onResend(workout)} />
          </li>
        ))}
      </ul>
      {data.workoutHistory.length > shown && (
        <Button variant="plain" size="sm" block onClick={() => setShown((n) => n + 10)}>
          Voir plus
        </Button>
      )}
    </Card>
  );
};

/* ---------- Weight ---------- */

const WeightCard: React.FC<{ data: AppData; onAddWeight: (weightKg: number) => void }> = ({ data, onAddWeight }) => {
  const [weight, setWeight] = useState(data.profile.weightKg);

  const chart = useMemo(() => {
    const history = data.bodyTracking.weightHistory.slice(-12);
    if (history.length < 2) return null;
    const times = history.map((entry) => Date.parse(entry.date));
    const start = times[0];
    const span = times[times.length - 1] - start;
    return {
      points: history.map((entry, i) => ({
        key: `${entry.date}-${i}`,
        label: formatShortDate(entry.date),
        value: entry.weightKg,
      })),
      positions: times.map((time, i) => (span > 0 ? (time - start) / span : i / (history.length - 1))),
    };
  }, [data.bodyTracking.weightHistory]);

  return (
    <Card title="Évolution du poids (optionnel)" icon={Scale}>
      {chart && (
        <div className="mb-4">
          <LineChart
            caption="Poids dans le temps"
            points={chart.points}
            positions={chart.positions}
            format={(value) => `${value.toLocaleString('fr-FR')} kg`}
          />
        </div>
      )}
      <div className="flex gap-2">
        <NumberField
          ariaLabel="Poids en kilogrammes"
          min={30}
          max={220}
          step={0.1}
          value={weight}
          onCommit={setWeight}
          className="min-w-0 flex-1"
        />
        <Button onClick={() => onAddWeight(weight)}>Noter (kg)</Button>
      </div>
    </Card>
  );
};

/* ---------- Photo milestones ---------- */

const PhotoCard: React.FC<{ data: AppData; onStart: () => void; onComplete: (id: string) => void }> = ({
  data,
  onStart,
  onComplete,
}) => {
  const baseline = data.bodyTracking.photoBaselineDate;
  return (
    <Card title="Jalons Photo (privé hors-app)" icon={Camera}>
      {baseline ? (
        <>
          <p className="mb-1 text-sub text-ink-2">
            Date de référence : <strong className="font-semibold text-ink">{formatShortDate(baseline)}</strong>
          </p>
          <ul className="divide-hairline">
            {getPhotoMilestones(data).map((milestone) => (
              <li key={milestone.id} className="flex min-h-[48px] items-center justify-between gap-3">
                <span className="text-body text-ink">{milestone.label}</span>
                {milestone.isCompleted ? (
                  <span className="flex items-center gap-1 text-sub font-semibold text-ok-ink">
                    <Check aria-hidden className="h-4 w-4" strokeWidth={3} /> Fait
                  </span>
                ) : milestone.isDue ? (
                  <Button size="sm" variant="tinted" onClick={() => onComplete(milestone.id)}>
                    Marquer fait
                  </Button>
                ) : (
                  <span className="tnum text-sub text-ink-2">Dans {milestone.daysRemaining} j</span>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="text-body text-ink-2">
            Prends une photo dans la galerie privée de ton téléphone et touche « Démarrer aujourd’hui » pour activer
            tes rappels à J+30, 3 mois, 6 mois, 1 an et 2 ans.
          </p>
          <Button size="sm" className="mt-3" onClick={onStart}>
            Démarrer aujourd’hui
          </Button>
        </>
      )}
    </Card>
  );
};

/* ---------- Apple Health ---------- */

const HealthCard: React.FC<{ data: AppData; onImport: (entries: HealthMetricEntry[]) => void }> = ({
  data,
  onImport,
}) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const result = parseHealthImport(text);
    setError(result.error);
    if (result.error) return;
    setText('');
    setOpen(false);
    onImport(result.entries);
  };

  return (
    <Card title="Données Apple Santé" icon={HeartPulse}>
      {data.healthMetrics.length === 0 ? (
        <p className="text-body text-ink-2">
          Aucune donnée importée. Tu peux coller un JSON ou utiliser un lien Raccourci iOS (?healthImport=…).
        </p>
      ) : (
        <ul className="divide-hairline">
          {data.healthMetrics.slice(0, 5).map((metric) => (
            <li key={metric.id} className="tnum flex min-h-[46px] flex-wrap items-center justify-between gap-x-3 py-2">
              <span className="text-body font-medium text-ink">{formatShortDate(metric.date)}</span>
              <span className="flex flex-wrap gap-x-3 text-sub text-ink-2">
                {metric.steps !== undefined && <span>{metric.steps.toLocaleString('fr-FR')} pas</span>}
                {metric.restingHeartRate !== undefined && <span>FC {metric.restingHeartRate} bpm</span>}
                {metric.activeCalories !== undefined && <span>{metric.activeCalories} kcal</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div className="anim-view mt-4 space-y-2">
          <textarea
            rows={3}
            aria-label="Données Santé au format JSON"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder='{"date":"2026-12-31","steps":9200,"restingHeartRate":58,"activeCalories":410}'
            className="field py-3"
          />
          {error && (
            <p role="alert" className="text-sub text-danger-ink">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button onClick={() => setOpen(false)}>Annuler</Button>
            <Button variant="primary" className="flex-1" onClick={submit}>
              Valider l’import Santé
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" className="mt-3" onClick={() => setOpen(true)}>
          Importer / Coller
        </Button>
      )}
    </Card>
  );
};

/* ---------- Benchmark sheet ---------- */

const BenchmarkSheet: React.FC<{
  open: boolean;
  last: BenchmarkEntry | undefined;
  onClose: () => void;
  onSave: (entry: BenchmarkEntry) => void;
}> = ({ open, last, onClose, onSave }) => {
  const [pushups, setPushups] = useState(last?.pushupsMax ?? 10);
  const [squats, setSquats] = useState(last?.squatsMax ?? 20);
  const [plank, setPlank] = useState(last?.plankMaxSec ?? 45);
  const [pullups, setPullups] = useState(last?.pullupsMax === null ? '' : String(last?.pullupsMax ?? 0));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Bilan des max"
      eyebrow={formatShortDate(getTodayDateString())}
      title="Bilan des max"
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() =>
            onSave({
              date: getTodayDateString(),
              pushupsMax: pushups,
              pushupsVariant: last?.pushupsVariant ?? 'standard',
              squatsMax: squats,
              plankMaxSec: plank,
              pullupsMax: pullups.trim() === '' ? null : Math.max(0, Number(pullups) || 0),
              customExercises: last?.customExercises ?? [],
            })
          }
        >
          Enregistrer ce bilan
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <NumberField label="Pompes max" min={0} value={pushups} onCommit={setPushups} />
        <NumberField label="Squats max" min={0} value={squats} onCommit={setSquats} />
        <NumberField label="Planche (sec)" min={0} value={plank} onCommit={setPlank} />
        <label className="block">
          <span className="mb-1.5 block text-sub font-medium text-ink-2">Tractions max</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={pullups}
            onChange={(event) => setPullups(event.target.value)}
            className="field tnum text-center font-semibold"
          />
        </label>
      </div>
      <p className="mt-3 text-sub text-ink-2">Laisse « Tractions » vide si tu n’as pas de barre.</p>
    </Sheet>
  );
};
