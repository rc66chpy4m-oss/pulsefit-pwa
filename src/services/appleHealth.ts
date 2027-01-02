import { CompletedWorkout, HealthMetricEntry, getTodayDateString } from '../types';
import { copyNative, isNative } from './native';

export interface AppleHealthExportPayload {
  workoutType: string;
  startDate: string;
  durationMinutes: number;
  estimatedCalories: number;
  totalReps: number;
  notes: string;
}

export function buildAppleHealthPayload(workout: CompletedWorkout): AppleHealthExportPayload {
  const startMs = Date.parse(workout.date) - workout.durationMinutes * 60_000;
  const prNote =
    workout.personalRecordsHit.length > 0
      ? ` | Records: ${workout.personalRecordsHit.join(', ')}`
      : '';
  return {
    workoutType: 'Functional Strength Training',
    startDate: new Date(Number.isFinite(startMs) ? startMs : Date.now()).toISOString(),
    durationMinutes: Math.max(1, Math.round(workout.durationMinutes)),
    estimatedCalories: Math.max(10, Math.round(workout.estimatedCalories)),
    totalReps: workout.totalReps,
    notes: `PulseFit — ${workout.sessionTitle} (${workout.exercises.length} exos)${prNote}`,
  };
}

export function buildShortcutUrl(shortcutName: string, payload: AppleHealthExportPayload): string {
  const cleanName = encodeURIComponent((shortcutName || 'LogSportSante').trim());
  const jsonText = encodeURIComponent(JSON.stringify(payload));
  return `shortcuts://run-shortcut?name=${cleanName}&input=text&text=${jsonText}`;
}

export async function sendWorkoutToAppleHealth(
  workout: CompletedWorkout,
  shortcutName: string
): Promise<{ ok: boolean; copiedToClipboard: boolean; url: string }> {
  const payload = buildAppleHealthPayload(workout);
  const url = buildShortcutUrl(shortcutName, payload);
  let copied = false;

  if (isNative()) {
    copied = await copyNative(JSON.stringify(payload)).then(
      () => true,
      () => false
    );
  } else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
      copied = true;
    } catch {
      copied = false;
    }
  }

  try {
    window.location.href = url;
    return { ok: true, copiedToClipboard: copied, url };
  } catch {
    return { ok: false, copiedToClipboard: copied, url };
  }
}

/** Resolves to true when the phone really left for Shortcuts, which is all an app can know about it */
export function leftForShortcuts(waitMs = 15_000): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (left: boolean) => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onChange);
      resolve(left);
    };
    const onChange = () => {
      if (document.hidden) finish(true);
    };
    const timer = window.setTimeout(() => finish(false), waitMs);
    document.addEventListener('visibilitychange', onChange);
    onChange();
  });
}

/**
 * Décode un import Apple Santé depuis JSON brut, JSON URL-encodé ou Base64.
 */
export function parseHealthImport(rawInput: string): {
  entries: HealthMetricEntry[];
  error: string | null;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { entries: [], error: 'Aucune donnée santé fournie.' };
  }

  const candidates: string[] = [trimmed];
  try {
    candidates.push(decodeURIComponent(trimmed));
  } catch {
    // ignore
  }
  try {
    const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(b64);
    candidates.push(decoded);
  } catch {
    // ignore
  }

  let parsed: unknown = null;
  for (const c of candidates) {
    try {
      parsed = JSON.parse(c);
      break;
    } catch {
      continue;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      entries: [],
      error:
        'Format non reconnu. Colle un JSON du type {"date":"2026-12-31","steps":8420,"restingHeartRate":62,"activeCalories":420}.',
    };
  }

  const list = Array.isArray(parsed) ? parsed : [parsed];
  const entries: HealthMetricEntry[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const dateStr =
      typeof obj.date === 'string' && obj.date.length >= 10
        ? obj.date.slice(0, 10)
        : getTodayDateString();
    const num = (v: unknown): number | undefined => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };

    const externalWorkouts = Array.isArray(obj.externalWorkouts)
      ? obj.externalWorkouts
          .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
          .map((w) => ({
            type: String(w.type ?? w.workoutType ?? 'Activité'),
            durationMinutes: Math.max(1, Number(w.durationMinutes ?? w.duration ?? 20)),
            calories: num(w.calories ?? w.estimatedCalories),
          }))
      : obj.workoutType
      ? [
          {
            type: String(obj.workoutType),
            durationMinutes: Math.max(1, Number(obj.durationMinutes ?? 20)),
            calories: num(obj.calories ?? obj.activeCalories),
          },
        ]
      : undefined;

    entries.push({
      id: `hm_${dateStr}_${Math.random().toString(36).slice(2, 7)}`,
      date: dateStr,
      source: String(obj.source ?? 'Apple Santé'),
      steps: num(obj.steps ?? obj.pas),
      restingHeartRate: num(obj.restingHeartRate ?? obj.rhr ?? obj.fcRepos),
      avgHeartRate: num(obj.avgHeartRate ?? obj.heartRate ?? obj.fcMoyenne),
      activeCalories: num(obj.activeCalories ?? obj.calories),
      sleepMinutes: num(obj.sleepMinutes ?? obj.sleepMin),
      externalWorkouts,
    });
  }

  if (entries.length === 0) {
    return { entries: [], error: 'Aucune entrée santé valide trouvée dans ce bloc.' };
  }

  return { entries, error: null };
}

/** From the address the iPhone app was opened with: pulsefit://?healthImport=… */
export function readHealthImport(url: string): HealthMetricEntry[] {
  const query = url.indexOf('?');
  const raw = query < 0 ? null : new URLSearchParams(url.slice(query)).get('healthImport');
  return raw ? parseHealthImport(raw).entries : [];
}

export function extractHealthImportFromUrl(): HealthMetricEntry[] {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('healthImport');
    if (!raw) return [];
    const { entries } = parseHealthImport(raw);
    if (entries.length > 0) {
      params.delete('healthImport');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
    return entries;
  } catch {
    return [];
  }
}

export function mergeHealthMetrics(
  existing: HealthMetricEntry[],
  incoming: HealthMetricEntry[]
): HealthMetricEntry[] {
  const byDate = new Map<string, HealthMetricEntry>();
  for (const e of existing) {
    byDate.set(e.date, { ...e });
  }
  for (const inc of incoming) {
    const prev = byDate.get(inc.date);
    if (!prev) {
      byDate.set(inc.date, inc);
    } else {
      byDate.set(inc.date, {
        ...prev,
        source: inc.source ?? prev.source,
        steps: inc.steps ?? prev.steps,
        restingHeartRate: inc.restingHeartRate ?? prev.restingHeartRate,
        avgHeartRate: inc.avgHeartRate ?? prev.avgHeartRate,
        activeCalories: inc.activeCalories ?? prev.activeCalories,
        sleepMinutes: inc.sleepMinutes ?? prev.sleepMinutes,
        externalWorkouts: [
          ...(prev.externalWorkouts ?? []),
          ...(inc.externalWorkouts ?? []),
        ],
      });
    }
  }
  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}
