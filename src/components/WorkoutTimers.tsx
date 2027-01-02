import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { playCountdownTick, playRestEndBeep, triggerHaptic, unlockAudio } from '../services/audio';
import { Button, IconButton } from '../ui/Button';

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Counts down to a timestamp, so it stays right when iOS suspends the page.
 * Re-renders once per second, and only the component that uses it.
 */
export function useCountdown(endTime: number | null, onTick?: (second: number) => void, onEnd?: () => void): number {
  const [remaining, setRemaining] = useState(() =>
    endTime ? Math.max(0, Math.ceil((endTime - Date.now()) / 1000)) : 0
  );
  const callbacks = useRef({ onTick, onEnd });
  callbacks.current = { onTick, onEnd };

  useEffect(() => {
    if (endTime === null) return;
    let lastSecond = -1;
    let ended = false;
    const update = () => {
      if (ended) return;
      const second = Math.ceil((endTime - Date.now()) / 1000);
      if (second <= 0) {
        ended = true;
        setRemaining(0);
        callbacks.current.onEnd?.();
        return;
      }
      if (second === lastSecond) return;
      lastSecond = second;
      setRemaining(second);
      callbacks.current.onTick?.(second);
    };
    update();
    const id = window.setInterval(update, 200);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, [endTime]);

  return remaining;
}

interface RestTimerProps {
  endTime: number;
  soundEnabled: boolean;
  onChange: (endTime: number | null) => void;
}

export const RestTimer: React.FC<RestTimerProps> = ({ endTime, soundEnabled, onChange }) => {
  const remaining = useCountdown(
    endTime,
    (second) => {
      if (second <= 3) playCountdownTick(soundEnabled);
    },
    () => {
      playRestEndBeep(soundEnabled);
      triggerHaptic([120, 60, 120]);
      onChange(null);
    }
  );
  const total = useRef(remaining);
  total.current = Math.max(total.current, remaining);

  return (
    <div className="anim-view mb-3" role="group" aria-label="Repos en cours">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sub font-medium text-ink-2">Repos</p>
          <p role="timer" className="tnum text-title1 leading-8 text-ink">
            {formatClock(remaining)}
          </p>
        </div>
        <Button
          size="sm"
          className="tnum"
          aria-label="Retirer 15 secondes"
          onClick={() => onChange(Math.max(Date.now() + 1000, endTime - 15_000))}
        >
          -15s
        </Button>
        <Button size="sm" className="tnum" aria-label="Ajouter 15 secondes" onClick={() => onChange(endTime + 15_000)}>
          +15s
        </Button>
        <Button size="sm" variant="tinted" icon={SkipForward} onClick={() => onChange(null)}>
          Passer
        </Button>
      </div>
      <div aria-hidden className="mt-2.5 h-1 overflow-hidden rounded-full bg-track">
        <div
          className="h-full origin-left rounded-full bg-accent"
          style={{
            transform: `scaleX(${remaining / Math.max(1, total.current)})`,
            transition: 'transform 1s linear',
          }}
        />
      </div>
    </div>
  );
};

interface HoldTimerProps {
  seconds: number;
  soundEnabled: boolean;
}

/** Hold stopwatch for timed exercises. Remount it (key) to start a new set. */
export const HoldTimer: React.FC<HoldTimerProps> = ({ seconds, soundEnabled }) => {
  const [endTime, setEndTime] = useState<number | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);
  const live = useCountdown(endTime, undefined, () => {
    setEndTime(null);
    setPausedAt(null);
    playRestEndBeep(soundEnabled);
    triggerHaptic([100, 50, 100]);
  });

  // A new target invalidates a paused countdown
  useEffect(() => setPausedAt(null), [seconds]);

  const running = endTime !== null;
  const shown = running ? live : pausedAt ?? seconds;

  const toggle = () => {
    unlockAudio();
    if (running) {
      setPausedAt(Math.max(1, Math.ceil((endTime - Date.now()) / 1000)));
      setEndTime(null);
    } else {
      setEndTime(Date.now() + shown * 1000);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sub font-medium text-ink-2">Chrono maintien</p>
        <p role="timer" className="tnum text-title1 text-ink">
          {formatClock(shown)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          icon={RotateCcw}
          label="Remettre le chrono à zéro"
          onClick={() => {
            setEndTime(null);
            setPausedAt(null);
          }}
        />
        <Button variant="tinted" icon={running ? Pause : Play} fillIcon={!running} className="min-w-[128px]" onClick={toggle}>
          {running ? 'Pause' : pausedAt ? 'Reprendre' : 'Démarrer'}
        </Button>
      </div>
    </div>
  );
};
