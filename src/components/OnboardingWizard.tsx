import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  CloudDownload,
  Home,
  Info,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  VolumeX,
  X,
} from 'lucide-react';
import { getEffectiveGoogleClientId } from '../config';
import { EXERCISES } from '../data/exercises';
import { generateAdaptiveProgram } from '../engine/programGenerator';
import { restoreFromGoogleDrive } from '../services/googleDrive';
import { parseImportedJson } from '../services/storage';
import {
  AppData,
  BenchmarkEntry,
  CardioLevel,
  CustomBenchmark,
  DAY_LABELS,
  DAY_ORDER,
  DayOfWeek,
  EquipmentItem,
  ExperienceLevel,
  FocusArea,
  JointZone,
  MainGoal,
  MobilityResult,
  OtherSport,
  PushupVariant,
  SkillGoal,
  SportImpact,
  UserProfile,
  WorkoutProgram,
  getTodayDateString,
} from '../types';

interface OnboardingWizardProps {
  initialProfile: UserProfile;
  initialBenchmark: BenchmarkEntry;
  initialPhotoDate: string | null;
  isFirstVisit: boolean;
  googleClientId: string;
  driveConnectedNoBackup: boolean;
  onSaveGoogleClientId: (clientId: string) => void;
  onRestoredFromDrive: (restoredData: AppData, driveFileId: string, usedClientId: string) => void;
  onDriveConnectedNoBackup: (usedClientId: string) => void;
  onImportedJson: (importedData: AppData) => void;
  onComplete: (result: {
    profile: UserProfile;
    benchmark: BenchmarkEntry;
    program: WorkoutProgram;
    photoBaselineDate: string | null;
  }) => void;
  onCancel?: () => void;
}

const TOTAL_STEPS = 7;

const WHY_TEXT: Record<number, string> = {
  1: 'Ces repères neutres servent à calibrer ta récupération et à repérer le temps passé assis pour renforcer ton dos et ta posture.',
  2: 'Ton objectif ajuste le nombre de répétitions, les temps de repos et les figures à débloquer progressivement.',
  3: 'Tes max actuels permettent de démarrer à la bonne intensité (65–75 % de ta capacité) — ni trop facile, ni risqué.',
  4: 'Chaque douleur ou raideur injecte automatiquement des variantes sûres et des exercices correctifs dans ton échauffement.',
  5: 'On filtre strictement le programme selon ton espace, ton matériel maison et tes voisins (zéro saut si mode silencieux).',
  6: 'Ton agenda, tes autres sports, ton sommeil et ton style évitent le surentraînement et assurent une vraie régularité.',
  7: 'La transformation visuelle se voit sur des mois, pas au jour le jour. Cette photo reste 100 % privée dans ton téléphone.',
};

