type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
};

let activeSentinel: WakeLockSentinelLike | null = null;
let wantWakeLock = false;
let listenerAttached = false;

async function requestSentinel(): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
  };
  if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
  if (document.visibilityState !== 'visible') return;
  if (activeSentinel && !activeSentinel.released) return;

  try {
    const sentinel = await nav.wakeLock.request('screen');
    activeSentinel = sentinel;
    sentinel.addEventListener('release', () => {
      if (activeSentinel === sentinel) {
        activeSentinel = null;
      }
    });
  } catch {
    // Certains navigateurs iOS ou mode économie d'énergie bloquent le Wake Lock
  }
}

function handleVisibilityChange(): void {
  if (wantWakeLock && document.visibilityState === 'visible') {
    requestSentinel().catch(() => undefined);
  }
}

export async function enableWakeLock(): Promise<void> {
  wantWakeLock = true;
  if (typeof document !== 'undefined' && !listenerAttached) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    listenerAttached = true;
  }
  await requestSentinel();
}

export async function disableWakeLock(): Promise<void> {
  wantWakeLock = false;
  if (activeSentinel) {
    try {
      await activeSentinel.release();
    } catch {
      // ignore
    }
    activeSentinel = null;
  }
}

export function isWakeLockActive(): boolean {
  return Boolean(activeSentinel && !activeSentinel.released);
}
