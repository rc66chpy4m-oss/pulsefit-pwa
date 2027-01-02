import {
  DEFAULT_APPLE_SHORTCUT_NAME,
  DEFAULT_GOOGLE_CLIENT_ID,
  SCHEMA_VERSION,
  STORAGE_KEY,
  SYNC_META_KEY,
} from '../config';
import { AppData, EquipmentItem, PlannedExercise, SyncMeta, WorkoutProgram, getTodayDateString } from '../types';
import { isNative, mirrorData, shareTextFile } from './native';

export function createDefaultAppData(): AppData {
  const nowIso = new Date().toISOString();
  const today = getTodayDateString();
  return {
    schemaVersion: SCHEMA_VERSION,
    lastModified: nowIso,
    onboardingCompleted: false,
    profile: {
      name: '',
      age: 22,
      weightKg: 68,
      heightCm: 175,
      dailyActivity: 'moderate',
      sittingHoursPerDay: '4_7h',
      experienceLevel: 'beginner',
      goal: 'muscle',
      skillGoal: 'none',
      focusAreas: ['full_body'],
      homeNoEquipmentOnly: true,
      equipment: ['bodyweight'],
      spaceAvailable: 'small_room',
      silentMode: true,
      sensitiveJoints: [],
      mobilityAssessment: {
        hamstrings: 'medium',
        squatDepth: 'good',
        overheadShoulders: 'medium',
      },
      cardioLevel: 'moderate',
      preferredDays: ['mon', 'wed', 'fri'],
      otherSports: [],
      sessionDurationMin: 30,
      preferredTimeOfDay: 'evening',
      recovery: {
        sleepHours: '7_8h',
        stressLevel: 'moderate',
        nutritionQuality: 'ok',
      },
      preferences: {
        trainingStyle: 'classic',
        variety: 'stable_progression',
        intensityPreference: 'steady',
        includeWarmup: true,
        includeCooldown: true,
      },
      createdAt: nowIso,
    },
    benchmarksHistory: [
      {
        date: today,
        pushupsMax: 12,
        pushupsVariant: 'standard',
        squatsMax: 25,
        plankMaxSec: 45,
        pullupsMax: null,
        cardioLevel: 'moderate',
        customExercises: [],
      },
    ],
    bodyTracking: {
      weightHistory: [{ date: today, weightKg: 68 }],
      photoBaselineDate: null,
      photoMilestonesCompleted: [],
    },
    settings: {
      googleClientId: DEFAULT_GOOGLE_CLIENT_ID,
      appleShortcutName: DEFAULT_APPLE_SHORTCUT_NAME,
      soundEnabled: true,
      defaultRestSeconds: 75,
      autoHealthSync: true,
    },
    dailyGoals: {
      targetRepsChallenge: 60,
      challengeExercise: 'Pompes',
      todayCount: 0,
      lastChallengeDate: today,
      streakDays: 0,
    },
    programs: [],
    workoutHistory: [],
    personalRecords: {},
    healthMetrics: [],
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return migrateAndMerge(parsed);
  } catch {
    return createDefaultAppData();
  }
}

