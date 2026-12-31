import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Camera,
  CheckCircle2,
  HeartPulse,
  Plus,
  Scale,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { getPhotoMilestones } from '../engine/progression';
import { parseHealthImport } from '../services/appleHealth';
import {
  AppData,
  BenchmarkEntry,
  HealthMetricEntry,
  getTodayDateString,
} from '../types';

interface StatsTabProps {
  data: AppData;
  initialOpenBenchmark?: boolean;
  onAddWeight: (weightKg: number) => void;
  onAddBenchmark: (entry: BenchmarkEntry) => void;
  onCompletePhotoMilestone: (id: string) => void;
  onSetPhotoBaselineToday: () => void;
  onImportHealthMetrics: (entries: HealthMetricEntry[]) => void;
}

export const StatsTab: React.FC<StatsTabProps> = ({
  data,
  initialOpenBenchmark = false,
  onAddWeight,
  onAddBenchmark,
  onCompletePhotoMilestone,
  onSetPhotoBaselineToday,
  onImportHealthMetrics,
}) => {
  const [weightInput, setWeightInput] = useState(String(data.profile.weightKg));
  const [showBenchmarkModal, setShowBenchmarkModal] = useState(initialOpenBenchmark);
  const [showHealthImport, setShowHealthImport] = useState(false);
  const [healthText, setHealthText] = useState('');
  const [healthError, setHealthError] = useState<string | null>(null);

  const lastBm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
  const firstBm = data.benchmarksHistory[0];

  const [bmPush, setBmPush] = useState(lastBm?.pushupsMax ?? 10);
  const [bmSquat, setBmSquat] = useState(lastBm?.squatsMax ?? 20);
  const [bmPlank, setBmPlank] = useState(lastBm?.plankMaxSec ?? 45);
  const [bmPull, setBmPull] = useState<string>(
    lastBm?.pullupsMax === null ? '' : String(lastBm?.pullupsMax ?? 0)
  );

  useEffect(() => {
    if (!showBenchmarkModal || typeof document === 'undefined') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [showBenchmarkModal]);

  const totalWorkouts = data.workoutHistory.length;
  const totalRepsAllTime = data.workoutHistory.reduce((acc, w) => acc + w.totalReps, 0);
  const totalMinutes = data.workoutHistory.reduce((acc, w) => acc + w.durationMinutes, 0);
  const milestones = getPhotoMilestones(data);

  const recentVolume = useMemo(
    () => [...data.workoutHistory].slice(0, 10).reverse(),
    [data.workoutHistory]
  );
  const maxVolume = Math.max(1, ...recentVolume.map((w) => w.totalReps));

  const weightHist = data.bodyTracking.weightHistory.slice(-12);
  const weightMin = Math.min(...weightHist.map((w) => w.weightKg)) - 1;
  const weightMax = Math.max(...weightHist.map((w) => w.weightKg)) + 1;

  const pctDelta = (start: number, current: number) => {
    if (start <= 0) return current > 0 ? '+∞' : '0 %';
    const d = Math.round(((current - start) / start) * 100);
    return `${d >= 0 ? '+' : ''}${d} %`;
  };

  // Last 28 days calendar grid
  const calendarDays = useMemo(() => {
    const doneDates = new Set(data.workoutHistory.map((w) => w.date.slice(0, 10)));
    const arr: Array<{ date: string; label: string; done: boolean }> = [];
    const today = new Date();
    for (let i = 27; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      arr.push({ date: iso, label: String(d.getDate()), done: doneDates.has(iso) });
    }
    return arr;
  }, [data.workoutHistory]);

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Statistiques</h1>
        <button
          type="button"
          onClick={() => setShowBenchmarkModal(true)}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500/20 px-3 text-xs font-bold text-cyan-200"
        >
          <TrendingUp className="h-4 w-4" />
          Tester mes max
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-700/70 bg-[#161925] p-3 text-center">
          <p className="text-xl font-extrabold text-white">{totalWorkouts}</p>
          <p className="text-[11px] text-slate-400">Séances</p>
        </div>
        <div className="rounded-2xl border border-slate-700/70 bg-[#161925] p-3 text-center">
          <p className="text-xl font-extrabold text-cyan-300">{totalRepsAllTime}</p>
          <p className="text-[11px] text-slate-400">Reps totales</p>
        </div>
        <div className="rounded-2xl border border-slate-700/70 bg-[#161925] p-3 text-center">
          <p className="text-xl font-extrabold text-emerald-300">{totalMinutes}</p>
          <p className="text-[11px] text-slate-400">Minutes</p>
        </div>
      </div>

      {/* Benchmarks Evolution vs Day 1 */}
      {firstBm && lastBm && (
        <div className="rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" />
              Progression des max vs Jour 1
            </h2>
            <span className="text-[11px] text-slate-400">
              {data.benchmarksHistory.length} bilan(s)
            </span>
          </div>
          <div className="space-y-2.5">
            {[
              { label: 'Pompes max', start: firstBm.pushupsMax, cur: lastBm.pushupsMax, unit: '' },
              { label: 'Squats max', start: firstBm.squatsMax, cur: lastBm.squatsMax, unit: '' },
              { label: 'Planche max', start: firstBm.plankMaxSec, cur: lastBm.plankMaxSec, unit: 's' },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between rounded-xl bg-[#0f111a] px-3 py-2.5 text-sm"
              >
                <span className="text-slate-300">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    {row.start}{row.unit} → <strong className="text-white">{row.cur}{row.unit}</strong>
                  </span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    {pctDelta(row.start, row.cur)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Volume Bar Chart (SVG) */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          <Activity className="h-4 w-4 text-cyan-400" />
          Volume par séance (10 dernières)
        </h2>
        {recentVolume.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            Termine ta première séance pour voir apparaître ta courbe de volume.
          </p>
        ) : (
          <svg viewBox="0 0 320 120" className="h-auto w-full">
            {recentVolume.map((w, idx) => {
              const barW = Math.min(26, 260 / recentVolume.length - 6);
              const step = 280 / recentVolume.length;
              const x = 20 + idx * step + (step - barW) / 2;
              const h = Math.max(8, (w.totalReps / maxVolume) * 82);
              const y = 96 - h;
              return (
                <g key={w.id}>
                  <rect x={x} y={y} width={barW} height={h} rx={5} fill="#22d3ee" />
                  <text
                    x={x + barW / 2}
                    y={y - 4}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="9"
                  >
                    {w.totalReps}
                  </text>
                  <text
                    x={x + barW / 2}
                    y="112"
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="8"
                  >
                    {w.date.slice(5, 10)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Weight Tracking */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
          <Scale className="h-4 w-4 text-sky-400" />
          Évolution du poids (optionnel)
        </h2>
        {weightHist.length >= 2 && (
          <svg viewBox="0 0 320 90" className="mb-3 h-auto w-full">
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={weightHist
                .map((entry, idx) => {
                  const x = 20 + (idx / Math.max(1, weightHist.length - 1)) * 280;
                  const y =
                    74 - ((entry.weightKg - weightMin) / Math.max(1, weightMax - weightMin)) * 58;
                  return `${x},${y}`;
                })
                .join(' ')}
            />
            {weightHist.map((entry, idx) => {
              const x = 20 + (idx / Math.max(1, weightHist.length - 1)) * 280;
              const y =
                74 - ((entry.weightKg - weightMin) / Math.max(1, weightMax - weightMin)) * 58;
              return <circle key={entry.date + idx} cx={x} cy={y} r="3.5" fill="#22d3ee" />;
            })}
          </svg>
        )}
        <div className="flex gap-2">
          <input
            type="number"
            step="0.1"
            min="30"
            max="220"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-sm font-semibold text-white"
          />
          <button
            type="button"
            onClick={() => {
              const val = Number(weightInput);
              if (Number.isFinite(val) && val >= 30 && val <= 220) {
                onAddWeight(val);
              }
            }}
            className="flex min-h-[44px] items-center gap-1 rounded-xl bg-sky-500 px-4 text-xs font-extrabold text-slate-950"
          >
            <Plus className="h-4 w-4" /> Noter (kg)
          </button>
        </div>
      </div>

      {/* 28-day History Calendar */}
      <div className="rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="mb-3 text-sm font-bold text-white">Assiduité (28 derniers jours)</h2>
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((c) => (
            <div
              key={c.date}
              title={c.date}
              className={`flex h-9 items-center justify-center rounded-lg text-xs font-bold ${
                c.done
                  ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-[#0f111a] text-slate-600'
              }`}
            >
              {c.label}
            </div>
          ))}
        </div>
      </div>

      {/* Photo Milestones (off-app private) */}
      <div className="rounded-3xl border border-emerald-500/25 bg-[#161925] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Camera className="h-4 w-4 text-emerald-400" />
            Jalons Photo (privé hors-app)
          </h2>
          {!data.bodyTracking.photoBaselineDate && (
            <button
              type="button"
              onClick={onSetPhotoBaselineToday}
              className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300"
            >
              Démarrer aujourd’hui
            </button>
          )}
        </div>
        {data.bodyTracking.photoBaselineDate ? (
          <div className="space-y-2">
            <p className="text-xs text-slate-400">
              Date de référence : <strong className="text-slate-200">{data.bodyTracking.photoBaselineDate}</strong>
            </p>
            {milestones.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl bg-[#0f111a] px-3 py-2.5 text-xs"
              >
                <span className="font-semibold text-slate-200">{m.label}</span>
                {m.isCompleted ? (
                  <span className="flex items-center gap-1 font-bold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Fait
                  </span>
                ) : m.isDue ? (
                  <button
                    type="button"
                    onClick={() => onCompletePhotoMilestone(m.id)}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 font-bold text-slate-950"
                  >
                    Marquer fait
                  </button>
                ) : (
                  <span className="text-slate-500">Dans {m.daysRemaining} j</span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-slate-400">
            Prends une photo dans la galerie privée de ton téléphone et clique « Démarrer aujourd’hui » pour activer tes rappels à J+30, 3 mois, 6 mois, 1 an et 2 ans.
          </p>
        )}
      </div>

      {/* Apple Health Metrics */}
      <div className="rounded-3xl border border-rose-500/25 bg-[#161925] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <HeartPulse className="h-4 w-4 text-rose-400" />
            Données Apple Santé
          </h2>
          <button
            type="button"
            onClick={() => setShowHealthImport((v) => !v)}
            className="rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200"
          >
            Importer / Coller
          </button>
        </div>

        {showHealthImport && (
          <div className="mb-3 space-y-2 rounded-2xl bg-[#0f111a] p-3">
            <textarea
              rows={3}
              value={healthText}
              onChange={(e) => setHealthText(e.target.value)}
              placeholder='{"date":"2026-12-31","steps":9200,"restingHeartRate":58,"activeCalories":410}'
              className="w-full rounded-xl border border-slate-700 bg-[#161925] p-2.5 text-xs text-white"
            />
            {healthError && <p className="text-xs text-rose-400">{healthError}</p>}
            <button
              type="button"
              onClick={() => {
                const { entries, error } = parseHealthImport(healthText);
                if (error) {
                  setHealthError(error);
                  return;
                }
                setHealthError(null);
                setHealthText('');
                setShowHealthImport(false);
                onImportHealthMetrics(entries);
              }}
              className="min-h-[42px] w-full rounded-xl bg-rose-500 text-xs font-extrabold text-white"
            >
              Valider l’import Santé
            </button>
          </div>
        )}

        {data.healthMetrics.length === 0 ? (
          <p className="text-xs text-slate-400">
            Aucune donnée importée. Tu peux coller un JSON ou utiliser un lien Raccourci iOS (?healthImport=…).
          </p>
        ) : (
          <div className="space-y-2">
            {data.healthMetrics.slice(0, 5).map((hm) => (
              <div
                key={hm.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0f111a] px-3 py-2 text-xs"
              >
                <span className="font-bold text-slate-200">{hm.date}</span>
                <div className="flex flex-wrap gap-2 text-slate-300">
                  {hm.steps !== undefined && <span>{hm.steps} pas</span>}
                  {hm.restingHeartRate !== undefined && <span>FC {hm.restingHeartRate} bpm</span>}
                  {hm.activeCalories !== undefined && <span>{hm.activeCalories} kcal</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Monthly Benchmark Modal */}
      {showBenchmarkModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] m-0 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowBenchmarkModal(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-10 w-full max-w-lg rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#161925] p-5 text-white shadow-2xl opacity-100 safe-bottom"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Bilan des max ({getTodayDateString()})</h3>
                <button
                  type="button"
                  onClick={() => setShowBenchmarkModal(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-300"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mb-4 grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-400">
                  Pompes max
                  <input
                    type="number"
                    value={bmPush}
                    onChange={(e) => setBmPush(Number(e.target.value) || 0)}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-center font-bold text-white"
                  />
                </label>
                <label className="text-xs text-slate-400">
                  Squats max
                  <input
                    type="number"
                    value={bmSquat}
                    onChange={(e) => setBmSquat(Number(e.target.value) || 0)}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-center font-bold text-white"
                  />
                </label>
                <label className="text-xs text-slate-400">
                  Planche (sec)
                  <input
                    type="number"
                    value={bmPlank}
                    onChange={(e) => setBmPlank(Number(e.target.value) || 0)}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-center font-bold text-white"
                  />
                </label>
                <label className="text-xs text-slate-400">
                  Tractions (vide si pas de barre)
                  <input
                    type="number"
                    value={bmPull}
                    onChange={(e) => setBmPull(e.target.value)}
                    className="mt-1 min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-center font-bold text-white"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  onAddBenchmark({
                    date: getTodayDateString(),
                    pushupsMax: Math.max(0, bmPush),
                    pushupsVariant: lastBm?.pushupsVariant ?? 'standard',
                    squatsMax: Math.max(0, bmSquat),
                    plankMaxSec: Math.max(0, bmPlank),
                    pullupsMax: bmPull.trim() === '' ? null : Math.max(0, Number(bmPull) || 0),
                    customExercises: lastBm?.customExercises ?? [],
                  });
                  setShowBenchmarkModal(false);
                }}
                className="min-h-[52px] w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-sm font-extrabold text-slate-950"
              >
                Enregistrer ce bilan
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
