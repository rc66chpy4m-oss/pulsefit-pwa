import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  HeartPulse,
  LogIn,
  RefreshCw,
  RotateCcw,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getEffectiveGoogleClientId } from '../config';
import { ThemePreference } from '../lib/theme';
import { DRIVE_UNSUPPORTED, isDriveSupported } from '../services/googleDrive';
import { isNative } from '../services/native';
import { exportDataAsJsonFile, parseImportedJson } from '../services/storage';
import { AppData, SyncMeta, SyncStatus } from '../types';
import { Button } from '../ui/Button';
import { NumberField, Segmented, SwitchRow } from '../ui/Controls';
import { Badge, Card, Notice, PageHeader } from '../ui/Layout';
import { AlertDialog } from '../ui/Sheet';

interface SettingsTabProps {
  data: AppData;
  syncMeta: SyncMeta;
  theme: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  notify: (message: string) => void;
  onUpdateSettings: (patch: Partial<AppData['settings']>) => void;
  onToggleSilentMode: () => void;
  onSyncNow: (clientId: string) => Promise<void>;
  /** Signs in and reads the account's backup, without sending anything */
  onConnectOnly: (clientId: string) => Promise<void>;
  onImportData: (newData: AppData) => void;
  onRelaunchOnboarding: () => void;
  onResetAll: () => void;
}

const SYNC_BADGES: Record<SyncStatus, { label: string; tone: 'ok' | 'neutral' | 'danger' | 'warn' }> = {
  synced: { label: 'Synchronisé', tone: 'ok' },
  syncing: { label: 'Synchro…', tone: 'neutral' },
  offline: { label: 'Hors-ligne', tone: 'neutral' },
  error: { label: 'Erreur', tone: 'danger' },
  pending: { label: 'En attente', tone: 'warn' },
};

