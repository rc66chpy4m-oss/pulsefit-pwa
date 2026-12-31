import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  HeartPulse,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getEffectiveGoogleClientId } from '../config';
import { exportDataAsJsonFile, parseImportedJson } from '../services/storage';
import { AppData, SyncMeta } from '../types';

interface SettingsTabProps {
  data: AppData;
  syncMeta: SyncMeta;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onToggleSilentMode: () => void;
  onSyncNow: () => Promise<void>;
  onImportData: (newData: AppData) => void;
  onRelaunchOnboarding: () => void;
  onResetAll: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  data,
  syncMeta,
  onUpdateSettings,
  onToggleSilentMode,
  onSyncNow,
  onImportData,
  onRelaunchOnboarding,
  onResetAll,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [clientIdDraft, setClientIdDraft] = useState(() =>
    getEffectiveGoogleClientId(data.settings.googleClientId)
  );
  const [shortcutDraft, setShortcutDraft] = useState(data.settings.appleShortcutName);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    setClientIdDraft(getEffectiveGoogleClientId(data.settings.googleClientId));
  }, [data.settings.googleClientId]);

  const showMsg = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { data: parsed, error } = parseImportedJson(text);
    if (error || !parsed) {
      showMsg(error ?? 'Erreur d’import JSON.');
      return;
    }
    onImportData(parsed);
    showMsg('Sauvegarde JSON importée avec succès !');
    e.target.value = '';
  };

  const importSampleUrl = `${window.location.origin}${window.location.pathname}?healthImport=${encodeURIComponent(
    JSON.stringify({ date: '2026-12-31', steps: 8500, restingHeartRate: 60, activeCalories: 390 })
  )}`;

  return (
    <div className="space-y-4 pb-6 animate-fade-up">
      <h1 className="text-2xl font-bold text-white">Réglages</h1>

      {feedback && (
        <div className="rounded-2xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-3 text-sm font-medium text-cyan-200">
          {feedback}
        </div>
      )}

      {/* Google Drive Sync */}
      <div className="space-y-3 rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Cloud className="h-5 w-5 text-cyan-400" />
            Synchro Google Drive
          </h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              syncMeta.syncStatus === 'synced'
                ? 'bg-emerald-500/20 text-emerald-300'
                : syncMeta.syncStatus === 'offline'
                ? 'bg-slate-700 text-slate-300'
                : syncMeta.syncStatus === 'error'
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {syncMeta.syncStatus === 'synced'
              ? 'Synchronisé'
              : syncMeta.syncStatus === 'syncing'
              ? 'Synchro…'
              : syncMeta.syncStatus === 'offline'
              ? 'Hors-ligne'
              : syncMeta.syncStatus === 'error'
              ? 'Erreur'
              : 'En attente'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-400">
          Tes données sont sauvegardées dans <code className="text-cyan-300">sport_pwa_data.json</code> sur ton propre Google Drive (scope minimal <code className="text-slate-300">drive.file</code>). Aucun serveur tiers.
        </p>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">
            GOOGLE_CLIENT_ID (OAuth 2.0 Web public)
          </label>
          <input
            type="text"
            value={clientIdDraft}
            onChange={(e) => setClientIdDraft(e.target.value)}
            placeholder="xxxx.apps.googleusercontent.com"
            className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ googleClientId: clientIdDraft.trim() });
              showMsg('Google Client ID sauvegardé localement.');
            }}
            className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-[#1e2233] text-xs font-bold text-slate-200"
          >
            Enregistrer le Client ID
          </button>
        </div>

        <button
          type="button"
          disabled={syncing}
          onClick={async () => {
            setSyncing(true);
            try {
              if (clientIdDraft.trim() !== data.settings.googleClientId) {
                onUpdateSettings({ googleClientId: clientIdDraft.trim() });
              }
              await onSyncNow();
            } finally {
              setSyncing(false);
            }
          }}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-sm font-extrabold text-slate-950 active:scale-[0.98] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          Connecter & Synchroniser maintenant
        </button>

        {syncMeta.lastSyncedAt && (
          <p className="text-[11px] text-slate-500">
            Dernière synchro : {new Date(syncMeta.lastSyncedAt).toLocaleString('fr-FR')}
          </p>
        )}
        {syncMeta.lastError && (
          <p className="text-xs text-rose-400">{syncMeta.lastError}</p>
        )}
      </div>

      {/* Apple Health Shortcut Bridge */}
      <div className="space-y-3 rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <HeartPulse className="h-5 w-5 text-rose-400" />
          Pont Apple Santé (Raccourcis iOS)
        </h2>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300">Nom du raccourci iOS</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={shortcutDraft}
              onChange={(e) => setShortcutDraft(e.target.value)}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-[#0f111a] px-3 text-sm text-white"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateSettings({ appleShortcutName: shortcutDraft.trim() || 'LogSportSante' });
                showMsg('Nom du raccourci Apple Santé mis à jour.');
              }}
              className="min-h-[44px] rounded-xl bg-rose-500/20 px-4 text-xs font-bold text-rose-200"
            >
              OK
            </button>
          </div>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Astuce import auto depuis une montre connectée : ouvre PulseFit avec <code className="break-all text-slate-300">{importSampleUrl.slice(0, 56)}…</code>
        </p>
      </div>

      {/* App Preferences */}
      <div className="space-y-3 rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <Sliders className="h-5 w-5 text-cyan-400" />
          Préférences rapides
        </h2>

        <button
          type="button"
          onClick={() => onUpdateSettings({ soundEnabled: !data.settings.soundEnabled })}
          className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-[#0f111a] px-4 text-sm font-medium text-white"
        >
          <span className="flex items-center gap-2">
            {data.settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-cyan-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-500" />
            )}
            Bip sonore de fin de repos (Web Audio)
          </span>
          <span className="text-xs font-bold text-cyan-300">
            {data.settings.soundEnabled ? 'Activé' : 'Muet'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleSilentMode}
          className="flex min-h-[50px] w-full items-center justify-between rounded-2xl bg-[#0f111a] px-4 text-sm font-medium text-white"
        >
          <span>Mode Silencieux (zéro saut)</span>
          <span
            className={`text-xs font-bold ${
              data.profile.silentMode ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {data.profile.silentMode ? 'Activé' : 'Désactivé'}
          </span>
        </button>

        <div className="flex items-center justify-between rounded-2xl bg-[#0f111a] px-4 py-2.5">
          <span className="text-sm font-medium text-white">Repos par défaut (sec)</span>
          <input
            type="number"
            min={15}
            max={240}
            step={5}
            value={data.settings.defaultRestSeconds}
            onChange={(e) =>
              onUpdateSettings({
                defaultRestSeconds: Math.max(15, Number(e.target.value) || 75),
              })
            }
            className="min-h-[40px] w-20 rounded-xl border border-slate-700 bg-[#161925] text-center font-bold text-white"
          />
        </div>
      </div>

      {/* Profile & Onboarding */}
      <button
        type="button"
        onClick={onRelaunchOnboarding}
        className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-cyan-500/40 bg-cyan-500/15 text-sm font-bold text-cyan-200 active:scale-[0.98]"
      >
        <RotateCcw className="h-4 w-4" />
        Modifier mon profil / Relancer le bilan (7 étapes)
      </button>

      {/* Manual JSON Backup */}
      <div className="space-y-2.5 rounded-3xl border border-slate-700/70 bg-[#161925] p-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <Shield className="h-5 w-5 text-emerald-400" />
          Sauvegarde manuelle JSON
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              exportDataAsJsonFile(data);
              showMsg('Fichier JSON exporté.');
            }}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0f111a] text-xs font-bold text-slate-200"
          >
            <Download className="h-4 w-4 text-cyan-400" />
            Exporter JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0f111a] text-xs font-bold text-slate-200"
          >
            <Upload className="h-4 w-4 text-emerald-400" />
            Importer JSON
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>

      {/* Reset */}
      <button
        type="button"
        onClick={() => {
          if (
            window.confirm(
              'Veux-tu vraiment réinitialiser toutes les données locales de PulseFit ?'
            )
          ) {
            onResetAll();
          }
        }}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-xs font-bold text-rose-300"
      >
        <Trash2 className="h-4 w-4" />
        Réinitialiser les données locales
      </button>
    </div>
  );
};
