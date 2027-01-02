export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type DailyActivity = 'sedentary' | 'moderate' | 'very_active';
export type SittingHours = 'under_4h' | '4_7h' | 'over_7h';
export type ExperienceLevel = 'never' | 'beginner' | 'intermediate' | 'advanced';
export type MainGoal =
  | 'muscle'
  | 'strength'
  | 'endurance'
  | 'fat_loss'
  | 'explosive'
  | 'fitness';
export type SkillGoal =
  | 'none'
  | '100_pushups'
  | 'archer_pushup'
  | '10_pullups'
  | 'pistol_squat'
  | 'l_sit';
export type FocusArea =
  | 'upper_body'
  | 'posture'
  | 'core'
  | 'legs'
  | 'full_body';
export type PushupVariant =
  | 'wall'
  | 'incline'
  | 'knee'
  | 'standard'
  | 'diamond_decline'
  | 'unknown';
export type CardioLevel = 'easy' | 'moderate' | 'hard';
export type JointZone =
  | 'wrists'
  | 'elbows'
  | 'shoulders'
  | 'lower_back'
  | 'knees'
  | 'ankles';
export type MobilityResult = 'good' | 'medium' | 'poor';
export type EquipmentItem =
  | 'bodyweight'
  | 'chair'
  | 'table'
  | 'towel'
  | 'pullup_bar'
  | 'dip_bars'
  | 'rings'
  | 'dumbbells'
  | 'kettlebell'
  | 'bench'
  | 'barbell'
  | 'bands'
  | 'mat'
  | 'gym_machines';
export type SpaceAvailable = 'small_room' | 'living_room' | 'large_outdoor';
export type TimeOfDay = 'morning' | 'midday' | 'evening';
export type SleepHours = 'under_6h' | '6_7h' | '7_8h' | 'over_8h';
export type StressLevel = 'low' | 'moderate' | 'high';
export type NutritionQuality = 'untracked' | 'ok' | 'good';
export type TrainingStyle = 'classic' | 'circuit' | 'hybrid' | 'micro';
export type VarietyPreference = 'stable_progression' | 'varied';
export type IntensityPreference = 'steady' | 'challenging';
export type SportImpact = 'legs' | 'upper_cardio' | 'full_body' | 'low';

export interface MobilityAssessment {
  hamstrings: MobilityResult;
  squatDepth: MobilityResult;
  overheadShoulders: MobilityResult;
}

export interface OtherSport {
  name: string;
  days: DayOfWeek[];
  impact: SportImpact;
}

export interface RecoveryProfile {
  sleepHours: SleepHours;
  stressLevel: StressLevel;
  nutritionQuality: NutritionQuality;
}

export interface TrainingPreferences {
  trainingStyle: TrainingStyle;
  variety: VarietyPreference;
  intensityPreference: IntensityPreference;
  includeWarmup: boolean;
  includeCooldown: boolean;
}

export interface UserProfile {
  name: string;
  age: number;
  weightKg: number;
  heightCm: number;
  dailyActivity: DailyActivity;
  sittingHoursPerDay: SittingHours;
  experienceLevel: ExperienceLevel;
  goal: MainGoal;
  skillGoal: SkillGoal;
  focusAreas: FocusArea[];
  homeNoEquipmentOnly: boolean;
  equipment: EquipmentItem[];
  spaceAvailable: SpaceAvailable;
  silentMode: boolean;
  sensitiveJoints: JointZone[];
  mobilityAssessment: MobilityAssessment;
  cardioLevel: CardioLevel;
  preferredDays: DayOfWeek[];
  otherSports: OtherSport[];
  sessionDurationMin: 15 | 25 | 30 | 40 | 60;
  preferredTimeOfDay: TimeOfDay;
  recovery: RecoveryProfile;
  preferences: TrainingPreferences;
  createdAt: string;
}

export interface CustomBenchmark {
  exerciseName: string;
  maxReps: number;
}

export interface BenchmarkEntry {
  date: string;
  pushupsMax: number;
  pushupsVariant: PushupVariant;
  squatsMax: number;
  plankMaxSec: number;
  pullupsMax: number | null; // null = pas de barre
  cardioLevel?: CardioLevel;
  customExercises: CustomBenchmark[];
}

export interface WeightEntry {
  date: string;
  weightKg: number;
}

export interface BodyTracking {
  weightHistory: WeightEntry[];
  photoBaselineDate: string | null;
  photoMilestonesCompleted: string[];
}

export interface AppSettings {
  googleClientId: string;
  appleShortcutName: string;
  soundEnabled: boolean;
  defaultRestSeconds: number;
  /** Runs the Apple Health shortcut at the end of each workout. Absent in older data = on */
  autoHealthSync?: boolean;
}

export interface DailyGoals {
  targetRepsChallenge: number;
  challengeExercise: string;
  todayCount: number;
  lastChallengeDate?: string;
  streakDays: number;
}

export type ExerciseCategory = 'push' | 'pull' | 'legs' | 'core' | 'mobility';