export const SettingsTab: React.FC<SettingsTabProps> = ({
  data,
  syncMeta,
  theme,
  onChangeTheme,
  notify,
  onUpdateSettings,
  onToggleSilentMode,
  onSyncNow,
  onConnectOnly,
  onImportData,
  onRelaunchOnboarding,
  onResetAll,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const savedClientId = getEffectiveGoogleClientId(data.settings.googleClientId);
  const [clientIdDraft, setClientIdDraft] = useState(savedClientId);
  const [shortcutDraft, setShortcutDraft] = useState(data.settings.appleShortcutName);
  const [syncing, setSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => setClientIdDraft(savedClientId), [savedClientId]);

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const { data: parsed, error } = parseImportedJson(await file.text());
    input.value = '';
    if (error || !parsed) {
      notify(error ?? 'Erreur d’import JSON.');
      return;
    }
    onImportData(parsed);
    notify('Sauvegarde JSON importée avec succès !');
  };

  const handleSync = async () => {
    const clientId = clientIdDraft.trim();
    setSyncing(true);
    try {
      if (clientId !== data.settings.googleClientId) onUpdateSettings({ googleClientId: clientId });
      await onSyncNow(clientId);
    } finally {
      setSyncing(false);
    }
  };

  const handleConnectOnly = async () => {
    setSyncing(true);
    try {
      await onConnectOnly(clientIdDraft.trim());
    } finally {
      setSyncing(false);
    }
  };

  const importSampleUrl = `${isNative() ? 'pulsefit://' : `${window.location.origin}${window.location.pathname}`}?healthImport=${encodeURIComponent(
    JSON.stringify({ date: '2026-12-31', steps: 8500, restingHeartRate: 60, activeCalories: 390 })
  )}`;
  const syncBadge = SYNC_BADGES[syncMeta.syncStatus];

  return (
    <div className="space-y-5">
      <PageHeader title="Réglages" />

      <div className="grid gap-5 md:grid-cols-2 md:items-start">
        <div className="space-y-5">
          <Card title="Apparence" icon={Sun}>
            <Segmented<ThemePreference>
              label="Apparence"
              value={theme}
              onChange={onChangeTheme}
              options={[
                { value: 'dark', label: 'Sombre' },
                { value: 'light', label: 'Clair' },
                { value: 'auto', label: 'Auto' },
              ]}
            />
            <p className="mt-2.5 text-sub text-ink-2">« Auto » suit le réglage de ton appareil.</p>
          </Card>

          <Card title="Préférences rapides" icon={Sliders}>
            <div className="divide-hairline -my-1.5">
              <SwitchRow
                icon={data.settings.soundEnabled ? Volume2 : VolumeX}
                label="Bip de fin de repos"
                checked={data.settings.soundEnabled}
                onChange={() => onUpdateSettings({ soundEnabled: !data.settings.soundEnabled })}
              />
              <SwitchRow
                icon={VolumeX}
                label="Mode Silencieux (zéro saut)"
                hint="Le programme est recalculé à chaque changement."
                checked={data.profile.silentMode}
                onChange={onToggleSilentMode}
              />
              <div className="flex min-h-[60px] items-center justify-between gap-3">
                <span>
                  <span className="block text-body font-medium text-ink">Repos par défaut (sec)</span>
                  <span className="block text-sub text-ink-2">Base pour les exercices ajoutés, adaptée à chacun.</span>
                </span>
                <NumberField
                  ariaLabel="Repos par défaut en secondes"
                  min={15}
                  max={240}
                  step={5}
                  value={data.settings.defaultRestSeconds}
                  onCommit={(defaultRestSeconds) => onUpdateSettings({ defaultRestSeconds })}
                  className="w-24"
                />
              </div>
            </div>
          </Card>

          <Card title="Profil" icon={RotateCcw}>
            <p className="text-body text-ink-2">
              Change ton objectif, ton matériel ou tes jours : le programme s’adapte à la fin.
            </p>
            <Button block className="mt-3" onClick={onRelaunchOnboarding}>
              Modifier mon profil / Relancer le bilan
            </Button>
          </Card>
        </div>

        <div className="space-y-5">
          {!isDriveSupported() && (
            <Card title="Synchro Google Drive" icon={Cloud}>
              <p className="text-body text-ink-2">{DRIVE_UNSUPPORTED}</p>
            </Card>
          )}
          {isDriveSupported() && (
            <Card title="Synchro Google Drive" icon={Cloud} trailing={<Badge tone={syncBadge.tone}>{syncBadge.label}</Badge>}>
              <p className="text-body text-ink-2">
                Tes données sont sauvegardées dans <code className="text-sub text-ink">sport_pwa_data.json</code> sur ton
                propre Google Drive (scope minimal <code className="text-sub text-ink">drive.file</code>). Aucun serveur
                tiers.
              </p>

              <label htmlFor="google-client-id" className="mb-1.5 mt-4 block text-sub font-medium text-ink-2">
                GOOGLE_CLIENT_ID (OAuth 2.0 Web public)
              </label>
              <input
                id="google-client-id"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={clientIdDraft}
                onChange={(event) => setClientIdDraft(event.target.value)}
                placeholder="xxxx.apps.googleusercontent.com"
                className="field"
              />

              <div className="mt-3 flex flex-col gap-2">
                <Button
                  variant="primary"
                  block
                  disabled={syncing}
                  onClick={handleSync}
                  icon={RefreshCw}
                  className={syncing ? '[&>svg]:motion-safe:animate-spin' : undefined}
                >
                  Connecter & Synchroniser
                </Button>
                <Button block disabled={syncing} onClick={handleConnectOnly} icon={LogIn} aria-describedby="connect-only-hint">
                  Se connecter sans envoyer mes données
                </Button>
                <p id="connect-only-hint" className="mb-1 text-sub text-ink-2">
                  Ouvre ton compte Google sans rien envoyer. Si une sauvegarde existe, tu choisis de la charger ou non.
                </p>
                <Button
                  block
                  onClick={() => {
                    onUpdateSettings({ googleClientId: clientIdDraft.trim() });
                    notify('Google Client ID sauvegardé localement.');
                  }}
                >
                  Enregistrer le Client ID
                </Button>
              </div>

              {syncMeta.lastError && (
                <Notice tone="danger" role="alert" className="mt-3">
                  {syncMeta.lastError}
                </Notice>
              )}
              {syncMeta.lastSyncedAt && (
                <p className="tnum mt-3 text-sub text-ink-2">
                  Dernière synchro : {new Date(syncMeta.lastSyncedAt).toLocaleString('fr-FR')}
                </p>
              )}
            </Card>
          )}

          <Card title="Sauvegarde manuelle JSON" icon={Shield}>
            <div className="grid grid-cols-2 gap-2">
              <Button
                icon={Download}
                size="sm"
                onClick={async () => {
                  try {
                    if (await exportDataAsJsonFile(data)) notify('Fichier JSON exporté.');
                  } catch {
                    notify('Export impossible pour le moment.');
                  }
                }}
              >
                Exporter JSON
              </Button>
              <Button icon={Upload} size="sm" onClick={() => fileRef.current?.click()}>
                Importer JSON
              </Button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              aria-label="Fichier de sauvegarde JSON"
              className="hidden"
              onChange={handleImportFile}
            />
          </Card>

          <Card title="Pont Apple Santé (Raccourcis iOS)" icon={HeartPulse}>
            <label htmlFor="shortcut-name" className="mb-1.5 block text-sub font-medium text-ink-2">
              Nom du raccourci iOS
            </label>
            <div className="flex gap-2">
              <input
                id="shortcut-name"
                type="text"
                autoComplete="off"
                value={shortcutDraft}
                onChange={(event) => setShortcutDraft(event.target.value)}
                className="field min-w-0 flex-1"
              />
              <Button
                onClick={() => {
                  onUpdateSettings({ appleShortcutName: shortcutDraft.trim() || 'LogSportSante' });
                  notify('Nom du raccourci Apple Santé mis à jour.');
                }}
              >
                OK
              </Button>
            </div>
            <div className="mt-2">
              <SwitchRow
                label="Synchroniser automatiquement avec Apple Santé à la fin de chaque séance"
                hint="Lance ton raccourci tout seul, environ une seconde après la fin de la séance."
                checked={data.settings.autoHealthSync !== false && data.settings.appleShortcutName.trim() !== ''}
                onChange={() => onUpdateSettings({ autoHealthSync: data.settings.autoHealthSync === false })}
              />
            </div>
            <p className="mt-2 text-sub text-ink-2">
              Pour revenir tout seul dans PulseFit, ajoute l’action <strong className="font-semibold text-ink">Ouvrir l’app → PulseFit</strong> à la
              toute fin du raccourci <code className="text-ink">{data.settings.appleShortcutName}</code>.
            </p>
            <p className="mt-3 text-sub text-ink-2">
              Astuce import auto depuis une montre connectée : ouvre PulseFit avec{' '}
              <code className="break-all text-ink">{importSampleUrl.slice(0, 56)}…</code>
            </p>
          </Card>

          <Button variant="danger" block icon={Trash2} onClick={() => setConfirmReset(true)}>
            Réinitialiser les données locales
          </Button>
        </div>
      </div>

      <AlertDialog
        open={confirmReset}
        title="Réinitialiser PulseFit ?"
        message="Veux-tu vraiment réinitialiser toutes les données locales de PulseFit ? Ton profil, ton programme et ton historique seront effacés de cet appareil."
        onDismiss={() => setConfirmReset(false)}
        actions={[
          {
            label: 'Tout effacer',
            variant: 'danger',
            onSelect: () => {
              setConfirmReset(false);
              onResetAll();
            },
          },
          { label: 'Annuler', onSelect: () => setConfirmReset(false) },
        ]}
      />
    </div>
  );
};
