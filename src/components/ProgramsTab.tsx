import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Dumbbell,
  Edit3,
  Info,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  VolumeX,
} from 'lucide-react';
import { CATEGORY_LABELS, EXERCISES, getExerciseById } from '../data/exercises';
import {
  AppData,
  DAY_LABELS,
  DAY_ORDER,
  ExerciseCategory,
  PlannedExercise,
  WorkoutSession,
} from '../types';
import { ExerciseTutorialModal } from './ExerciseTutorialModal';

interface ProgramsTabProps {
  data: AppData;
  onStartSession: (programId: string, session: WorkoutSession) => void;
  onRegenerateProgram: () => void;
  onUpdateSession: (programId: string, session: WorkoutSession) => void;
}

export const ProgramsTab: React.FC<ProgramsTabProps> = ({
  data,
  onStartSession,
  onRegenerateProgram,
  onUpdateSession,
}) => {
  const [subTab, setSubTab] = useState<'planning' | 'library' | 'editor'>('planning');
  const [tutorialExId, setTutorialExId] = useState<string | null>(null);

  // Library filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ExerciseCategory>('all');
  const [onlySilent, setOnlySilent] = useState(false);
  const [equipFilter, setEquipFilter] = useState<
    | 'all'
    | 'bodyweight'
    | 'pullup_bar'
    | 'dip_bars'
    | 'rings'
    | 'dumbbells'
    | 'bands'
    | 'kettlebell'
    | 'barbell_bench'
  >('all');

  const EQUIPMENT_BADGE_LABELS: Record<string, string> = {
    chair: 'Chaise',
    table: 'Table',
    towel: 'Serviette',
    pullup_bar: 'Barre traction',
    dip_bars: 'Barres dips',
    rings: 'Anneaux',
    dumbbells: 'Haltères',
    bands: 'Élastique',
    kettlebell: 'Kettlebell',
    bench: 'Banc',
    barbell: 'Barre',
    mat: 'Tapis',
  };

  // Editor state
  const activeProgram = data.programs[0];
  const [editSessionId, setEditSessionId] = useState<string>(
    activeProgram?.sessions[0]?.id ?? ''
  );
  const [addExId, setAddExId] = useState<string>('standard_pushup');

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (catFilter !== 'all' && ex.category !== catFilter) return false;
      if (onlySilent && !ex.silent) return false;
      if (equipFilter === 'bodyweight') {
        if (ex.equipmentRequired.some((eq) => eq !== 'bodyweight')) return false;
      } else if (equipFilter === 'barbell_bench') {
        if (!ex.equipmentRequired.some((eq) => eq === 'barbell' || eq === 'bench')) return false;
      } else if (equipFilter !== 'all') {
        if (!ex.equipmentRequired.includes(equipFilter)) return false;
      }
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        ex.equipmentRequired.some((eq) =>
          (EQUIPMENT_BADGE_LABELS[eq] ?? '').toLowerCase().includes(q)
        )
      );
    });
  }, [search, catFilter, onlySilent, equipFilter]);

  const editedSession =
    activeProgram?.sessions.find((s) => s.id === editSessionId) ??
    activeProgram?.sessions[0] ??
    null;

  const updatePlannedExercise = (
    itemId: string,
    patch: Partial<PlannedExercise>
  ) => {
    if (!activeProgram || !editedSession) return;
    const nextSession: WorkoutSession = {
      ...editedSession,
      exercises: editedSession.exercises.map((pe) =>
        pe.id === itemId ? { ...pe, ...patch } : pe
      ),
    };
    onUpdateSession(activeProgram.id, nextSession);
  };

  const removePlannedExercise = (itemId: string) => {
    if (!activeProgram || !editedSession) return;
    onUpdateSession(activeProgram.id, {
      ...editedSession,
      exercises: editedSession.exercises.filter((pe) => pe.id !== itemId),
    });
  };

  const addExerciseToSession = () => {
    if (!activeProgram || !editedSession) return;
    const def = getExerciseById(addExId);
    if (!def) return;
    const newItem: PlannedExercise = {
      id: `custom_${Date.now()}`,
      exerciseId: def.id,
      phase: def.category === 'mobility' ? 'warmup' : 'main',
      sets: def.category === 'mobility' ? 1 : 3,
      targetValue: def.isTimed ? 30 : 10,
      restSeconds: def.category === 'mobility' ? 15 : data.settings.defaultRestSeconds,
    };
    onUpdateSession(activeProgram.id, {
      ...editedSession,
      exercises: [...editedSession.exercises, newItem],
    });
  };

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Programmes</h1>
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-cyan-300">
          {EXERCISES.length} exercices
        </span>
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-[#161925] p-1">
        {[
          { id: 'planning', label: 'Planning', icon: Calendar },
          { id: 'library', label: 'Exercices', icon: BookOpen },
          { id: 'editor', label: 'Éditeur', icon: Edit3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition ${
                active ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: WEEKLY PLANNING */}
      {subTab === 'planning' && (
        <div className="space-y-4">
          {activeProgram && (
            <>
              <div className="rounded-3xl border border-cyan-500/25 bg-[#161925] p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                      Programme actif
                    </p>
                    <h2 className="text-lg font-bold text-white">{activeProgram.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={onRegenerateProgram}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#1e2233] px-3 text-xs font-semibold text-cyan-300 active:scale-95"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Régénérer
                  </button>
                </div>
                <div className="space-y-1.5 rounded-2xl bg-[#0f111a]/75 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                    <Info className="h-3.5 w-3.5 text-cyan-400" />
                    Pourquoi ce programme ?
                  </p>
                  {activeProgram.recommendationReasons.slice(0, 4).map((r, i) => (
                    <p key={i} className="text-xs leading-relaxed text-slate-400">
                      • {r}
                    </p>
                  ))}
                </div>
              </div>

              {/* 7-day calendar strip */}
              <div className="space-y-2.5">
                {DAY_ORDER.map((day) => {
                  const session = activeProgram.sessions.find((s) => s.dayOfWeek === day);
                  const otherSports = data.profile.otherSports.filter((sp) =>
                    sp.days.includes(day)
                  );
                  return (
                    <div
                      key={day}
                      className={`rounded-2xl border p-3.5 ${
                        session
                          ? 'border-slate-700/80 bg-[#161925]'
                          : 'border-slate-800/60 bg-[#121420]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-extrabold uppercase ${
                                session ? 'text-cyan-400' : 'text-slate-500'
                              }`}
                            >
                              {DAY_LABELS[day].full}
                            </span>
                            {otherSports.map((sp) => (
                              <span
                                key={sp.name}
                                className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
                              >
                                {sp.name}
                              </span>
                            ))}
                          </div>
                          {session ? (
                            <>
                              <p className="mt-0.5 text-base font-bold text-white">
                                {session.title}
                              </p>
                              <p className="text-xs text-slate-400">{session.rationale}</p>
                            </>
                          ) : (
                            <p className="mt-0.5 text-sm text-slate-500">
                              {otherSports.length > 0 ? 'Sport externe / Récupération' : 'Jour de repos actif'}
                            </p>
                          )}
                        </div>
                        {session && (
                          <button
                            type="button"
                            onClick={() => onStartSession(activeProgram.id, session)}
                            className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-cyan-500/20 px-3 text-xs font-bold text-cyan-200 active:scale-95"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            Lancer
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBTAB 2: EXERCISE LIBRARY */}
      {subTab === 'library' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher (pompes, dos, squats…)"
              className="min-h-[48px] w-full rounded-2xl border border-slate-700 bg-[#161925] pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'push', 'pull', 'legs', 'core', 'mobility'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  catFilter === cat
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-[#161925] text-slate-400'
                }`}
              >
                {cat === 'all' ? 'Tous' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setOnlySilent((v) => !v)}
              className={`flex min-h-[36px] items-center gap-1 rounded-full border px-3 text-xs font-semibold ${
                onlySilent
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                  : 'border-slate-700 bg-[#161925] text-slate-400'
              }`}
            >
              <VolumeX className="h-3.5 w-3.5" /> Silencieux
            </button>
            {(
              [
                { id: 'all', label: 'Tout' },
                { id: 'bodyweight', label: 'Sans matériel' },
                { id: 'pullup_bar', label: 'Barre traction' },
                { id: 'dip_bars', label: 'Dips' },
                { id: 'rings', label: 'Anneaux/TRX' },
                { id: 'dumbbells', label: 'Haltères' },
                { id: 'bands', label: 'Élastiques' },
                { id: 'kettlebell', label: 'Kettlebell' },
                { id: 'barbell_bench', label: 'Barre/Banc' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setEquipFilter(opt.id)}
                className={`flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold ${
                  equipFilter === opt.id
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-[#161925] text-slate-400'
                }`}
              >
                {opt.id === 'bodyweight' && <Dumbbell className="h-3 w-3" />}
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500">{filteredExercises.length} exercice(s) trouvé(s)</p>

          <div className="space-y-2">
            {filteredExercises.map((ex) => {
              const gear = ex.equipmentRequired.filter((eq) => eq !== 'bodyweight');
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => setTutorialExId(ex.id)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-700/70 bg-[#161925] p-3.5 text-left active:scale-[0.99]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{ex.name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {CATEGORY_LABELS[ex.category]} · {ex.primaryMuscles.join(', ')}
                    </p>
                    {gear.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {gear.map((eq) => (
                          <span
                            key={eq}
                            className="rounded-md border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300"
                          >
                            {EQUIPMENT_BADGE_LABELS[eq] ?? eq}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {ex.silent && (
                      <span className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-400">
                        <VolumeX className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-bold text-cyan-300">
                      N.{ex.difficulty}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SUBTAB 3: SESSION EDITOR */}
      {subTab === 'editor' && activeProgram && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {activeProgram.sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setEditSessionId(s.id)}
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold ${
                  editedSession?.id === s.id
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-[#161925] text-slate-400'
                }`}
              >
                {DAY_LABELS[s.dayOfWeek].short} · {s.title.split(' ')[0]}
              </button>
            ))}
          </div>

          {editedSession && (
            <div className="space-y-2.5">
              {editedSession.exercises.map((pe) => {
                const def = getExerciseById(pe.exerciseId);
                return (
                  <div
                    key={pe.id}
                    className="rounded-2xl border border-slate-700/70 bg-[#161925] p-3.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-cyan-400">
                          {pe.phase === 'warmup'
                            ? 'Échauffement'
                            : pe.phase === 'cooldown'
                            ? 'Retour calme'
                            : 'Principal'}
                        </span>
                        <p className="text-sm font-bold text-white">{def?.name ?? pe.exerciseId}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removePlannedExercise(pe.id)}
                        className="p-2 text-slate-500 hover:text-rose-400"
                        aria-label="Supprimer l'exercice"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="text-[10px] text-slate-400">
                        Séries
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={pe.sets}
                          onChange={(e) =>
                            updatePlannedExercise(pe.id, {
                              sets: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#0f111a] text-center text-sm font-bold text-white"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400">
                        {def?.isTimed ? 'Secondes' : 'Reps'}
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={pe.targetValue}
                          onChange={(e) =>
                            updatePlannedExercise(pe.id, {
                              targetValue: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#0f111a] text-center text-sm font-bold text-white"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400">
                        Repos (s)
                        <input
                          type="number"
                          min={0}
                          max={300}
                          step={5}
                          value={pe.restSeconds}
                          onChange={(e) =>
                            updatePlannedExercise(pe.id, {
                              restSeconds: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-700 bg-[#0f111a] text-center text-sm font-bold text-white"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}

              {/* Add exercise */}
              <div className="flex gap-2 rounded-2xl border border-slate-700/70 bg-[#161925] p-3">
                <select
                  value={addExId}
                  onChange={(e) => setAddExId(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#0f111a] px-2 text-xs text-white"
                >
                  {EXERCISES.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({CATEGORY_LABELS[ex.category]})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={addExerciseToSession}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl bg-cyan-500 px-3.5 text-xs font-extrabold text-slate-950"
                >
                  <Plus className="h-4 w-4" />
                  Ajouter
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ExerciseTutorialModal
        exercise={tutorialExId ? getExerciseById(tutorialExId) ?? null : null}
        onClose={() => setTutorialExId(null)}
        onSelectExercise={(id) => setTutorialExId(id)}
      />
    </div>
  );
};