const EQUIPMENT_OPTIONS: Array<{ id: EquipmentItem; label: string }> = [
  { id: 'chair', label: 'Chaise solide / Banc' },
  { id: 'table', label: 'Table robuste (rowing inversé)' },
  { id: 'towel', label: 'Serviette' },
  { id: 'pullup_bar', label: 'Barre de traction' },
  { id: 'dip_bars', label: 'Barres parallèles / Dips' },
  { id: 'rings', label: 'Anneaux / TRX' },
  { id: 'dumbbells', label: 'Haltères légers / réglables' },
  { id: 'bands', label: 'Élastiques' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bench', label: 'Banc de musculation' },
  { id: 'barbell', label: 'Barre chargée / Rack' },
  { id: 'mat', label: 'Tapis de sol' },
];

const JOINT_OPTIONS: Array<{ id: JointZone; label: string }> = [
  { id: 'wrists', label: 'Poignets' },
  { id: 'elbows', label: 'Coudes' },
  { id: 'shoulders', label: 'Épaules' },
  { id: 'lower_back', label: 'Bas du dos / Lombaires' },
  { id: 'knees', label: 'Genoux' },
  { id: 'ankles', label: 'Chevilles' },
];

const SPORT_PRESETS: Array<{ name: string; impact: SportImpact }> = [
  { name: 'Natation', impact: 'upper_cardio' },
  { name: 'Basket', impact: 'legs' },
  { name: 'Football', impact: 'legs' },
  { name: 'Course à pied', impact: 'legs' },
  { name: 'Vélo', impact: 'legs' },
  { name: 'Arts martiaux', impact: 'full_body' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  initialProfile,
  initialBenchmark,
  initialPhotoDate,
  isFirstVisit,
  googleClientId,
  driveConnectedNoBackup,
  onSaveGoogleClientId,
  onRestoredFromDrive,
  onDriveConnectedNoBackup,
  onImportedJson,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>({ ...initialProfile });
  const [benchmark, setBenchmark] = useState<BenchmarkEntry>({
    ...initialBenchmark,
    date: getTodayDateString(),
    customExercises: [...(initialBenchmark.customExercises ?? [])],
  });
  const [photoDate, setPhotoDate] = useState<string | null>(initialPhotoDate);
  const [generatedProgram, setGeneratedProgram] = useState<WorkoutProgram | null>(null);

  // Direct Google Drive restore / JSON import state (new device bypass)
  const jsonFileRef = useRef<HTMLInputElement | null>(null);
  const [restoreStage, setRestoreStage] = useState<'idle' | 'auth' | 'searching' | 'downloading'>('idle');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [showClientIdModal, setShowClientIdModal] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(() => getEffectiveGoogleClientId(googleClientId));
  const [clientIdModalError, setClientIdModalError] = useState<string | null>(null);

  const isRestoring = restoreStage !== 'idle';

  const runGoogleRestore = async (clientIdToUse: string) => {
    const cleanId = clientIdToUse.trim();
    if (!cleanId) {
      setClientIdInput('');
      setClientIdModalError(null);
      setShowClientIdModal(true);
      return;
    }

    setRestoreError(null);
    setRestoreStage('auth');

    try {
      const result = await restoreFromGoogleDrive(cleanId, (stage) => {
        setRestoreStage(stage);
      });

      if (result.found && result.data && result.driveFileId) {
        onRestoredFromDrive(result.data, result.driveFileId, cleanId);
        return;
      }

      // Cas B : aucune sauvegarde trouvée sur ce compte Google
      onDriveConnectedNoBackup(cleanId);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Impossible de se connecter à Google Drive pour le moment.';
      setRestoreError(msg);
    } finally {
      setRestoreStage('idle');
    }
  };

  const handleGoogleConnectClick = () => {
    const effectiveId = getEffectiveGoogleClientId(googleClientId);
    if (!effectiveId) {
      setClientIdInput('');
      setClientIdModalError(null);
      setShowClientIdModal(true);
      return;
    }
    void runGoogleRestore(effectiveId);
  };

  const handleClientIdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = clientIdInput.trim();
    if (!trimmed || !trimmed.includes('.apps.googleusercontent.com')) {
      setClientIdModalError(
        'Colle un Google Client ID valide (se terminant par .apps.googleusercontent.com).'
      );
      return;
    }
    setClientIdModalError(null);
    onSaveGoogleClientId(trimmed);
    setShowClientIdModal(false);
    // Déclenche directement la pop-up OAuth dans le même geste utilisateur (iOS Safari)
    void runGoogleRestore(trimmed);
  };

  const handleJsonImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { data: parsed, error } = parseImportedJson(text);
      if (error || !parsed) {
        setRestoreError(error ?? 'Fichier JSON invalide.');
        return;
      }
      setRestoreError(null);
      setShowClientIdModal(false);
      onImportedJson(parsed);
    } catch {
      setRestoreError('Impossible de lire ce fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const restoreStatusLabel =
    restoreStage === 'auth'
      ? 'Connexion à Google…'
      : restoreStage === 'downloading'
      ? 'Téléchargement de ta sauvegarde…'
      : 'Recherche de ta sauvegarde sur Google Drive…';

  // Local state for adding custom exercises
  const [newCustomName, setNewCustomName] = useState('');
  const [newCustomMax, setNewCustomMax] = useState(10);

  // Local state for adding other sports
  const [sportName, setSportName] = useState('');
  const [sportImpact, setSportImpact] = useState<SportImpact>('legs');
  const [sportDays, setSportDays] = useState<DayOfWeek[]>(['sat']);

  const toggleFocus = (area: FocusArea) => {
    setProfile((prev) => {
      const exists = prev.focusAreas.includes(area);
      if (area === 'full_body') {
        return { ...prev, focusAreas: exists ? [] : ['full_body'] };
      }
      const next = exists
        ? prev.focusAreas.filter((f) => f !== area)
        : [...prev.focusAreas.filter((f) => f !== 'full_body'), area];
      return { ...prev, focusAreas: next.length > 0 ? next : ['full_body'] };
    });
  };

  const toggleJoint = (joint: JointZone) => {
    setProfile((prev) => ({
      ...prev,
      sensitiveJoints: prev.sensitiveJoints.includes(joint)
        ? prev.sensitiveJoints.filter((j) => j !== joint)
        : [...prev.sensitiveJoints, joint],
    }));
  };

  const toggleEquipment = (item: EquipmentItem) => {
    setProfile((prev) => {
      const has = prev.equipment.includes(item);
      const next = has
        ? prev.equipment.filter((e) => e !== item)
        : [...prev.equipment, item];
      if (!next.includes('bodyweight')) next.unshift('bodyweight');
      return { ...prev, equipment: next };
    });
  };

  const toggleDay = (day: DayOfWeek) => {
    setProfile((prev) => {
      const has = prev.preferredDays.includes(day);
      const next = has
        ? prev.preferredDays.filter((d) => d !== day)
        : [...prev.preferredDays, day];
      return { ...prev, preferredDays: next.length > 0 ? next : [day] };
    });
  };

  const addCustomBenchmark = () => {
    const clean = newCustomName.trim();
    if (!clean || benchmark.customExercises.length >= 3) return;
    const entry: CustomBenchmark = { exerciseName: clean, maxReps: Math.max(1, newCustomMax) };
    setBenchmark((prev) => ({
      ...prev,
      customExercises: [...prev.customExercises, entry],
    }));
    setNewCustomName('');
    setNewCustomMax(10);
  };

  const addOtherSport = (nameOverride?: string, impactOverride?: SportImpact) => {
    const name = (nameOverride ?? sportName).trim();
    if (!name || sportDays.length === 0) return;
    const newSport: OtherSport = {
      name,
      days: [...sportDays],
      impact: impactOverride ?? sportImpact,
    };
    setProfile((prev) => ({
      ...prev,
      otherSports: [...prev.otherSports.filter((s) => s.name !== name), newSport],
    }));
    setSportName('');
  };

  const handleFinishStep7 = (recordPhotoToday: boolean) => {
    const finalPhotoDate = recordPhotoToday ? getTodayDateString() : photoDate;
    setPhotoDate(finalPhotoDate);
    const updatedProfile: UserProfile = {
      ...profile,
      cardioLevel: benchmark.cardioLevel ?? profile.cardioLevel,
    };
    const program = generateAdaptiveProgram(updatedProfile, benchmark);
    setGeneratedProgram(program);
  };

  // Summary screen right after completing step 7
  if (generatedProgram) {
    return (
      <div className="min-h-dvh bg-[#0f111a] px-4 pb-10 safe-top safe-bottom">
        <div className="mx-auto max-w-lg animate-fade-up">
          <div className="mb-5 flex items-center gap-3 pt-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Programme prêt
              </p>
              <h1 className="text-2xl font-bold text-white">
                {profile.name ? `Bravo ${profile.name} !` : 'Ton plan sur-mesure est prêt'}
              </h1>
            </div>
          </div>

          <div className="mb-5 rounded-3xl border border-cyan-500/30 bg-[#161925] p-4 shadow-lg">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-cyan-300">
              <CheckCircle2 className="h-5 w-5" />
              Pourquoi ce programme t’a été recommandé
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-slate-200">
              {generatedProgram.recommendationReasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-400" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mb-6 space-y-2.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Ta semaine calibrée ({generatedProgram.sessions.length} séances)
            </h3>
            {generatedProgram.sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-2xl border border-slate-700/60 bg-[#161925] p-3.5"
              >
                <div>
                  <span className="text-xs font-bold uppercase text-cyan-400">
                    {DAY_LABELS[s.dayOfWeek].full}
                  </span>
                  <p className="text-base font-semibold text-white">{s.title}</p>
                  <p className="text-xs text-slate-400">{s.focusLabel}</p>
                </div>
                <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200">
                  ~{s.estimatedMinutes} min
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onComplete({
                profile: { ...profile, cardioLevel: benchmark.cardioLevel ?? profile.cardioLevel },
                benchmark,
                program: generatedProgram,
                photoBaselineDate: photoDate,
              })
            }
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 text-base font-bold text-white shadow-lg shadow-cyan-500/20 active:scale-[0.98]"
          >
            {driveConnectedNoBackup
              ? 'Terminer & sauvegarder sur Google Drive'
              : 'Découvrir mon tableau de bord'}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#0f111a]">
      {/* Hidden JSON fallback input */}
      <input
        ref={jsonFileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleJsonImportChange}
      />

      {/* Header & direct Google sign-in + progress */}
      <div className="sticky top-0 z-20 border-b border-slate-800/80 bg-[#0f111a]/95 px-4 pb-3 safe-top backdrop-blur-md">
        <div className="mx-auto max-w-lg space-y-2.5">
          {isFirstVisit && !driveConnectedNoBackup && (
            <div className="rounded-2xl border border-slate-700/80 bg-[#161925] p-2.5 shadow-md">
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={isRestoring}
                  onClick={handleGoogleConnectClick}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 text-sm font-bold text-slate-950 shadow-sm transition active:scale-[0.98] disabled:opacity-75"
                >
                  {isRestoring ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                      <span className="truncate">{restoreStatusLabel}</span>
                    </>
                  ) : (
                    <>
                      <Cloud className="h-4 w-4 shrink-0 text-blue-600" />
                      <span>Déjà un compte ? Se connecter avec Google</span>
                    </>
                  )}
                </button>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-slate-400">
                    Restaure ton profil en 1 clic
                  </span>
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => jsonFileRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importer un JSON
                  </button>
                </div>
              </div>
              {restoreError && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                  <span>{restoreError}</span>
                </div>
              )}
            </div>
          )}

          {isFirstVisit && driveConnectedNoBackup && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
              <CloudDownload className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p>
                Aucune sauvegarde trouvée sur ce compte Google. Crée ton profil ci-dessous, il sera
                automatiquement sauvegardé sur ton Drive à la fin.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 text-slate-200 active:scale-95"
                  aria-label="Étape précédente"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              ) : onCancel ? (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-xl bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-300"
                >
                  Annuler
                </button>
              ) : (
                <span className="text-sm font-extrabold tracking-tight text-cyan-400">PulseFit</span>
              )}
              <span className="text-xs font-semibold text-slate-400">
                Étape {step} / {TOTAL_STEPS}
              </span>
            </div>
            <span className="text-xs font-bold text-cyan-400">
              {Math.round((step / TOTAL_STEPS) * 100)} %
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
              style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto w-full max-w-lg flex-1 px-4 py-5">
        <div className="mb-5 flex gap-2.5 rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-3 text-xs leading-relaxed text-cyan-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
          <p>{WHY_TEXT[step]}</p>
        </div>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Identité & Mode de vie</h1>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-300">Prénom ou pseudo</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="Ex : Alex"
                className="min-h-[48px] w-full rounded-2xl border border-slate-700 bg-[#161925] px-4 text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-400">Âge</label>
                <input
                  type="number"
                  min={12}
                  max={99}
                  value={profile.age}
                  onChange={(e) => setProfile({ ...profile, age: Number(e.target.value) || 20 })}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-700 bg-[#161925] px-3 text-center font-semibold text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-400">Poids (kg)</label>
                <input
                  type="number"
                  min={30}
                  max={220}
                  step="0.5"
                  value={profile.weightKg}
                  onChange={(e) => setProfile({ ...profile, weightKg: Number(e.target.value) || 65 })}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-700 bg-[#161925] px-3 text-center font-semibold text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-400">Taille (cm)</label>
                <input
                  type="number"
                  min={120}
                  max={230}
                  value={profile.heightCm}
                  onChange={(e) => setProfile({ ...profile, heightCm: Number(e.target.value) || 175 })}
                  className="min-h-[48px] w-full rounded-2xl border border-slate-700 bg-[#161925] px-3 text-center font-semibold text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Activité quotidienne hors sport</p>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'sedentary', label: 'Très assis (bureau / cours)' },
                  { id: 'moderate', label: 'Modéré (marche / vélo)' },
                  { id: 'very_active', label: 'Très actif (debout toute la journée)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setProfile({ ...profile, dailyActivity: opt.id as UserProfile['dailyActivity'] })
                    }
                    className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 text-left text-sm font-medium transition ${
                      profile.dailyActivity === opt.id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {profile.dailyActivity === opt.id && <Check className="h-4 w-4 text-cyan-400" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Temps moyen assis par jour</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'under_4h', label: '< 4 h' },
                  { id: '4_7h', label: '4 – 7 h' },
                  { id: 'over_7h', label: '> 7 h' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        sittingHoursPerDay: opt.id as UserProfile['sittingHoursPerDay'],
                      })
                    }
                    className={`min-h-[48px] rounded-2xl border text-sm font-semibold transition ${
                      profile.sittingHoursPerDay === opt.id
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Expérience & Objectifs</h1>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Expérience en renforcement</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['never', 'Jamais pratiqué'],
                    ['beginner', 'Débutant (< 6 mois)'],
                    ['intermediate', 'Intermédiaire (6m–2a)'],
                    ['advanced', 'Confirmé (> 2 ans)'],
                  ] as Array<[ExperienceLevel, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfile({ ...profile, experienceLevel: id })}
                    className={`min-h-[48px] rounded-2xl border px-3 text-sm font-medium transition ${
                      profile.experienceLevel === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Objectif principal</p>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    ['muscle', 'Prise de muscle (Hypertrophie)'],
                    ['strength', 'Force pure'],
                    ['endurance', 'Endurance musculaire'],
                    ['fat_loss', 'Perte de gras / Cardio-tonicité'],
                    ['explosive', 'Explosivité / Athlétique'],
                    ['fitness', 'Remise en forme'],
                  ] as Array<[MainGoal, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfile({ ...profile, goal: id })}
                    className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 text-left text-sm font-medium transition ${
                      profile.goal === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    <span>{label}</span>
                    {profile.goal === id && <Check className="h-4 w-4 text-cyan-400" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Figure / Défi optionnel</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['none', 'Aucun'],
                    ['100_pushups', '100 pompes cumulées'],
                    ['archer_pushup', 'Pompes archer'],
                    ['10_pullups', '10 tractions strictes'],
                    ['pistol_squat', 'Pistol squat'],
                    ['l_sit', 'L-Sit'],
                  ] as Array<[SkillGoal, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfile({ ...profile, skillGoal: id })}
                    className={`min-h-[48px] rounded-2xl border px-3 text-xs font-semibold transition ${
                      profile.skillGoal === id
                        ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Zones prioritaires (choix multiple)</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ['upper_body', 'Haut du corps'],
                    ['posture', 'Dos & Posture'],
                    ['core', 'Abdos & Gainage'],
                    ['legs', 'Jambes & Fessiers'],
                    ['full_body', 'Full Body équilibré'],
                  ] as Array<[FocusArea, string]>
                ).map(([id, label]) => {
                  const active = profile.focusAreas.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleFocus(id)}
                      className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold transition ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-[#161925] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Tes tests physiques de référence</h1>

            <div className="space-y-3 rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-white">Pompes max d’affilée</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={benchmark.pushupsMax}
                  onChange={(e) =>
                    setBenchmark({ ...benchmark, pushupsMax: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="min-h-[44px] w-24 rounded-xl border border-slate-700 bg-[#0f111a] text-center font-bold text-cyan-300"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['wall', 'Murales'],
                    ['incline', 'Inclinées'],
                    ['knee', 'Genoux'],
                    ['standard', 'Classiques'],
                    ['diamond_decline', 'Diamant/Déclinées'],
                    ['unknown', 'Je ne sais pas'],
                  ] as Array<[PushupVariant, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBenchmark({ ...benchmark, pushupsVariant: id })}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                      benchmark.pushupsVariant === id
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-[#0f111a] text-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-3.5">
                <label className="mb-2 block text-xs font-semibold text-slate-300">
                  Squats max d’affilée
                </label>
                <input
                  type="number"
                  min={0}
                  max={300}
                  value={benchmark.squatsMax}
                  onChange={(e) =>
                    setBenchmark({ ...benchmark, squatsMax: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#0f111a] text-center text-lg font-bold text-white"
                />
              </div>
              <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-3.5">
                <label className="mb-2 block text-xs font-semibold text-slate-300">
                  Planche max (sec)
                </label>
                <input
                  type="number"
                  min={0}
                  max={600}
                  value={benchmark.plankMaxSec}
                  onChange={(e) =>
                    setBenchmark({ ...benchmark, plankMaxSec: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#0f111a] text-center text-lg font-bold text-white"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-white">Tractions / Chin-ups max</span>
                <button
                  type="button"
                  onClick={() =>
                    setBenchmark({
                      ...benchmark,
                      pullupsMax: benchmark.pullupsMax === null ? 0 : null,
                    })
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    benchmark.pullupsMax === null
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {benchmark.pullupsMax === null ? 'Pas de barre ✓' : 'Pas de barre'}
                </button>
              </div>
              {benchmark.pullupsMax !== null && (
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={benchmark.pullupsMax}
                  onChange={(e) =>
                    setBenchmark({ ...benchmark, pullupsMax: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-center font-bold text-white"
                />
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">
                Après 45s de montées de genoux / jumping jacks, tu te sens :
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['easy', 'Facile'],
                    ['moderate', 'Gérable'],
                    ['hard', 'Très dur'],
                  ] as Array<[CardioLevel, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBenchmark({ ...benchmark, cardioLevel: id })}
                    className={`min-h-[48px] rounded-2xl border text-xs font-semibold ${
                      (benchmark.cardioLevel ?? profile.cardioLevel) === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom exercises (1 to 3) */}
            <div className="space-y-2.5 rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <p className="text-sm font-semibold text-white">
                Exercice(s) libre(s) au choix ({benchmark.customExercises.length}/3)
              </p>
              {benchmark.customExercises.map((ce, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl bg-[#0f111a] px-3 py-2 text-sm"
                >
                  <span className="text-slate-200">
                    {ce.exerciseName} — <strong className="text-cyan-300">{ce.maxReps} reps</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBenchmark({
                        ...benchmark,
                        customExercises: benchmark.customExercises.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1.5 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {benchmark.customExercises.length < 3 && (
                <div className="flex gap-2">
                  <input
                    list="pf-ex-suggestions"
                    type="text"
                    value={newCustomName}
                    onChange={(e) => setNewCustomName(e.target.value)}
                    placeholder="Ex : Dips chaise"
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-sm text-white"
                  />
                  <datalist id="pf-ex-suggestions">
                    {EXERCISES.filter((e) => e.category !== 'mobility').map((e) => (
                      <option key={e.id} value={e.name} />
                    ))}
                  </datalist>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={newCustomMax}
                    onChange={(e) => setNewCustomMax(Number(e.target.value) || 1)}
                    className="min-h-[44px] w-16 rounded-xl border border-slate-700 bg-[#0f111a] text-center text-sm font-bold text-white"
                  />
                  <button
                    type="button"
                    onClick={addCustomBenchmark}
                    className="flex min-h-[44px] w-12 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Mobilité & Santé articulaire</h1>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Zones sensibles ou douleurs à protéger</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, sensitiveJoints: [] })}
                  className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold ${
                    profile.sensitiveJoints.length === 0
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700 bg-[#161925] text-slate-300'
                  }`}
                >
                  Aucune
                </button>
                {JOINT_OPTIONS.map((j) => {
                  const active = profile.sensitiveJoints.includes(j.id);
                  return (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => toggleJoint(j.id)}
                      className={`min-h-[44px] rounded-full border px-4 text-xs font-semibold ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-slate-700 bg-[#161925] text-slate-300'
                      }`}
                    >
                      {j.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-white">Mini auto-bilan de mobilité</p>
              {(
                [
                  {
                    key: 'hamstrings',
                    title: 'Chaîne postérieure',
                    desc: 'Jambes tendues, peux-tu toucher tes orteils (ou chevilles) sans plier les genoux ?',
                  },
                  {
                    key: 'squatDepth',
                    title: 'Chevilles & Hanches',
                    desc: 'Peux-tu descendre en squat profond en gardant les talons bien collés au sol ?',
                  },
                  {
                    key: 'overheadShoulders',
                    title: 'Épaules & Dos',
                    desc: 'Dos collé au mur, peux-tu lever les bras tout droit au-dessus de la tête sans cambrer ?',
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl border border-slate-700/60 bg-[#161925] p-4"
                >
                  <p className="text-sm font-bold text-cyan-300">{item.title}</p>
                  <p className="mb-3 mt-1 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['good', 'Oui'],
                        ['medium', 'Moyen'],
                        ['poor', 'Non'],
                      ] as Array<[MobilityResult, string]>
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            mobilityAssessment: {
                              ...profile.mobilityAssessment,
                              [item.key]: val,
                            },
                          })
                        }
                        className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                          profile.mobilityAssessment[item.key] === val
                            ? val === 'good'
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                              : val === 'medium'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-rose-400 bg-rose-500/20 text-rose-200'
                            : 'border-slate-700 bg-[#0f111a] text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {step === 5 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Matériel, Espace & Silence</h1>

            <button
              type="button"
              onClick={() =>
                setProfile({
                  ...profile,
                  homeNoEquipmentOnly: true,
                  equipment: ['bodyweight'],
                })
              }
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border p-4 text-left transition ${
                profile.homeNoEquipmentOnly && profile.equipment.length === 1
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-slate-700 bg-[#161925] text-slate-200'
              }`}
            >
              <Home className="h-6 w-6 shrink-0 text-cyan-400" />
              <div className="flex-1">
                <p className="font-bold">100 % Maison — Sans aucun matériel</p>
                <p className="text-xs text-slate-300">Recommandé · Tout au poids du corps</p>
              </div>
              {profile.homeNoEquipmentOnly && profile.equipment.length === 1 && (
                <CheckCircle2 className="h-5 w-5 text-cyan-400" />
              )}
            </button>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Matériel optionnel disponible</p>
              <div className="grid grid-cols-1 gap-2">
                {EQUIPMENT_OPTIONS.map((eq) => {
                  const active = profile.equipment.includes(eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => toggleEquipment(eq.id)}
                      className={`flex min-h-[48px] items-center justify-between rounded-2xl border px-4 text-sm ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-700/70 bg-[#161925] text-slate-300'
                      }`}
                    >
                      <span>{eq.label}</span>
                      {active && <Check className="h-4 w-4 text-cyan-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Espace disponible</p>
              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    ['small_room', 'Petit espace (chambre ~2 m²)'],
                    ['living_room', 'Espace moyen (salon)'],
                    ['large_outdoor', 'Grand espace / Extérieur'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfile({ ...profile, spaceAvailable: id })}
                    className={`min-h-[48px] rounded-2xl border px-4 text-left text-sm font-medium ${
                      profile.spaceAvailable === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700/70 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setProfile({ ...profile, silentMode: !profile.silentMode })}
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl border p-4 text-left ${
                profile.silentMode
                  ? 'border-emerald-400/60 bg-emerald-500/15'
                  : 'border-slate-700 bg-[#161925]'
              }`}
            >
              <VolumeX
                className={`h-6 w-6 shrink-0 ${profile.silentMode ? 'text-emerald-400' : 'text-slate-400'}`}
              />
              <div className="flex-1">
                <p className="font-bold text-white">Mode Silencieux (Zéro saut / Zéro impact)</p>
                <p className="text-xs text-slate-300">
                  Supprime burpees sautés, jumping jacks et squats sautés.
                </p>
              </div>
              <div
                className={`h-7 w-12 rounded-full p-1 transition ${
                  profile.silentMode ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white transition-transform ${
                    profile.silentMode ? 'translate-x-5' : ''
                  }`}
                />
              </div>
            </button>
          </div>
        )}

        {/* STEP 6 */}
        {step === 6 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Planning, Sports & Récupération</h1>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Jours disponibles</p>
              <div className="grid grid-cols-7 gap-1.5">
                {DAY_ORDER.map((day) => {
                  const active = profile.preferredDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`flex min-h-[48px] items-center justify-center rounded-xl border text-xs font-bold ${
                        active
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-[#161925] text-slate-400'
                      }`}
                    >
                      {DAY_LABELS[day].short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Durée cible par séance</p>
              <div className="grid grid-cols-4 gap-2">
                {([15, 25, 40, 60] as const).map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setProfile({ ...profile, sessionDurationMin: dur })}
                    className={`min-h-[48px] rounded-xl border text-sm font-bold ${
                      profile.sessionDurationMin === dur
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {dur} min
                  </button>
                ))}
              </div>
            </div>

            {/* Autres sports */}
            <div className="space-y-3 rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <p className="text-sm font-semibold text-white">Autres sports dans ta semaine</p>
              <div className="flex flex-wrap gap-1.5">
                {SPORT_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => addOtherSport(preset.name, preset.impact)}
                    className="rounded-full border border-slate-700 bg-[#0f111a] px-3 py-1.5 text-xs text-slate-200"
                  >
                    + {preset.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DAY_ORDER.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setSportDays((prev) =>
                        prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                      )
                    }
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                      sportDays.includes(day)
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {DAY_LABELS[day].short}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={sportName}
                  onChange={(e) => setSportName(e.target.value)}
                  placeholder="Autre sport…"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-sm text-white"
                />
                <select
                  value={sportImpact}
                  onChange={(e) => setSportImpact(e.target.value as SportImpact)}
                  className="min-h-[44px] rounded-xl border border-slate-700 bg-[#0f111a] px-2 text-xs text-white"
                >
                  <option value="legs">Jambes</option>
                  <option value="upper_cardio">Épaules/Cardio</option>
                  <option value="full_body">Full Body</option>
                </select>
                <button
                  type="button"
                  onClick={() => addOtherSport()}
                  className="flex min-h-[44px] w-11 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
              {profile.otherSports.length > 0 && (
                <div className="space-y-1.5">
                  {profile.otherSports.map((s) => (
                    <div
                      key={s.name}
                      className="flex items-center justify-between rounded-xl bg-[#0f111a] px-3 py-2 text-xs"
                    >
                      <span className="text-slate-200">
                        <strong>{s.name}</strong> · {s.days.map((d) => DAY_LABELS[d].short).join(', ')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProfile({
                            ...profile,
                            otherSports: profile.otherSports.filter((o) => o.name !== s.name),
                          })
                        }
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-300">Moment habituel</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['morning', 'Matin'],
                    ['midday', 'Midi / Après-m.'],
                    ['evening', 'Soirée'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setProfile({ ...profile, preferredTimeOfDay: id })}
                    className={`min-h-[48px] rounded-xl border text-xs font-semibold ${
                      profile.preferredTimeOfDay === id
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-700 bg-[#161925] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <p className="text-sm font-semibold text-white">Récupération moyenne</p>
              <div>
                <p className="mb-1.5 text-xs text-slate-400">Sommeil habituel</p>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['under_6h', '< 6h'],
                      ['6_7h', '6–7h'],
                      ['7_8h', '7–8h'],
                      ['over_8h', '> 8h'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, recovery: { ...profile.recovery, sleepHours: id } })
                      }
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                        profile.recovery.sleepHours === id
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-slate-700 bg-[#0f111a] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-slate-400">Niveau de stress / fatigue</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['low', 'Faible'],
                      ['moderate', 'Modéré'],
                      ['high', 'Élevé'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, recovery: { ...profile.recovery, stressLevel: id } })
                      }
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                        profile.recovery.stressLevel === id
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-slate-700 bg-[#0f111a] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-slate-400">Alimentation / hydratation</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['untracked', 'Pas suivi'],
                      ['ok', 'Correct'],
                      ['good', 'Soigné / Prot.'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          recovery: { ...profile.recovery, nutritionQuality: id },
                        })
                      }
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                        profile.recovery.nutritionQuality === id
                          ? 'border-cyan-400 bg-cyan-500/20 text-white'
                          : 'border-slate-700 bg-[#0f111a] text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-700/60 bg-[#161925] p-4">
              <p className="text-sm font-semibold text-white">Style & Préférences</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['classic', 'Classique (repos)'],
                    ['circuit', 'Circuit dynamique'],
                    ['hybrid', 'Hybride + Finisher'],
                    ['micro', 'Micro-séances'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        preferences: { ...profile.preferences, trainingStyle: id },
                      })
                    }
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                      profile.preferences.trainingStyle === id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0f111a] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['stable_progression', 'Routine stable (records)'],
                    ['varied', 'Séances variées'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        preferences: { ...profile.preferences, variety: id },
                      })
                    }
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                      profile.preferences.variety === id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0f111a] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['steady', 'Progression douce'],
                    ['challenging', 'Challenge intense'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setProfile({
                        ...profile,
                        preferences: { ...profile.preferences, intensityPreference: id },
                      })
                    }
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                      profile.preferences.intensityPreference === id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white'
                        : 'border-slate-700 bg-[#0f111a] text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        includeWarmup: !profile.preferences.includeWarmup,
                      },
                    })
                  }
                  className={`min-h-[44px] flex-1 rounded-xl border text-xs font-semibold ${
                    profile.preferences.includeWarmup
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-[#0f111a] text-slate-400'
                  }`}
                >
                  Échauffement {profile.preferences.includeWarmup ? '✓' : 'off'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setProfile({
                      ...profile,
                      preferences: {
                        ...profile.preferences,
                        includeCooldown: !profile.preferences.includeCooldown,
                      },
                    })
                  }
                  className={`min-h-[44px] flex-1 rounded-xl border text-xs font-semibold ${
                    profile.preferences.includeCooldown
                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-[#0f111a] text-slate-400'
                  }`}
                >
                  Étirements {profile.preferences.includeCooldown ? '✓' : 'off'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 7 */}
        {step === 7 && (
          <div className="animate-fade-up space-y-5">
            <h1 className="text-2xl font-bold text-white">Repère « Photo Jour 1 »</h1>

            <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-[#161925] to-emerald-950/30 p-5">
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300">
                  <Camera className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">100 % privé hors du site</h2>
                  <p className="text-xs text-emerald-300">Zéro photo importée ou hébergée</p>
                </div>
              </div>

              <p className="mb-4 text-sm leading-relaxed text-slate-200">
                Parce qu’on se voit dans le miroir tous les jours, les progrès passent souvent
                inaperçus. Prends une photo « Jour 1 » directement dans l’appareil photo de ton
                téléphone : PulseFit ne la demande jamais et n’y a aucun accès.
              </p>

              <div className="space-y-2.5 rounded-2xl bg-[#0f111a]/80 p-3.5 text-sm text-slate-200">
                <div className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Même lumière et même endroit (face + profil) pour comparer honnêtement.</span>
                </div>
                <div className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Même distance du miroir, posture relâchée naturelle.</span>
                </div>
                <div className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>Range-la dans l’album « Masquées » ou un dossier privé sur ton iPhone.</span>
                </div>
              </div>

              <p className="mt-4 text-xs text-slate-400">
                On enregistrera uniquement la date d’aujourd’hui pour te rappeler de comparer en
                privé à J+30, 3 mois, 6 mois, 1 an et 2 ans.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleFinishStep7(true)}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 text-sm font-bold text-slate-950 shadow-lg active:scale-[0.98]"
              >
                <Camera className="h-5 w-5" />
                Photo prise sur mon téléphone ! Enregistrer la date
              </button>
              <button
                type="button"
                onClick={() => handleFinishStep7(false)}
                className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-slate-700 bg-[#161925] px-4 text-sm font-semibold text-slate-300 active:scale-[0.98]"
              >
                Plus tard — Générer mon programme
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky CTA for steps 1..6 */}
      {step < TOTAL_STEPS && (
        <div className="sticky bottom-0 z-20 border-t border-slate-800/80 bg-[#0f111a]/95 px-4 pt-3 safe-bottom backdrop-blur-md">
          <div className="mx-auto max-w-lg">
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(TOTAL_STEPS, s + 1))}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-base font-bold text-white shadow-lg shadow-cyan-500/20 active:scale-[0.98]"
            >
              Continuer
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Modal: Google Client ID input for new device when DEFAULT_GOOGLE_CLIENT_ID is empty */}
      {showClientIdModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] m-0 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
            onClick={() => setShowClientIdModal(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-10 w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#161925] p-5 text-white shadow-2xl opacity-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                    <Cloud className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">Connexion Google Drive</h2>
                    <p className="text-xs text-slate-400">Configuration unique sur cet appareil</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClientIdModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-slate-300"
                  aria-label="Fermer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">
                Colle ton <strong className="text-cyan-300">Google Client ID</strong> (OAuth 2.0 Web
                public, sans secret) pour restaurer ta sauvegarde{' '}
                <code className="text-slate-200">sport_pwa_data.json</code>. Il sera enregistré dans
                cet appareil.
              </p>

              <form onSubmit={handleClientIdSubmit} className="space-y-3">
                <input
                  type="text"
                  autoFocus
                  value={clientIdInput}
                  onChange={(e) => {
                    setClientIdInput(e.target.value);
                    if (clientIdModalError) setClientIdModalError(null);
                  }}
                  placeholder="xxxx.apps.googleusercontent.com"
                  className="min-h-[48px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                {clientIdModalError && (
                  <p className="text-xs text-rose-400">{clientIdModalError}</p>
                )}
                <button
                  type="submit"
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-bold text-slate-950 active:scale-[0.98]"
                >
                  <Cloud className="h-4 w-4 text-blue-600" />
                  Enregistrer et se connecter
                </button>
              </form>

              <div className="border-t border-slate-800 pt-3 text-center">
                <button
                  type="button"
                  onClick={() => jsonFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Pas de Client ID ? Importer un fichier JSON
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