export function migrateAndMerge(parsed: Partial<AppData>): AppData {
  const def = createDefaultAppData();
  const merged: AppData = {
    ...def,
    ...parsed,
    schemaVersion: SCHEMA_VERSION,
    profile: {
      ...def.profile,
      ...(parsed.profile ?? {}),
      mobilityAssessment: {
        ...def.profile.mobilityAssessment,
        ...(parsed.profile?.mobilityAssessment ?? {}),
      },
      recovery: {
        ...def.profile.recovery,
        ...(parsed.profile?.recovery ?? {}),
      },
      preferences: {
        ...def.profile.preferences,
        ...(parsed.profile?.preferences ?? {}),
      },
    },
    bodyTracking: {
      ...def.bodyTracking,
      ...(parsed.bodyTracking ?? {}),
    },
    settings: {
      ...def.settings,
      ...(parsed.settings ?? {}),
    },
    dailyGoals: {
      ...def.dailyGoals,
      ...(parsed.dailyGoals ?? {}),
    },
    benchmarksHistory: Array.isArray(parsed.benchmarksHistory) && parsed.benchmarksHistory.length > 0
      ? parsed.benchmarksHistory
      : def.benchmarksHistory,
    programs: Array.isArray(parsed.programs) ? parsed.programs : [],
    workoutHistory: Array.isArray(parsed.workoutHistory) ? parsed.workoutHistory : [],
    personalRecords: parsed.personalRecords && typeof parsed.personalRecords === 'object'
      ? parsed.personalRecords
      : {},
    healthMetrics: Array.isArray(parsed.healthMetrics) ? parsed.healthMetrics : [],
  };

  merged.programs = withoutUnavailableBand(merged.programs, merged.profile.equipment);

  // Reset daily challenge counter if day changed
  const today = getTodayDateString();
  if (merged.dailyGoals.lastChallengeDate !== today) {
    merged.dailyGoals.todayCount = 0;
    merged.dailyGoals.lastChallengeDate = today;
  }

  return merged;
}

/**
 * This exercise used to be listed with a towel but needs a band. Programs generated for people
 * without a band get its bodyweight equivalent; exercises added by hand are left alone.
 */
function withoutUnavailableBand(programs: WorkoutProgram[], equipment: EquipmentItem[]): WorkoutProgram[] {
  const outdated = (pe: PlannedExercise) => pe.exerciseId === 'towel_isometric_row' && pe.id.startsWith('m_');
  if (equipment.includes('bands') || !programs.some((p) => p.sessions.some((s) => s.exercises.some(outdated)))) {
    return programs;
  }
  return programs.map((program) => ({
    ...program,
    sessions: program.sessions.map((session) => ({
      ...session,
      exercises: session.exercises.flatMap((pe) => {
        if (!outdated(pe)) return [pe];
        if (session.exercises.some((other) => other.exerciseId === 'wyt_floor')) return [];
        return [{ ...pe, exerciseId: 'wyt_floor', targetValue: 10 }];
      }),
    })),
  }));
}

export function saveAppData(data: AppData, touchModified = true): AppData {
  const toSave: AppData = touchModified
    ? { ...data, lastModified: new Date().toISOString(), schemaVersion: SCHEMA_VERSION }
    : { ...data, schemaVersion: SCHEMA_VERSION };
  try {
    const json = JSON.stringify(toSave);
    if (isNative()) mirrorData(json);
    localStorage.setItem(STORAGE_KEY, json);
  } catch (err) {
    console.warn('localStorage save error', err);
  }
  return toSave;
}

export function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) {
      return {
        syncStatus: navigator.onLine ? 'pending' : 'offline',
        lastSyncedAt: null,
        driveFileId: null,
        lastError: null,
      };
    }
    const parsed = JSON.parse(raw) as SyncMeta;
    return {
      ...parsed,
      syncStatus: navigator.onLine ? parsed.syncStatus : 'offline',
    };
  } catch {
    return {
      syncStatus: navigator.onLine ? 'pending' : 'offline',
      lastSyncedAt: null,
      driveFileId: null,
      lastError: null,
    };
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

/** Resolves to false when the person gave up */
export async function exportDataAsJsonFile(data: AppData): Promise<boolean> {
  const name = `sport_pwa_data_${getTodayDateString()}.json`;
  const json = JSON.stringify(data, null, 2);
  if (isNative()) return shareTextFile(name, json);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export function parseImportedJson(rawText: string): { data: AppData | null; error: string | null } {
  try {
    const parsed = JSON.parse(rawText) as Partial<AppData>;
    if (!parsed || typeof parsed !== 'object') {
      return { data: null, error: 'Le fichier JSON est invalide.' };
    }
    if (!parsed.profile && !parsed.workoutHistory && !parsed.benchmarksHistory) {
      return { data: null, error: 'Ce fichier ne ressemble pas à une sauvegarde PulseFit.' };
    }
    return { data: migrateAndMerge(parsed), error: null };
  } catch {
    return { data: null, error: 'Impossible de lire le JSON (syntaxe incorrecte).' };
  }
}
