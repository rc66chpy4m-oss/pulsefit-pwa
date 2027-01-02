import { Capacitor } from '@capacitor/core';

/**
 * Everything that differs between the iPhone app (Capacitor) and the web version.
 * Plugins are loaded on demand: the web version never downloads them.
 */
export const isNative = (): boolean => Capacitor.isNativePlatform();

const ignore = () => undefined;

export function nativeHaptic(kind: 'light' | 'medium' | 'success' | 'warning'): void {
  import('@capacitor/haptics')
    .then(({ Haptics, ImpactStyle, NotificationType }) => {
      if (kind === 'success') return Haptics.notification({ type: NotificationType.Success });
      if (kind === 'warning') return Haptics.notification({ type: NotificationType.Warning });
      return Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : ImpactStyle.Medium });
    })
    .catch(ignore);
}

export async function setNativeKeepAwake(on: boolean): Promise<void> {
  const { KeepAwake } = await import('@capacitor-community/keep-awake');
  await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
}

/** Works without a tap, unlike the clipboard of a web page */
export async function copyNative(text: string): Promise<void> {
  const { Clipboard } = await import('@capacitor/clipboard');
  await Clipboard.write({ string: text });
}

/** iPhone or iPad, in the app or in Safari: the only place where Shortcuts exists */
export const hasShortcuts = (): boolean =>
  isNative() || /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** Light text over the dark theme, dark text over the light one */
export function setNativeStatusBar(theme: 'dark' | 'light'): void {
  import('@capacitor/status-bar')
    .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light }))
    .catch(ignore);
}

/** Opens the iPhone share sheet: Files, AirDrop, Mail… Resolves to false when the person closes it. */
export async function shareTextFile(name: string, text: string): Promise<boolean> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: name, files: [uri] });
    return true;
  } catch {
    return false;
  }
}

/** Calls back with the address the app was opened with, e.g. pulsefit://?healthImport=… */
export function onNativeUrl(handle: (url: string) => void): () => void {
  let stop = ignore as () => void;
  let cancelled = false;
  import('@capacitor/app')
    .then(async ({ App }) => {
      const listener = await App.addListener('appUrlOpen', ({ url }) => handle(url));
      stop = () => void listener.remove();
      if (cancelled) {
        stop();
        return;
      }
      const launch = await App.getLaunchUrl();
      if (launch?.url) handle(launch.url);
    })
    .catch(ignore);
  return () => {
    cancelled = true;
    stop();
  };
}

/* ---------- Copy of the data in the app's own files ---------- */

const MIRROR = 'pulsefit-data.json';
let pending: string | null = null;
let timer: number | undefined;

async function writeMirror(): Promise<void> {
  if (pending === null) return;
  const data = pending;
  pending = null;
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  await Filesystem.writeFile({ path: MIRROR, data, directory: Directory.Library, encoding: Encoding.UTF8 });
}

/** iOS may clear the web storage of an app when the phone is full; it never touches its files */
export function mirrorData(json: string): void {
  pending = json;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => void writeMirror().catch(ignore), 400);
}

/** Puts the saved copy back when the web storage is empty. Call before the first render. */
export async function restoreMirror(storageKey: string): Promise<void> {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void writeMirror().catch(ignore);
  });
  if (localStorage.getItem(storageKey)) return;
  try {
    const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
    const answer = await Promise.race([
      Filesystem.readFile({ path: MIRROR, directory: Directory.Library, encoding: Encoding.UTF8 }),
      // The app must open even if iOS never answers
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    const data = answer?.data;
    if (typeof data === 'string' && JSON.parse(data)?.profile) localStorage.setItem(storageKey, data);
  } catch {
    // First start: no copy yet
  }
}
