import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  CalendarDays,
  Cloud,
  CloudOff,
  Flame,
  Settings,
  AlertTriangle,
} from 'lucide-react';
import { ActiveWorkout } from './components/ActiveWorkout';
import { OnboardingWizard } from './components/OnboardingWizard';
import { ProgramsTab } from './components/ProgramsTab';
import { SettingsTab } from './components/SettingsTab';
import { StatsTab } from './components/StatsTab';
import { TodayTab } from './components/TodayTab';
import { getEffectiveGoogleClientId } from './config';
import { generateAdaptiveProgram } from './engine/programGenerator';
import { applyProgressiveOverload, computeStreakDays } from './engine/progression';
import { extractHealthImportFromUrl, mergeHealthMetrics } from './services/appleHealth';
import {
  hasValidDriveToken,
  pushResolvedConflictToDrive,
  syncWithGoogleDrive,
} from './services/googleDrive';
import {
  createDefaultAppData,
  loadAppData,
  loadSyncMeta,
  saveAppData,
  saveSyncMeta,
} from './services/storage';
import {
  AppData,
  BenchmarkEntry,
  CompletedWorkout,
  DriveConflict,
  HealthMetricEntry,
  SyncMeta,
  UserProfile,
  WorkoutProgram,
  WorkoutSession,
  getTodayDateString,
} from './types';

type TabId = 'today' | 'programs' | 'stats' | 'settings';

