import { isNative, nativeHaptic } from './native';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

/**
 * Débloque l'AudioContext dès le premier geste utilisateur (requis sur iOS Safari).
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // ignore
  }
}

function playTone(
  frequency: number,
  durationMs: number,
  volume = 0.16,
  type: OscillatorType = 'sine',
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + delaySec;
    const end = start + durationMs / 1000;

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.02);
  } catch {
    // ignore
  }
}

export function playCountdownTick(enabled: boolean): void {
  if (!enabled) return;
  playTone(620, 85, 0.12, 'triangle');
}

export function playRestEndBeep(enabled: boolean): void {
  if (!enabled) return;
  playTone(880, 140, 0.2, 'sine', 0);
  playTone(1174, 220, 0.22, 'sine', 0.16);
}

export function playSetValidatedBeep(enabled: boolean): void {
  if (!enabled) return;
  playTone(587, 90, 0.12, 'sine', 0);
  playTone(784, 110, 0.14, 'sine', 0.07);
}

/** Short and clear: one counted rep */
export function playRepBeep(enabled: boolean): void {
  if (!enabled) return;
  playTone(988, 70, 0.2, 'sine');
}

/** Low: something to correct */
export function playWarnBeep(enabled: boolean): void {
  if (!enabled) return;
  playTone(330, 160, 0.16, 'triangle');
}

export function playWorkoutCompleteFanfare(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 130, 0.16, 'triangle', 0);
  playTone(659.25, 130, 0.16, 'triangle', 0.11);
  playTone(783.99, 150, 0.18, 'triangle', 0.22);
  playTone(1046.5, 340, 0.2, 'triangle', 0.35);
}

export function triggerHaptic(pattern: number | number[] = 30): void {
  if (isNative()) {
    nativeHaptic(Array.isArray(pattern) ? 'success' : pattern > 40 ? 'medium' : 'light');
    return;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore (non supporté sur iOS Safari)
    }
  }
}
