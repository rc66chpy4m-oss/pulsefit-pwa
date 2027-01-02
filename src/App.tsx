import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { SideNav, TabBar, TabId, TopBar } from './components/AppNav';
import { TodayTab } from './components/TodayTab';
import { getEffectiveGoogleClientId } from './config';
import { getExerciseById } from './data/exercises';
import { generateAdaptiveProgram } from './engine/programGenerator';
import { saveMaxTest } from './engine/maxTest';
import { applyProgressiveOverload, computeStreakDays } from './engine/progression';
import { lazyView, whenIdle } from './lib/lazyView';
import { useThemePreference } from './lib/theme';
import { ActiveWorkoutSnapshot, clearActiveWorkout, loadActiveWorkout } from './services/activeWorkoutStore';
import {
  extractHealthImportFromUrl,
  leftForShortcuts,
  mergeHealthMetrics,
  readHealthImport,
  sendWorkoutToAppleHealth,
} from './services/appleHealth';
import { unlockAudio } from './services/audio';
import {
  clearDriveToken,
  connectWithoutUpload,
  hasValidDriveToken,
  pushResolvedConflictToDrive,
  syncWithGoogleDrive,
} from './services/googleDrive';
import { isNative, onNativeUrl } from './services/native';
import { unlockVoice } from './services/voice';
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
import { AlertDialog } from './ui/Sheet';
import { Toast, useToast } from './ui/Toast';

const OnboardingWizard = lazyView(() =>
  import('./components/OnboardingWizard').then((m) => m.OnboardingWizard)
);
const ActiveWorkout = lazyView(() => import('./components/ActiveWorkout').then((m) => m.ActiveWorkout));
const ProgramsTab = lazyView(() => import('./components/ProgramsTab').then((m) => m.ProgramsTab));
const StatsTab = lazyView(() => import('./components/StatsTab').then((m) => m.StatsTab));
const SettingsTab = lazyView(() => import('./components/SettingsTab').then((m) => m.SettingsTab));

const CameraLab = lazyView(() => import('./components/CameraLab').then((m) => m.CameraLab));

interface WorkoutLaunch {
  programId: string;
  session: WorkoutSession;
  resume?: ActiveWorkoutSnapshot;
  /** Workout led by the camera */
  camera?: boolean;
}

const VersionList: React.FC<{ local: AppData; remote: AppData }> = ({ local, remote }) => (
  <dl className="mt-4 space-y-2 text-sub">
    {(
      [
        ['Appareil local', local],
        ['Google Drive', remote],
      ] as const
    ).map(([label, version]) => (
      <div key={label} className="rounded-ctl bg-raised px-3.5 py-2.5">
        <dt className="font-semibold text-ink">{label}</dt>
        <dd className="tnum text-ink-2">
          {version.workoutHistory.length} séances · {new Date(version.lastModified).toLocaleString('fr-FR')}
        </dd>
      </div>
    ))}
  </dl>
);