export const App: React.FC = () => {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !loadAppData().onboardingCompleted);
  const [openBenchmarkFromToday, setOpenBenchmarkFromToday] = useState(false);

  const [activeWorkoutCtx, setActiveWorkoutCtx] = useState<{
    programId: string;
    session: WorkoutSession;
  } | null>(null);

  const [conflict, setConflict] = useState<DriveConflict | null>(null);
  const [driveConnectedNoBackup, setDriveConnectedNoBackup] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const persistData = useCallback((next: AppData, touchModified = true) => {
    const saved = saveAppData(next, touchModified);
    setData(saved);
    if (touchModified) {
      setSyncMeta((prev) => {
        const updated: SyncMeta = {
          ...prev,
          syncStatus: navigator.onLine ? 'pending' : 'offline',
          lastError: null,
        };
        saveSyncMeta(updated);
        return updated;
      });
    }
    return saved;
  }, []);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => {
      setSyncMeta((prev) => {
        const next: SyncMeta = {
          ...prev,
          syncStatus: prev.lastSyncedAt ? 'pending' : 'pending',
        };
        saveSyncMeta(next);
        return next;
      });
    };
    const onOffline = () => {
      setSyncMeta((prev) => {
        const next: SyncMeta = { ...prev, syncStatus: 'offline' };
        saveSyncMeta(next);
        return next;
      });
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-detect ?healthImport= in URL on boot
  useEffect(() => {
    const incoming = extractHealthImportFromUrl();
    if (incoming.length > 0) {
      setData((prev) => {
        const updated = {
          ...prev,
          healthMetrics: mergeHealthMetrics(prev.healthMetrics, incoming),
        };
        return saveAppData(updated, true);
      });
      notify(`${incoming.length} entrée(s) Apple Santé importée(s) !`);
    }
  }, [notify]);

  // Ensure a default program exists once onboarding is done
  useEffect(() => {
    if (data.onboardingCompleted && data.programs.length === 0) {
      const bm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
      if (bm) {
        const generated = generateAdaptiveProgram(data.profile, bm);
        persistData({ ...data, programs: [generated] }, true);
      }
    }
  }, [data, persistData]);

  const performDriveSync = useCallback(
    async (dataToSync: AppData, options?: { forceUpload?: boolean }) => {
      const clientId = getEffectiveGoogleClientId(dataToSync.settings.googleClientId);
      if (!clientId) {
        notify('Configure ton GOOGLE_CLIENT_ID dans Réglages pour synchroniser.');
        setActiveTab('settings');
        return;
      }
      setSyncMeta((prev) => {
        const n: SyncMeta = { ...prev, syncStatus: 'syncing', lastError: null };
        saveSyncMeta(n);
        return n;
      });

      try {
        const result = await syncWithGoogleDrive(dataToSync, clientId, {
          knownFileId: syncMeta.driveFileId,
          forceUpload: options?.forceUpload,
        });

        if (result.status === 'conflict' && result.conflict) {
          setConflict(result.conflict);
          setSyncMeta((prev) => {
            const n: SyncMeta = { ...prev, syncStatus: 'pending', driveFileId: result.driveFileId ?? prev.driveFileId };
            saveSyncMeta(n);
            return n;
          });
          return;
        }

        if (result.status === 'downloaded' && result.data) {
          const saved = saveAppData(result.data, false);
          setData(saved);
          notify('Données mises à jour depuis Google Drive.');
        } else if (result.status === 'uploaded') {
          notify('Synchronisé sur Google Drive !');
        } else {
          notify('Déjà à jour avec Google Drive.');
        }

        const syncedMeta: SyncMeta = {
          syncStatus: 'synced',
          lastSyncedAt: new Date().toISOString(),
          driveFileId: result.driveFileId ?? syncMeta.driveFileId,
          lastError: null,
        };
        setSyncMeta(syncedMeta);
        saveSyncMeta(syncedMeta);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur de synchro Google Drive.';
        const errMeta: SyncMeta = {
          ...syncMeta,
          syncStatus: navigator.onLine ? 'error' : 'offline',
          lastError: msg,
        };
        setSyncMeta(errMeta);
        saveSyncMeta(errMeta);
        notify(msg);
      }
    },
    [notify, syncMeta]
  );

  const handleSaveGoogleClientId = useCallback(
    (clientId: string) => {
      const cleanId = clientId.trim();
      persistData(
        {
          ...data,
          settings: {
            ...data.settings,
            googleClientId: cleanId,
          },
        },
        false
      );
    },
    [data, persistData]
  );

  const handleRestoredFromDrive = useCallback(
    (restoredData: AppData, driveFileId: string, usedClientId: string) => {
      const mergedClientId =
        usedClientId.trim() ||
        restoredData.settings.googleClientId.trim() ||
        getEffectiveGoogleClientId(data.settings.googleClientId);

      const merged: AppData = {
        ...restoredData,
        onboardingCompleted: true,
        settings: {
          ...restoredData.settings,
          googleClientId: mergedClientId,
        },
      };

      const saved = saveAppData(merged, false);
      setData(saved);
      const syncedMeta: SyncMeta = {
        syncStatus: 'synced',
        lastSyncedAt: new Date().toISOString(),
        driveFileId,
        lastError: null,
      };
      setSyncMeta(syncedMeta);
      saveSyncMeta(syncedMeta);
      setDriveConnectedNoBackup(false);
      setConflict(null);
      setShowOnboarding(false);
      setActiveTab('today');
      notify('Profil et historique restaurés depuis Google Drive');
    },
    [data.settings.googleClientId, notify]
  );

  const handleImportedJsonFromOnboarding = useCallback(
    (importedData: AppData) => {
      const mergedClientId =
        importedData.settings.googleClientId.trim() ||
        getEffectiveGoogleClientId(data.settings.googleClientId);

      const merged: AppData = {
        ...importedData,
        onboardingCompleted: true,
        settings: {
          ...importedData.settings,
          googleClientId: mergedClientId,
        },
      };

      persistData(merged, true);
      setDriveConnectedNoBackup(false);
      setShowOnboarding(false);
      setActiveTab('today');
      notify('Sauvegarde JSON restaurée avec succès !');
    },
    [data.settings.googleClientId, notify, persistData]
  );

  const handleOnboardingComplete = async (res: {
    profile: UserProfile;
    benchmark: BenchmarkEntry;
    program: WorkoutProgram;
    photoBaselineDate: string | null;
  }) => {
    const nextBenchmarks =
      data.onboardingCompleted
        ? [...data.benchmarksHistory, res.benchmark]
        : [res.benchmark];

    const today = getTodayDateString();
    const nextWeightHist = data.bodyTracking.weightHistory.some((w) => w.date === today)
      ? data.bodyTracking.weightHistory.map((w) =>
          w.date === today ? { ...w, weightKg: res.profile.weightKg } : w
        )
      : [...data.bodyTracking.weightHistory, { date: today, weightKg: res.profile.weightKg }];

    const shouldAutoSyncDrive =
      !data.onboardingCompleted && (driveConnectedNoBackup || hasValidDriveToken());

    const next: AppData = {
      ...data,
      onboardingCompleted: true,
      profile: res.profile,
      benchmarksHistory: nextBenchmarks,
      bodyTracking: {
        ...data.bodyTracking,
        weightHistory: nextWeightHist,
        photoBaselineDate: res.photoBaselineDate,
      },
      programs: [res.program, ...data.programs.filter((p) => p.id !== res.program.id)],
    };

    const saved = persistData(next, true);
    setDriveConnectedNoBackup(false);
    setShowOnboarding(false);
    setActiveTab('today');

    if (shouldAutoSyncDrive && getEffectiveGoogleClientId(saved.settings.googleClientId)) {
      await performDriveSync(saved, { forceUpload: true });
    } else {
      notify('Programme personnalisé généré !');
    }
  };

  const handleFinishWorkout = async (
    completed: CompletedWorkout,
    shouldSyncDrive: boolean
  ) => {
    const overload = applyProgressiveOverload(data.programs, data.personalRecords, completed);
    const enrichedWorkout: CompletedWorkout = {
      ...completed,
      personalRecordsHit: overload.personalRecordsHit,
      nextAdjustmentsSummary: overload.nextAdjustmentsSummary,
    };

    const nextHistory = [enrichedWorkout, ...data.workoutHistory];
    const next: AppData = {
      ...data,
      programs: overload.updatedPrograms,
      personalRecords: overload.updatedPersonalRecords,
      workoutHistory: nextHistory,
      dailyGoals: {
        ...data.dailyGoals,
        streakDays: computeStreakDays(nextHistory),
      },
    };

    const saved = persistData(next, true);
    setActiveWorkoutCtx(null);
    setActiveTab('today');

    if (shouldSyncDrive) {
      await performDriveSync(saved);
    } else {
      notify('Séance sauvegardée en local !');
    }
  };

  // Onboarding screen
  if (showOnboarding) {
    const latestBm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
    return (
      <OnboardingWizard
        initialProfile={data.profile}
        initialBenchmark={latestBm}
        initialPhotoDate={data.bodyTracking.photoBaselineDate}
        isFirstVisit={!data.onboardingCompleted}
        googleClientId={getEffectiveGoogleClientId(data.settings.googleClientId)}
        driveConnectedNoBackup={driveConnectedNoBackup}
        onSaveGoogleClientId={handleSaveGoogleClientId}
        onRestoredFromDrive={handleRestoredFromDrive}
        onDriveConnectedNoBackup={(usedClientId) => {
          handleSaveGoogleClientId(usedClientId);
          setDriveConnectedNoBackup(true);
        }}
        onImportedJson={handleImportedJsonFromOnboarding}
        onComplete={handleOnboardingComplete}
        onCancel={data.onboardingCompleted ? () => setShowOnboarding(false) : undefined}
      />
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#0f111a] text-slate-100">
      {/* Top compact status bar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/70 bg-[#0f111a]/92 px-4 pb-2.5 safe-top backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-blue-600 text-xs font-black text-slate-950">
              P
            </span>
            <span className="text-base font-extrabold tracking-tight text-white">PulseFit</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className="flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#161925] px-2.5 py-1 text-[11px] font-semibold"
          >
            {syncMeta.syncStatus === 'offline' ? (
              <>
                <CloudOff className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-slate-300">Hors-ligne</span>
              </>
            ) : syncMeta.syncStatus === 'synced' ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Synchronisé</span>
              </>
            ) : (
              <>
                <Cloud className="h-3.5 w-3.5 text-amber-400" />
                <span className="text-amber-300">En attente</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main content area */}
      <main
        className="mx-auto w-full max-w-lg flex-1 px-4 pt-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 88px)' }}
      >
        {activeTab === 'today' && (
          <TodayTab
            data={data}
            onStartSession={(programId, session) => setActiveWorkoutCtx({ programId, session })}
            onIncrementDailyChallenge={(delta) => {
              const today = getTodayDateString();
              const baseCount =
                data.dailyGoals.lastChallengeDate === today ? data.dailyGoals.todayCount : 0;
              persistData(
                {
                  ...data,
                  dailyGoals: {
                    ...data.dailyGoals,
                    todayCount: baseCount + delta,
                    lastChallengeDate: today,
                  },
                },
                true
              );
            }}
            onOpenStatsTab={(openBm) => {
              setOpenBenchmarkFromToday(Boolean(openBm));
              setActiveTab('stats');
            }}
            onOpenProgramsTab={() => setActiveTab('programs')}
          />
        )}

        {activeTab === 'programs' && (
          <ProgramsTab
            data={data}
            onStartSession={(programId, session) => setActiveWorkoutCtx({ programId, session })}
            onRegenerateProgram={() => {
              const bm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
              const nextProg = generateAdaptiveProgram(data.profile, bm);
              persistData({ ...data, programs: [nextProg] }, true);
              notify('Programme adaptatif régénéré !');
            }}
            onUpdateSession={(programId, updatedSession) => {
              persistData(
                {
                  ...data,
                  programs: data.programs.map((p) =>
                    p.id === programId
                      ? {
                          ...p,
                          sessions: p.sessions.map((s) =>
                            s.id === updatedSession.id ? updatedSession : s
                          ),
                        }
                      : p
                  ),
                },
                true
              );
            }}
          />
        )}

        {activeTab === 'stats' && (
          <StatsTab
            data={data}
            initialOpenBenchmark={openBenchmarkFromToday}
            onAddWeight={(weightKg) => {
              const today = getTodayDateString();
              const hist = data.bodyTracking.weightHistory.filter((w) => w.date !== today);
              persistData(
                {
                  ...data,
                  profile: { ...data.profile, weightKg },
                  bodyTracking: {
                    ...data.bodyTracking,
                    weightHistory: [...hist, { date: today, weightKg }].sort((a, b) =>
                      a.date.localeCompare(b.date)
                    ),
                  },
                },
                true
              );
              notify(`Poids mis à jour : ${weightKg} kg`);
            }}
            onAddBenchmark={(entry) => {
              const next = {
                ...data,
                benchmarksHistory: [...data.benchmarksHistory, entry],
              };
              persistData(next, true);
              setOpenBenchmarkFromToday(false);
              notify('Nouveau bilan des max enregistré !');
            }}
            onCompletePhotoMilestone={(id) => {
              persistData(
                {
                  ...data,
                  bodyTracking: {
                    ...data.bodyTracking,
                    photoMilestonesCompleted: [
                      ...data.bodyTracking.photoMilestonesCompleted,
                      id,
                    ],
                  },
                },
                true
              );
              notify('Jalon photo marqué comme fait !');
            }}
            onSetPhotoBaselineToday={() => {
              persistData(
                {
                  ...data,
                  bodyTracking: {
                    ...data.bodyTracking,
                    photoBaselineDate: getTodayDateString(),
                  },
                },
                true
              );
              notify('Date de référence Photo Jour 1 enregistrée.');
            }}
            onImportHealthMetrics={(entries: HealthMetricEntry[]) => {
              persistData(
                {
                  ...data,
                  healthMetrics: mergeHealthMetrics(data.healthMetrics, entries),
                },
                true
              );
              notify(`${entries.length} entrée(s) Santé importée(s) !`);
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            data={data}
            syncMeta={syncMeta}
            onUpdateSettings={(patch) =>
              persistData({ ...data, settings: { ...data.settings, ...patch } }, true)
            }
            onToggleSilentMode={() => {
              const nextProfile = { ...data.profile, silentMode: !data.profile.silentMode };
              const bm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
              const nextProg = generateAdaptiveProgram(nextProfile, bm);
              persistData({ ...data, profile: nextProfile, programs: [nextProg] }, true);
              notify(
                nextProfile.silentMode
                  ? 'Mode silencieux activé · programme adapté.'
                  : 'Mode silencieux désactivé.'
              );
            }}
            onSyncNow={() => performDriveSync(data)}
            onImportData={(newData) => {
              persistData(newData, true);
              setShowOnboarding(!newData.onboardingCompleted);
            }}
            onRelaunchOnboarding={() => setShowOnboarding(true)}
            onResetAll={() => {
              const fresh = createDefaultAppData();
              saveAppData(fresh, true);
              setData(fresh);
              setShowOnboarding(true);
              notify('Données locales réinitialisées.');
            }}
          />
        )}
      </main>

      {/* Fixed iOS Bottom Tab Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800/90 bg-[#0f111a]/95 backdrop-blur-xl"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 pt-2">
          {(
            [
              { id: 'today', label: "Aujourd'hui", icon: Flame },
              { id: 'programs', label: 'Programmes', icon: CalendarDays },
              { id: 'stats', label: 'Stats', icon: BarChart3 },
              { id: 'settings', label: 'Réglages', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setOpenBenchmarkFromToday(false);
                  setActiveTab(tab.id);
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl transition ${
                  active ? 'text-cyan-400' : 'text-slate-500'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'scale-105' : ''}`} />
                <span className="text-[11px] font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Workout Fullscreen Overlay */}
      {activeWorkoutCtx && (
        <ActiveWorkout
          data={data}
          programId={activeWorkoutCtx.programId}
          session={activeWorkoutCtx.session}
          onFinishWorkout={handleFinishWorkout}
          onCancel={() => setActiveWorkoutCtx(null)}
          onToggleSound={() =>
            persistData(
              {
                ...data,
                settings: { ...data.settings, soundEnabled: !data.settings.soundEnabled },
              },
              true
            )
          }
        />
      )}

      {/* Drive Conflict Resolution Modal */}
      {conflict &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] m-0 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="relative z-10 w-full max-w-md space-y-4 rounded-2xl border border-amber-500/40 bg-[#161925] p-5 text-white shadow-2xl opacity-100">
              <div className="flex items-center gap-2.5 text-amber-300">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h2 className="text-lg font-bold">Conflit de synchronisation</h2>
              </div>
              <p className="text-sm text-slate-300">
                Les données locales et Google Drive ont divergé. Choisis quelle version conserver :
              </p>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl bg-[#0f111a] p-3">
                  <p className="font-bold text-cyan-300">Appareil local</p>
                  <p className="text-slate-400">
                    {conflict.localData.workoutHistory.length} séances ·{' '}
                    {new Date(conflict.localData.lastModified).toLocaleString('fr-FR')}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0f111a] p-3">
                  <p className="font-bold text-emerald-300">Google Drive</p>
                  <p className="text-slate-400">
                    {conflict.remoteData.workoutHistory.length} séances ·{' '}
                    {new Date(conflict.remoteData.lastModified).toLocaleString('fr-FR')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await pushResolvedConflictToDrive(
                      conflict.localData,
                      conflict.driveFileId,
                      getEffectiveGoogleClientId(data.settings.googleClientId)
                    );
                    setConflict(null);
                    const syncedMeta: SyncMeta = {
                      syncStatus: 'synced',
                      lastSyncedAt: new Date().toISOString(),
                      driveFileId: conflict.driveFileId,
                      lastError: null,
                    };
                    setSyncMeta(syncedMeta);
                    saveSyncMeta(syncedMeta);
                    notify('Version locale envoyée sur Google Drive.');
                  }}
                  className="min-h-[48px] rounded-xl bg-cyan-500 text-xs font-extrabold text-slate-950"
                >
                  Garder Local
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const saved = saveAppData(conflict.remoteData, false);
                    setData(saved);
                    setConflict(null);
                    const syncedMeta: SyncMeta = {
                      syncStatus: 'synced',
                      lastSyncedAt: new Date().toISOString(),
                      driveFileId: conflict.driveFileId,
                      lastError: null,
                    };
                    setSyncMeta(syncedMeta);
                    saveSyncMeta(syncedMeta);
                    notify('Version Google Drive restaurée.');
                  }}
                  className="min-h-[48px] rounded-xl bg-emerald-500 text-xs font-extrabold text-slate-950"
                >
                  Garder Drive
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Toast */}
      {toast && (
        <div
          className="fixed inset-x-4 z-50 mx-auto max-w-sm rounded-2xl border border-cyan-500/40 bg-slate-900/95 px-4 py-3 text-center text-sm font-semibold text-white shadow-2xl"
          style={{ bottom: 'calc(env(safe-area-inset-bottom) + 84px)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
