import { DRIVE_FILE_NAME, DRIVE_SCOPE } from '../config';
import { AppData, DriveConflict } from '../types';
import { isNative } from './native';
import { migrateAndMerge } from './storage';

interface TokenState {
  accessToken: string;
  expiresAt: number; // timestamp ms
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

/** Google refuses its sign-in window inside apps: Drive only works in the web version */
export const isDriveSupported = (): boolean => !isNative();
export const DRIVE_UNSUPPORTED =
  'Google bloque sa connexion dans les apps installées. Tes données restent enregistrées sur ton iPhone : utilise Exporter / Importer JSON pour les sauvegarder ou les transférer.';

let tokenState: TokenState | null = null;

export function hasValidDriveToken(): boolean {
  if (!tokenState) return false;
  return Date.now() < tokenState.expiresAt - 60_000;
}

export function clearDriveToken(): void {
  tokenState = null;
}

export function isGisLoaded(): boolean {
  return Boolean(window.google?.accounts?.oauth2?.initTokenClient);
}

/**
 * Ouvre la pop-up Google OAuth 2.0 (Google Identity Services) pour obtenir un token temporaire (1h).
 */
export function requestDriveToken(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isDriveSupported()) {
      reject(new Error(DRIVE_UNSUPPORTED));
      return;
    }
    if (!clientId.trim()) {
      reject(new Error('Renseigne d’abord ton Google Client ID dans Réglages.'));
      return;
    }
    if (!isGisLoaded()) {
      reject(
        new Error(
          'Google Identity Services n’est pas encore chargé (vérifie ta connexion internet).'
        )
      );
      return;
    }

    try {
      const client = window.google!.accounts!.oauth2!.initTokenClient({
        client_id: clientId.trim(),
        scope: DRIVE_SCOPE,
        callback: (response) => {
          if (response.error || !response.access_token) {
            reject(
              new Error(
                response.error_description ||
                  response.error ||
                  'Connexion Google annulée ou refusée.'
              )
            );
            return;
          }
          const expiresInSec = response.expires_in ?? 3599;
          tokenState = {
            accessToken: response.access_token,
            expiresAt: Date.now() + expiresInSec * 1000,
          };
          resolve(response.access_token);
        },
        error_callback: (err) => {
          reject(
            new Error(
              err.message || 'Fenêtre Google bloquée ou fermée avant validation.'
            )
          );
        },
      });
      client.requestAccessToken({ prompt: tokenState ? '' : 'select_account' });
    } catch (e) {
      reject(e instanceof Error ? e : new Error('Impossible d’ouvrir la connexion Google.'));
    }
  });
}

async function getOrRefreshToken(clientId: string, interactive = true): Promise<string> {
  if (hasValidDriveToken() && tokenState) {
    return tokenState.accessToken;
  }
  if (!interactive) {
    throw new Error('SESSION_EXPIRED');
  }
  return requestDriveToken(clientId);
}

async function findDriveDataFile(accessToken: string): Promise<{ id: string; modifiedTime?: string } | null> {
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=5`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    clearDriveToken();
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Erreur Drive (${res.status}) lors de la recherche du fichier.`);
  }
  const json = (await res.json()) as { files?: Array<{ id: string; modifiedTime?: string }> };
  return json.files && json.files.length > 0 ? json.files[0] : null;
}

async function downloadDriveFile(accessToken: string, fileId: string): Promise<AppData> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) {
    clearDriveToken();
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Erreur Drive (${res.status}) lors du téléchargement.`);
  }
  const raw = (await res.json()) as Partial<AppData>;
  return migrateAndMerge(raw);
}

async function createDriveFile(accessToken: string, data: AppData): Promise<string> {
  const boundary = '-------PulseFitBoundary314159';
  const metadata = {
    name: DRIVE_FILE_NAME,
    mimeType: 'application/json',
  };
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(data, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (res.status === 401) {
    clearDriveToken();
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Erreur Drive (${res.status}) lors de la création du fichier.`);
  }
  const json = (await res.json()) as { id: string };
  return json.id;
}

async function updateDriveFile(
  accessToken: string,
  fileId: string,
  data: AppData
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data, null, 2),
    }
  );
  if (res.status === 401) {
    clearDriveToken();
    throw new Error('TOKEN_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`Erreur Drive (${res.status}) lors de la mise à jour.`);
  }
}

export interface SyncResult {
  status: 'uploaded' | 'downloaded' | 'up_to_date' | 'conflict';
  driveFileId?: string;
  data?: AppData;
  conflict?: DriveConflict;
}