export const App: React.FC = () => {
  const [data, setData] = useState<AppData>(() => loadAppData());
  /** Always the last saved version, for what happens while another app is in front */
  const latestData = useRef(data);
  latestData.current = data;
  const [syncMeta, setSyncMeta] = useState<SyncMeta>(() => loadSyncMeta());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !data.onboardingCompleted);
  const [openBenchmarkFromToday, setOpenBenchmarkFromToday] = useState(false);
  const [theme, setTheme] = useThemePreference();

  const [workout, setWorkout] = useState<WorkoutLaunch | null>(null);
  const [pausedWorkout, setPausedWorkout] = useState<ActiveWorkoutSnapshot | null>(() => loadActiveWorkout());
  /** Camera outside a workout */
  const [cameraLab, setCameraLab] = useState<'menu' | 'challenge' | null>(null);
  const [launchToConfirm, setLaunchToConfirm] = useState<WorkoutLaunch | null>(null);

  const [conflict, setConflict] = useState<DriveConflict | null>(null);
  const [driveConnectedNoBackup, setDriveConnectedNoBackup] = useState(false);
  /** Backup found after connecting without upload, waiting for the user's choice */
  const [foundBackup, setFoundBackup] = useState<{ data: AppData; fileId: string; clientId: string } | null>(null);
  const { message: toast, notify } = useToast();

  const selectTab = useCallback((tab: TabId) => {
    setOpenBenchmarkFromToday(false);
    setActiveTab(tab);
    window.scrollTo(0, 0);
  }, []);

  const persistData = useCallback((next: AppData, touchModified = true) => {
    const saved = saveAppData(next, touchModified);
    latestData.current = saved;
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
    const setStatus = (syncStatus: SyncMeta['syncStatus']) =>
      setSyncMeta((prev) => {
        const next: SyncMeta = { ...prev, syncStatus };
        saveSyncMeta(next);
        return next;
      });
    const onOnline = () => setStatus('pending');
    const onOffline = () => setStatus('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Auto-detect ?healthImport= in URL on boot
  useEffect(() => {
    const receive = (incoming: HealthMetricEntry[]) => {
      if (incoming.length === 0) return;
      setData((prev) => {
        const updated = {
          ...prev,
          healthMetrics: mergeHealthMetrics(prev.healthMetrics, incoming),
        };
        return saveAppData(updated, true);
      });
      notify(`${incoming.length} entrée(s) Apple Santé importée(s) !`);
    };
    receive(extractHealthImportFromUrl());
    return isNative() ? onNativeUrl((url) => receive(readHealthImport(url))) : undefined;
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

  // Load the other views while idle, so switching tabs never waits for the network
  useEffect(() => {
    if (showOnboarding) return;
    whenIdle(() => {
      ProgramsTab.preload();
      ActiveWorkout.preload();
      CameraLab.preload();
      StatsTab.preload();
      SettingsTab.preload();
    });
  }, [showOnboarding]);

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

        markSynced(result.driveFileId ?? syncMeta.driveFileId);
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

  function markSynced(driveFileId: string | null) {
    const syncedMeta: SyncMeta = {
      syncStatus: 'synced',
      lastSyncedAt: new Date().toISOString(),
      driveFileId,
      lastError: null,
    };
    setSyncMeta(syncedMeta);
    saveSyncMeta(syncedMeta);
  }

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
      markSynced(driveFileId);
      setDriveConnectedNoBackup(false);
      setConflict(null);
      setShowOnboarding(false);
      setActiveTab('today');
      notify('Profil et historique restaurés depuis Google Drive');
    },
    [data.settings.googleClientId, notify]
  );

  const handleConnectOnly = async (clientId: string) => {
    if (!clientId) {
      notify('Configure ton GOOGLE_CLIENT_ID dans Réglages pour te connecter.');
      return;
    }
    try {
      const result = await connectWithoutUpload(clientId);
      handleSaveGoogleClientId(clientId);
      setSyncMeta((prev) => {
        // The file of a previous account must not be reused with this one
        const next: SyncMeta = { ...prev, syncStatus: 'pending', driveFileId: result.driveFileId ?? null, lastError: null };
        saveSyncMeta(next);
        return next;
      });
      if (result.found && result.data && result.driveFileId) {
        setFoundBackup({ data: result.data, fileId: result.driveFileId, clientId });
      } else {
        notify('Connecté à Google. Aucune sauvegarde sur ce compte, rien n’a été envoyé.');
      }
    } catch (err) {
      const lastError = err instanceof Error ? err.message : 'Connexion Google impossible pour le moment.';
      setSyncMeta((prev) => {
        const next: SyncMeta = { ...prev, lastError };
        saveSyncMeta(next);
        return next;
      });
      notify(lastError);
    }
  };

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
    const nextBenchmarks = data.onboardingCompleted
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
    selectTab('today');

    if (shouldAutoSyncDrive && getEffectiveGoogleClientId(saved.settings.googleClientId)) {
      await performDriveSync(saved, { forceUpload: true });
    } else {
      notify('Programme personnalisé généré !');
    }
  };

  const openWorkout = (launch: WorkoutLaunch) => {
    setLaunchToConfirm(null);
    setPausedWorkout(null);
    if (!launch.resume) clearActiveWorkout();
    setWorkout(launch);
  };

  const requestWorkout = (programId: string, session: WorkoutSession, camera = false) => {
    if (!session.exercises.some((pe) => getExerciseById(pe.exerciseId))) {
      notify('Cette séance est vide : ajoute des exercices dans l’Éditeur.');
      return;
    }
    if (pausedWorkout) setLaunchToConfirm({ programId, session, camera });
    else openWorkout({ programId, session, camera });
  };

  const addToChallenge = (delta: number) => {
    const today = getTodayDateString();
    const baseCount = data.dailyGoals.lastChallengeDate === today ? data.dailyGoals.todayCount : 0;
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
  };

  const openCameraLab = (start: 'menu' | 'challenge') => {
    // Inside the tap: iOS only allows sound and voice from there
    unlockAudio();
    unlockVoice();
    setCameraLab(start);
  };

  const discardPausedWorkout = () => {
    clearActiveWorkout();
    setPausedWorkout(null);
  };

  /** As soon as the last set is done: closing the app right after loses nothing */
  const saveWorkout = (completed: CompletedWorkout) => {
    const current = latestData.current;
    clearActiveWorkout();
    if (current.workoutHistory.some(({ id }) => id === completed.id)) return;
    const overload = applyProgressiveOverload(current.programs, current.personalRecords, completed);
    const enrichedWorkout: CompletedWorkout = {
      ...completed,
      personalRecordsHit: overload.personalRecordsHit,
      nextAdjustmentsSummary: overload.nextAdjustmentsSummary,
    };

    const nextHistory = [enrichedWorkout, ...current.workoutHistory];
    persistData(
      {
        ...current,
        programs: overload.updatedPrograms,
        personalRecords: overload.updatedPersonalRecords,
        workoutHistory: nextHistory,
        dailyGoals: {
          ...current.dailyGoals,
          streakDays: computeStreakDays(nextHistory),
        },
      },
      true
    );
  };

  const markHealthSynced = (workoutId: string) => {
    const current = latestData.current;
    persistData(
      { ...current, workoutHistory: current.workoutHistory.map((w) => (w.id === workoutId ? { ...w, healthSynced: true } : w)) },
      true
    );
  };

  const resendToHealth = async (completed: CompletedWorkout) => {
    notify('Envoi vers Apple Santé…');
    const left = leftForShortcuts();
    const { copiedToClipboard } = await sendWorkoutToAppleHealth(completed, latestData.current.settings.appleShortcutName);
    if (await left) markHealthSynced(completed.id);
    else notify(copiedToClipboard ? 'Raccourcis ne s’est pas ouvert. Le JSON est copié.' : 'Raccourcis ne s’est pas ouvert.');
  };

  const handleFinishWorkout = async (shouldSyncDrive: boolean) => {
    setWorkout(null);
    selectTab('today');

    if (shouldSyncDrive) {
      await performDriveSync(latestData.current);
    } else {
      notify('Séance sauvegardée en local !');
    }
  };

  if (showOnboarding) {
    const latestBm = data.benchmarksHistory[data.benchmarksHistory.length - 1];
    return (
      <Suspense fallback={null}>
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
      </Suspense>
    );
  }

  const nav = { active: activeTab, onSelect: selectTab, syncStatus: syncMeta.syncStatus };

  return (
    <>
      {/* inert keeps keyboard and screen readers out of the app behind a running workout */}
      <div className="min-h-dvh lg:flex" {...(workout ? { inert: '' } : {})}>
        <SideNav {...nav} />
        <div className="min-w-0 flex-1">
          <TopBar {...nav} />
          <main className="mx-auto w-full max-w-lg px-4 pb-[calc(env(safe-area-inset-bottom)+92px)] pt-5 md:max-w-3xl md:px-6 lg:max-w-5xl lg:px-8 lg:pb-12 lg:pt-9">
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <div key={activeTab} className="anim-view">
                {activeTab === 'today' && (
                  <TodayTab
                    data={data}
                    pausedWorkout={pausedWorkout}
                    onResumeWorkout={() =>
                      pausedWorkout &&
                      openWorkout({
                        programId: pausedWorkout.programId,
                        session: pausedWorkout.session,
                        resume: pausedWorkout,
                      })
                    }
                    onDiscardWorkout={discardPausedWorkout}
                    onStartSession={requestWorkout}
                    onIncrementDailyChallenge={addToChallenge}
                    onOpenCamera={openCameraLab}
                    onOpenStatsTab={(openBm) => {
                      selectTab('stats');
                      setOpenBenchmarkFromToday(Boolean(openBm));
                    }}
                    onOpenProgramsTab={() => selectTab('programs')}
                  />
                )}

                {activeTab === 'programs' && (
                  <ProgramsTab
                    data={data}
                    onStartSession={requestWorkout}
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
                    onOpenCamera={() => openCameraLab('menu')}
                    onResendToHealth={(completed) => void resendToHealth(completed)}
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
                    theme={theme}
                    onChangeTheme={setTheme}
                    notify={notify}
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
                    onSyncNow={(clientId) =>
                      performDriveSync({ ...data, settings: { ...data.settings, googleClientId: clientId } })
                    }
                    onConnectOnly={handleConnectOnly}
                    onImportData={(newData) => {
                      persistData(newData, true);
                      setShowOnboarding(!newData.onboardingCompleted);
                    }}
                    onRelaunchOnboarding={() => {
                      window.scrollTo(0, 0);
                      setShowOnboarding(true);
                    }}
                    onResetAll={() => {
                      const fresh = createDefaultAppData();
                      saveAppData(fresh, true);
                      discardPausedWorkout();
                      // A fresh start also forgets the Google sign-in
                      clearDriveToken();
                      setData(fresh);
                      setShowOnboarding(true);
                      notify('Données locales réinitialisées.');
                    }}
                  />
                )}
              </div>
            </Suspense>
          </main>
          <TabBar {...nav} />
        </div>
      </div>

      {workout && (
        <Suspense fallback={<div className="fixed inset-0 z-40 bg-bg" />}>
          <ActiveWorkout
            data={data}
            programId={workout.programId}
            session={workout.session}
            resume={workout.resume}
            startWithCamera={workout.camera}
            onSaveWorkout={saveWorkout}
            onHealthSynced={markHealthSynced}
            onFinishWorkout={handleFinishWorkout}
            onPause={() => {
              setWorkout(null);
              setPausedWorkout(loadActiveWorkout());
            }}
            onAbandon={() => {
              discardPausedWorkout();
              setWorkout(null);
            }}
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
        </Suspense>
      )}

      {cameraLab && (
        <Suspense fallback={null}>
          <CameraLab
            data={data}
            start={cameraLab}
            onClose={() => setCameraLab(null)}
            onSaveTest={(test, value) => {
              persistData(saveMaxTest(data, test, value), true);
              setCameraLab(null);
              notify('Nouveau record enregistré !');
            }}
            onAddToChallenge={(count) => {
              addToChallenge(count);
              setCameraLab(null);
              notify(`+${count} sur ton défi du jour !`);
            }}
          />
        </Suspense>
      )}

      <AlertDialog
        open={launchToConfirm !== null}
        title="Une séance est en pause"
        message={`« ${pausedWorkout?.session.title ?? 'Ta séance'} » n’est pas terminée. En lancer une nouvelle effacera sa progression.`}
        onDismiss={() => setLaunchToConfirm(null)}
        actions={[
          {
            label: 'Reprendre la séance en pause',
            variant: 'primary',
            onSelect: () =>
              pausedWorkout &&
              openWorkout({
                programId: pausedWorkout.programId,
                session: pausedWorkout.session,
                resume: pausedWorkout,
              }),
          },
          {
            label: 'Lancer la nouvelle séance',
            variant: 'danger',
            onSelect: () => launchToConfirm && openWorkout(launchToConfirm),
          },
          { label: 'Annuler', onSelect: () => setLaunchToConfirm(null) },
        ]}
      />

      <AlertDialog
        open={foundBackup !== null}
        title="Connecté à Google"
        message="Ce compte contient déjà une sauvegarde. La charger remplacera les données de cet appareil. Rien n’a été envoyé sur Google Drive."
        onDismiss={() => setFoundBackup(null)}
        actions={[
          {
            label: 'Garder les données de cet appareil',
            variant: 'primary',
            onSelect: () => {
              setFoundBackup(null);
              notify('Connecté à Google. Rien n’a été envoyé.');
            },
          },
          {
            label: 'Charger la sauvegarde Google',
            variant: 'neutral',
            onSelect: () => {
              if (!foundBackup) return;
              setFoundBackup(null);
              discardPausedWorkout();
              handleRestoredFromDrive(foundBackup.data, foundBackup.fileId, foundBackup.clientId);
            },
          },
        ]}
      >
        {foundBackup && <VersionList local={data} remote={foundBackup.data} />}
      </AlertDialog>

      {/* No dismiss: one of the two versions has to be chosen */}
      <AlertDialog
        open={conflict !== null}
        title="Conflit de synchronisation"
        message="Les données locales et Google Drive ont divergé. Choisis quelle version conserver :"
        onDismiss={() => undefined}
        actions={[
          {
            label: 'Garder Local',
            variant: 'primary',
            onSelect: async () => {
              if (!conflict) return;
              try {
                await pushResolvedConflictToDrive(
                  conflict.localData,
                  conflict.driveFileId,
                  getEffectiveGoogleClientId(data.settings.googleClientId)
                );
                setConflict(null);
                markSynced(conflict.driveFileId);
                notify('Version locale envoyée sur Google Drive.');
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Erreur de synchro Google Drive.');
              }
            },
          },
          {
            label: 'Garder Drive',
            variant: 'neutral',
            onSelect: () => {
              if (!conflict) return;
              const saved = saveAppData(conflict.remoteData, false);
              setData(saved);
              setConflict(null);
              markSynced(conflict.driveFileId);
              notify('Version Google Drive restaurée.');
            },
          },
        ]}
      >
        {conflict && <VersionList local={conflict.localData} remote={conflict.remoteData} />}
      </AlertDialog>

      <Toast message={toast} offset={84} />
    </>
  );
};

export default App;
