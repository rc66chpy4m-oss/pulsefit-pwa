/**
 * Configuration publique PulseFit (dépôt public GitHub).
 * NE JAMAIS inscrire de secret, token ou clé API privée ici.
 */
export const APP_NAME = 'PulseFit';
export const REPO_NAME = 'pulsefit-pwa';
export const SCHEMA_VERSION = 3;

/**
 * Client ID OAuth 2.0 public (Google Cloud Console → Identifiants → Application Web).
 * Laissez vide si vous préférez le renseigner directement dans l'onglet Réglages de l'application
 * (sauvegardé dans localStorage).
 */
export const DEFAULT_GOOGLE_CLIENT_ID = '';

export function getEffectiveGoogleClientId(settingsClientId?: string): string {
  return (settingsClientId ?? '').trim() || DEFAULT_GOOGLE_CLIENT_ID.trim();
}

export const DRIVE_FILE_NAME = 'sport_pwa_data.json';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DEFAULT_APPLE_SHORTCUT_NAME = 'LogSportSante';

export const STORAGE_KEY = 'pulsefit_sport_pwa_data_v3';
export const SYNC_META_KEY = 'pulsefit_sync_meta_v1';