/**
 * Synchronise les données locales avec sport_pwa_data.json sur Google Drive.
 * Détecte les divergences par lastModified et ne jette jamais de données silencieusement.
 */
export async function syncWithGoogleDrive(
  localData: AppData,
  clientId: string,
  options?: { knownFileId?: string | null; forceUpload?: boolean }
): Promise<SyncResult> {
  if (!navigator.onLine) {
    throw new Error('Tu es actuellement hors-ligne. Tes données sont enregistrées sur ton téléphone.');
  }

  let token = await getOrRefreshToken(clientId, true);

  const attempt = async (accessToken: string): Promise<SyncResult> => {
    const existing = options?.knownFileId
      ? { id: options.knownFileId }
      : await findDriveDataFile(accessToken);

    if (!existing) {
      const newId = await createDriveFile(accessToken, localData);
      return { status: 'uploaded', driveFileId: newId, data: localData };
    }

    if (options?.forceUpload) {
      await updateDriveFile(accessToken, existing.id, localData);
      return { status: 'uploaded', driveFileId: existing.id, data: localData };
    }

    const remoteData = await downloadDriveFile(accessToken, existing.id);
    const localTime = Date.parse(localData.lastModified || '0');
    const remoteTime = Date.parse(remoteData.lastModified || '0');
    const diffMs = Math.abs(localTime - remoteTime);

    if (diffMs <= 2000) {
      return { status: 'up_to_date', driveFileId: existing.id, data: localData };
    }

    // Si les deux ont des historiques différents (potentiel conflit multi-appareils)
    const localCount = localData.workoutHistory.length;
    const remoteCount = remoteData.workoutHistory.length;
    const isClearDivergence =
      (localTime > remoteTime && remoteCount > localCount) ||
      (remoteTime > localTime && localCount > remoteCount) ||
      (localData.onboardingCompleted && remoteData.onboardingCompleted && diffMs > 60_000 && localCount !== remoteCount);

    if (isClearDivergence) {
      return {
        status: 'conflict',
        driveFileId: existing.id,
        conflict: {
          localData,
          remoteData,
          driveFileId: existing.id,
        },
      };
    }

    if (localTime >= remoteTime) {
      await updateDriveFile(accessToken, existing.id, localData);
      return { status: 'uploaded', driveFileId: existing.id, data: localData };
    }

    return { status: 'downloaded', driveFileId: existing.id, data: remoteData };
  };

  try {
    return await attempt(token);
  } catch (err) {
    if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
      token = await requestDriveToken(clientId);
      return attempt(token);
    }
    throw err;
  }
}

export async function pushResolvedConflictToDrive(
  data: AppData,
  driveFileId: string,
  clientId: string
): Promise<string> {
  const token = await getOrRefreshToken(clientId, true);
  await updateDriveFile(token, driveFileId, data);
  return driveFileId;
}

/**
 * Lets the user pick a Google account and reads its backup, if any. Never writes to Drive.
 */
export function connectWithoutUpload(clientId: string): Promise<RestoreDriveResult> {
  // Always show the account chooser, also when another account is already connected
  clearDriveToken();
  return restoreFromGoogleDrive(clientId);
}

export interface RestoreDriveResult {
  found: boolean;
  driveFileId?: string;
  data?: AppData;
}

/**
 * Authentifie l'utilisateur et recherche sport_pwa_data.json sur Google Drive
 * pour restaurer un compte existant sur un nouvel appareil sans conflit.
 * Conserve le token actif en mémoire même si aucune sauvegarde n'est trouvée.
 */
export async function restoreFromGoogleDrive(
  clientId: string,
  onStage?: (stage: 'auth' | 'searching' | 'downloading') => void
): Promise<RestoreDriveResult> {
  if (!navigator.onLine) {
    throw new Error(
      'Tu es actuellement hors-ligne. Vérifie ta connexion internet pour restaurer depuis Google Drive.'
    );
  }

  onStage?.('auth');
  let token = await getOrRefreshToken(clientId, true);

  const attempt = async (accessToken: string): Promise<RestoreDriveResult> => {
    onStage?.('searching');
    const existing = await findDriveDataFile(accessToken);
    if (!existing) {
      return { found: false };
    }
    onStage?.('downloading');
    const remoteData = await downloadDriveFile(accessToken, existing.id);
    return {
      found: true,
      driveFileId: existing.id,
      data: remoteData,
    };
  };

  try {
    return await attempt(token);
  } catch (err) {
    if (err instanceof Error && err.message === 'TOKEN_EXPIRED') {
      onStage?.('auth');
      token = await requestDriveToken(clientId);
      return attempt(token);
    }
    throw err;
  }
}