export type MuscleZone =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'biceps'
  | 'forearms'
  | 'upper_back'
  | 'lats'
  | 'lower_back'
  | 'core'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'adductors'
  | 'hamstrings'
  | 'calves'
  | 'hips'
  | 'ankles'
  | 'wrists';

export type BreathCue = 'inhale' | 'exhale' | 'steady';

export interface DetailedPhaseStep {
  title: string;
  action: string;
  breath: string;
  postureCue: string;
}

export interface DetailedMistake {
  mistake: string;
  why: string;
  correction: string;
}

export interface ExerciseCoachingGuide {
  setupChecklist: string[];
  detailedSteps: DetailedPhaseStep[];
  feelTarget: string;
  avoidFeeling: string;
  tempoCode: string;
  tempoExplained: string;
  romCue: string;
  detailedMistakes: DetailedMistake[];
  coachTip: string;
  jointTip: string;
}

export interface ExerciseDefinition {
  id: string;
  name: string;
  category: ExerciseCategory;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  silent: boolean;
  equipmentRequired: EquipmentItem[];
  minSpace: SpaceAvailable;
  avoidIfJoints: JointZone[];
  mobilityTargets?: Array<keyof MobilityAssessment>;
  isTimed: boolean;
  tempo: string;
  easierId?: string;
  harderId?: string;
  jointFriendlyId?: string;
}

export type SessionPhase = 'warmup' | 'main' | 'cooldown';

export interface PlannedExercise {
  id: string;
  exerciseId: string;
  phase: SessionPhase;
  sets: number;
  targetValue: number; // reps ou secondes si isTimed
  restSeconds: number;
  note?: string;
}

export interface WorkoutSession {
  id: string;
  dayOfWeek: DayOfWeek;
  title: string;
  focusLabel: string;
  estimatedMinutes: number;
  rationale: string;
  exercises: PlannedExercise[];
}

export interface WorkoutProgram {
  id: string;
  name: string;
  goal: MainGoal;
  createdAt: string;
  recommendationReasons: string[];
  sessions: WorkoutSession[];
}

export type RpeFeedback = 'too_easy' | 'perfect' | 'hard' | 'failed';
export type EnergyCheckIn = 'fire' | 'normal' | 'tired';

export interface SetLog {
  setNumber: number;
  value: number;
  completed: boolean;
  timestamp: string;
}

export interface CompletedExerciseLog {
  exerciseId: string;
  exerciseName: string;
  phase: SessionPhase;
  isTimed: boolean;
  targetValue: number;
  sets: SetLog[];
  rpe?: RpeFeedback;
}

export interface CompletedWorkout {
  id: string;
  programId: string;
  sessionId: string;
  sessionTitle: string;
  date: string; // ISO
  durationMinutes: number;
  energyLevel: EnergyCheckIn;
  totalReps: number;
  totalSecondsHeld: number;
  estimatedCalories: number;
  exercises: CompletedExerciseLog[];
  personalRecordsHit: string[];
  nextAdjustmentsSummary: string[];
  /** Handed over to the Apple Health shortcut */
  healthSynced?: boolean;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  bestValue: number;
  isTimed: boolean;
  achievedAt: string;
}

export interface HealthMetricEntry {
  id: string;
  date: string; // YYYY-MM-DD
  source?: string;
  steps?: number;
  restingHeartRate?: number;
  avgHeartRate?: number;
  activeCalories?: number;
  sleepMinutes?: number;
  externalWorkouts?: Array<{
    type: string;
    durationMinutes: number;
    calories?: number;
  }>;
}

export interface AppData {
  schemaVersion: number;
  lastModified: string;
  onboardingCompleted: boolean;
  profile: UserProfile;
  benchmarksHistory: BenchmarkEntry[];
  bodyTracking: BodyTracking;
  settings: AppSettings;
  dailyGoals: DailyGoals;
  programs: WorkoutProgram[];
  workoutHistory: CompletedWorkout[];
  personalRecords: Record<string, PersonalRecord>;
  healthMetrics: HealthMetricEntry[];
}

export type SyncStatus = 'synced' | 'pending' | 'syncing' | 'offline' | 'error';

export interface SyncMeta {
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  driveFileId: string | null;
  lastError: string | null;
}

export interface DriveConflict {
  localData: AppData;
  remoteData: AppData;
  driveFileId: string;
}

export const DAY_ORDER: DayOfWeek[] = [
  'mon',
  'tue',
  'wed',
  'thu',
  'fri',
  'sat',
  'sun',
];

export const DAY_LABELS: Record<DayOfWeek, { short: string; full: string }> = {
  mon: { short: 'Lun', full: 'Lundi' },
  tue: { short: 'Mar', full: 'Mardi' },
  wed: { short: 'Mer', full: 'Mercredi' },
  thu: { short: 'Jeu', full: 'Jeudi' },
  fri: { short: 'Ven', full: 'Vendredi' },
  sat: { short: 'Sam', full: 'Samedi' },
  sun: { short: 'Dim', full: 'Dimanche' },
};

export function getTodayDayOfWeek(): DayOfWeek {
  const jsDay = new Date().getDay(); // 0 = Sun
  const map: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[jsDay];
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
