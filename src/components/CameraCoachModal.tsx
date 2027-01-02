import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, FlipHorizontal2, Minus, Pause, Play, Plus, RefreshCw, SwitchCamera, Volume2, VolumeX, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CoachProfile, isHold } from '../data/cameraCoach';
import { CoachEvent, CoachSession, CoachView, LANDMARK, PosePoint, activeParts } from '../engine/poseCoach';
import { cx } from '../lib/cx';
import { playCountdownTick, playRepBeep, playRestEndBeep, playWarnBeep, triggerHaptic } from '../services/audio';
import { Facing, cameraErrorText, closeCamera, openCamera, openPoseDetector, releasePoseDetector } from '../services/poseEngine';
import { speak, stopVoice } from '../services/voice';
import { disableWakeLock, enableWakeLock } from '../services/wakeLock';
import { Button } from '../ui/Button';
import { useOverlay } from '../ui/Sheet';

/* ---------- Preferences of this device ---------- */

interface CameraPrefs {
  facing: Facing;
  /** null = mirrored with the front camera only, like the Camera app */
  mirror: boolean | null;
  voice: boolean;
  autoValidate: boolean;
}

const PREFS_KEY = 'pulsefit_camera_v1';
const DEFAULT_PREFS: CameraPrefs = { facing: 'user', mirror: null, voice: true, autoValidate: true };

function loadPrefs(): CameraPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}

/* ---------- Skeleton drawn over the picture ---------- */

const CYAN = '#22d3ee';
const GREEN = '#34d399';
const ORANGE = '#fb923c';
const { shoulder, elbow, wrist, hip, knee, ankle } = LANDMARK;
const BONES: ReadonlyArray<readonly [number, number]> = [
  [shoulder.L, shoulder.R], [hip.L, hip.R], [shoulder.L, hip.L], [shoulder.R, hip.R],
  [shoulder.L, elbow.L], [elbow.L, wrist.L], [shoulder.R, elbow.R], [elbow.R, wrist.R],
  [hip.L, knee.L], [knee.L, ankle.L], [hip.R, knee.R], [knee.R, ankle.R],
];

function drawSkeleton(canvas: HTMLCanvasElement, video: HTMLVideoElement, points: PosePoint[] | null, active: ReadonlySet<number>, tint: string): void {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  if (!points) return;

  // Same crop as object-fit: cover
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const [w, h] = [video.videoWidth * scale, video.videoHeight * scale];
  const at = (i: number) => ({ x: points[i].x * w + (width - w) / 2, y: points[i].y * h + (height - h) / 2 });
  const shown = (i: number) => (points[i].visibility ?? 0) > 0.4;
  const size = Math.max(4, Math.min(width, height) / 90);

  g.lineCap = 'round';
  // A wide transparent line under a thin bright one: neon glow without the cost of a blur
  for (const [lineWidth, alpha] of [[size * 3.2, 0.22], [size, 1]] as const) {
    g.globalAlpha = alpha;
    g.lineWidth = lineWidth;
    for (const [a, b] of BONES) {
      if (!shown(a) || !shown(b)) continue;
      const [p, q] = [at(a), at(b)];
      g.strokeStyle = active.has(a) && active.has(b) ? tint : CYAN;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(q.x, q.y);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  for (const pair of [shoulder, elbow, wrist, hip, knee, ankle]) {
    for (const i of [pair.L, pair.R]) {
      if (!shown(i)) continue;
      const p = at(i);
      g.fillStyle = active.has(i) ? tint : '#ffffff';
      g.beginPath();
      g.arc(p.x, p.y, active.has(i) ? size * 1.5 : size * 0.8, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/* ---------- Pieces of interface, always light on dark: they sit on the camera picture ---------- */

const RoundButton: React.FC<{ icon: LucideIcon; label: string; pressed?: boolean; onClick: () => void }> = ({ icon: Icon, label, pressed, onClick }) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed}
    onClick={onClick}
    className={cx('press flex h-12 w-12 shrink-0 items-center justify-center rounded-full', pressed ? 'bg-white text-black' : 'bg-black/55 text-white')}
  >
    <Icon aria-hidden className="h-[22px] w-[22px]" />
  </button>
);

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const sameView = (a: CoachView, b: CoachView) =>
  (Object.keys(a) as (keyof CoachView)[]).every((key) => key === 'depth' || a[key] === b[key]);

export interface CameraCoachModalProps {
  exerciseName: string;
  profile: CoachProfile;
  /** Reps or seconds (per side). null = as many as possible */
  goal: number | null;
  soundEnabled: boolean;
  /** Called once. `validated`: save it now; otherwise only keep the number. 0 = nothing was done */
  onResult: (value: number, validated: boolean) => void;
}

export const CameraCoachModal: React.FC<CameraCoachModalProps> = ({ exerciseName, profile, goal, soundEnabled, onResult }) => {
  const [prefs, setPrefs] = useState(loadPrefs);
  const [session] = useState(() => new CoachSession(profile, { goal, autoValidate: prefs.autoValidate }));
  const [view, setView] = useState<CoachView>(() => ({ ...session.view }));
  const [status, setStatus] = useState<'loading' | 'live' | 'manual'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [manualRunning, setManualRunning] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);

  const hold = isHold(profile);
  const mirrored = prefs.mirror ?? prefs.facing === 'user';

  const updatePrefs = (patch: Partial<CameraPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Private mode: kept until the camera closes
    }
  };

  const finish = (validated: boolean) => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (!validated) stopVoice();
    onResult(session.value(), validated && session.value() > 0);
  };

  useOverlay(true, panelRef, () => finish(false));

  const refresh = useCallback(() => setView((shown) => (sameView(shown, session.view) ? shown : { ...session.view })), [session]);

  const react = (events: CoachEvent[]) => {
    for (const event of events) {
      if (event.type === 'say') {
        if (prefs.voice) speak(event.text, event.urgent);
      } else if (event.type === 'rep') {
        playRepBeep(soundEnabled);
        triggerHaptic(45);
      } else if (event.type === 'tick') {
        playCountdownTick(soundEnabled);
        triggerHaptic(20);
      } else if (event.type === 'go' || event.type === 'goal') {
        playRestEndBeep(soundEnabled);
        triggerHaptic([100, 50, 100]);
      } else if (event.type === 'warn') {
        playWarnBeep(soundEnabled);
      } else if (event.type === 'finish') {
        finish(true);
      }
    }
  };
  // The camera loop outlives renders and must always use the current preferences
  const reactRef = useRef(react);
  reactRef.current = react;

  useEffect(() => {
    enableWakeLock('camera').catch(() => undefined);
    return () => {
      disableWakeLock('camera').catch(() => undefined);
      releasePoseDetector();
      // After a validated set, "Série validée" may still be playing
      if (!doneRef.current) stopVoice();
    };
  }, []);

  useEffect(() => {
    session.autoValidate = prefs.autoValidate;
  }, [session, prefs.autoValidate]);

  // Camera + detection. Everything stops as soon as this view closes or changes camera.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let request = 0;
    const active = new Set(activeParts(profile).flatMap((part) => [LANDMARK[part].L, LANDMARK[part].R]));

    const giveUp = (reason: unknown) => {
      if (stopped) return;
      console.warn('camera coach', reason);
      cancelAnimationFrame(request);
      closeCamera(stream);
      stream = null;
      setError(cameraErrorText(reason));
      setStatus('manual');
    };

    const connect = async () => {
      const opened = await openCamera(prefs.facing);
      if (stopped) {
        closeCamera(opened);
        return;
      }
      closeCamera(stream);
      stream = opened;
      video.srcObject = opened;
      await video.play();
    };

    const run = async () => {
      // Both at once: the download and the permission question do not wait for each other
      const detectorReady = openPoseDetector();
      detectorReady.catch(() => undefined);
      await connect();
      const detector = await detectorReady;
      if (stopped) return;
      setError(null);
      setStatus('live');

      let lastFrame = -1;
      let lastRun = 0;
      const tick = () => {
        if (stopped) return;
        request = requestAnimationFrame(tick);
        const now = performance.now();
        // 30 pictures per second are enough, and each one is read only once
        if (document.hidden || video.readyState < 2 || video.currentTime === lastFrame || now - lastRun < 28) return;
        lastFrame = video.currentTime;
        lastRun = now;
        try {
          const events = session.update(detector.detect(video, now), now);
          const { tone, depth, running } = session.view;
          const tint = tone === 'warn' ? ORANGE : running || (depth !== null && depth >= 0.97) ? GREEN : CYAN;
          drawSkeleton(canvas, video, session.picture, active, tint);
          if (gaugeRef.current) {
            gaugeRef.current.style.transform = `scaleY(${depth ?? 0})`;
            gaugeRef.current.style.backgroundColor = tint;
          }
          refresh();
          reactRef.current(events);
        } catch (reason) {
          giveUp(reason);
        }
      };
      request = requestAnimationFrame(tick);
    };
    run().catch(giveUp);

    // iOS ends the camera when the app goes to the background
    const onVisible = () => {
      if (document.hidden || stopped || !stream) return;
      if (stream.getVideoTracks().some((track) => track.readyState === 'ended')) connect().catch(giveUp);
      else video.play().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      document.removeEventListener('visibilitychange', onVisible);
      closeCamera(stream);
      video.srcObject = null;
    };
  }, [session, profile, prefs.facing, attempt, refresh]);

  // Without the camera, holds still get a stopwatch
  useEffect(() => {
    if (!manualRunning) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      session.adjust((now - last) / 1000);
      last = now;
      refresh();
    }, 200);
    return () => window.clearInterval(timer);
  }, [manualRunning, session, refresh]);

  const adjust = (delta: number) => {
    session.adjust(delta);
    triggerHaptic(20);
    refresh();
  };

  const manual = status === 'manual';
  const goalText = goal === null ? null : hold ? clock(goal) : String(goal);
  const step = hold ? 5 : 1;

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Coach caméra : ${exerciseName}`}
      tabIndex={-1}
      className="fixed inset-0 z-[9999] overflow-hidden bg-black text-white"
    >
      <div className={cx('absolute inset-0', manual && 'hidden')} style={mirrored ? { transform: 'scaleX(-1)' } : undefined}>
        <video ref={videoRef} muted playsInline autoPlay aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-black/75 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 to-transparent" />

      {/* Depth of the movement */}
      {!manual && 'low' in profile && view.stage === 'active' && (
        <div aria-hidden className="absolute bottom-[24%] right-[max(env(safe-area-inset-right),14px)] top-[32%] w-4 overflow-hidden rounded-full bg-white/25">
          <div ref={gaugeRef} className="h-full w-full origin-top rounded-full" style={{ transform: 'scaleY(0)' }} />
        </div>
      )}

      <div
        className="safe-top safe-bottom relative flex h-full flex-col"
        style={{ paddingLeft: 'max(env(safe-area-inset-left), 16px)', paddingRight: 'max(env(safe-area-inset-right), 16px)' }}
      >
        <div className="flex items-center gap-2">
          <RoundButton icon={X} label="Fermer la caméra" onClick={() => finish(false)} />
          <p className="min-w-0 flex-1 truncate px-1 text-title3">{exerciseName}</p>
          {!manual && (
            <>
              <RoundButton
                icon={SwitchCamera}
                label={prefs.facing === 'user' ? 'Passer à la caméra arrière' : 'Passer à la caméra avant'}
                onClick={() => updatePrefs({ facing: prefs.facing === 'user' ? 'environment' : 'user', mirror: null })}
              />
              <RoundButton icon={FlipHorizontal2} label="Miroir" pressed={mirrored} onClick={() => updatePrefs({ mirror: !mirrored })} />
            </>
          )}
          <RoundButton
            icon={prefs.voice ? Volume2 : VolumeX}
            label={prefs.voice ? 'Couper la voix' : 'Activer la voix'}
            onClick={() => {
              if (prefs.voice) stopVoice();
              updatePrefs({ voice: !prefs.voice });
            }}
          />
        </div>

        {/* Readable from two meters away */}
        <div className="pointer-events-none mt-2 flex flex-col items-center text-center [text-shadow:0_2px_16px_rgb(0_0_0/0.7)]">
          {(view.stage === 'active' || manual) && (
            <p role="timer" aria-live="off" className="tnum font-bold leading-none tracking-tight">
              <span
                key={hold ? 'hold' : view.count}
                className={cx('inline-block', !hold && 'anim-pop', hold ? 'text-[clamp(84px,24vmin,210px)]' : 'text-[clamp(120px,38vmin,320px)]')}
              >
                {hold ? clock(view.count) : view.count}
              </span>
              {goalText && <span className={cx('text-[clamp(36px,10vmin,84px)] text-white/70', hold && 'mt-1 block')}> / {goalText}</span>}
            </p>
          )}
          {view.stage === 'countdown' && !manual && (
            <p aria-hidden key={view.countdown} className="anim-pop tnum text-[clamp(160px,52vmin,420px)] font-bold leading-none">
              {view.countdown}
            </p>
          )}
          {profile.eachSide && !manual && <p className="mt-1 text-title2">{view.side === 1 ? '1er côté' : '2e côté'}</p>}
          {!manual && status === 'live' && view.message && (
            <p
              role="status"
              className={cx(
                'mt-3 rounded-3xl px-6 py-3 text-[clamp(28px,7.5vmin,60px)] font-bold leading-tight [text-shadow:none]',
                view.tone === 'warn' ? 'bg-[#fb923c] text-black' : view.tone === 'ok' ? 'bg-[#34d399] text-black' : 'bg-black/65'
              )}
            >
              {view.closing !== null ? `Validation dans ${view.closing}…` : view.message}
            </p>
          )}
          {!manual && status === 'live' && !view.message && view.closing !== null && (
            <p role="status" className="mt-3 rounded-3xl bg-[#34d399] px-6 py-3 text-[clamp(28px,7.5vmin,60px)] font-bold leading-tight text-black [text-shadow:none]">
              Validation dans {view.closing}…
            </p>
          )}
        </div>

        <div className="min-h-0 flex-1" />

        {status === 'loading' && (
          <div role="status" className="mx-auto mb-4 max-w-md rounded-3xl bg-black/65 p-5 text-center">
            <RefreshCw aria-hidden className="mx-auto mb-3 h-7 w-7 motion-safe:animate-spin" />
            <p className="text-title3">Préparation du coach caméra…</p>
            <p className="mt-1 text-body text-white/80">
              Le premier chargement prend quelques secondes. Tout est analysé sur ton appareil : aucune image n’est enregistrée ni envoyée.
            </p>
          </div>
        )}

        {manual && (
          <div role="alert" className="mx-auto mb-4 w-full max-w-md rounded-3xl bg-white/10 p-5">
            <p className="text-title3">Compteur manuel</p>
            <p className="mt-1 text-body text-white/80">{error}</p>
            <div className="mt-4 flex flex-col gap-2">
              {hold ? (
                <Button variant="primary" size="lg" block icon={manualRunning ? Pause : Play} onClick={() => setManualRunning((on) => !on)}>
                  {manualRunning ? 'Pause' : 'Démarrer le chrono'}
                </Button>
              ) : (
                <Button variant="primary" size="lg" block icon={Plus} onClick={() => adjust(1)}>
                  1 répétition
                </Button>
              )}
              <Button
                block
                icon={Camera}
                onClick={() => {
                  setManualRunning(false);
                  setStatus('loading');
                  setAttempt((n) => n + 1);
                }}
              >
                Réessayer la caméra
              </Button>
            </div>
          </div>
        )}

        <div className="mx-auto w-full max-w-xl pb-1">
          {view.stage !== 'active' && status === 'live' && (
            <div className="mb-3 flex items-center gap-3">
              <p className="min-w-0 flex-1 text-body text-white/90">{profile.place}</p>
              <button
                type="button"
                className="press min-h-[48px] shrink-0 rounded-ctl bg-white/20 px-4 text-body font-semibold"
                onClick={() => {
                  react(session.startNow());
                  refresh();
                }}
              >
                Démarrer
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <RoundButton icon={Minus} label={hold ? 'Retirer 5 secondes' : 'Retirer une répétition'} onClick={() => adjust(-step)} />
            <RoundButton icon={Plus} label={hold ? 'Ajouter 5 secondes' : 'Ajouter une répétition'} onClick={() => adjust(step)} />
            <Button variant="primary" size="lg" icon={Check} className="min-w-0 flex-1" disabled={view.count < 1 && session.value() < 1} onClick={() => finish(true)}>
              Valider
            </Button>
          </div>
          {!manual && (
            <button
              type="button"
              role="switch"
              aria-checked={prefs.autoValidate}
              onClick={() => updatePrefs({ autoValidate: !prefs.autoValidate })}
              className="mt-2 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-ctl px-1 text-left"
            >
              <span className="text-body font-medium">Validation auto à la fin de la série</span>
              <span aria-hidden className={cx('flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 transition-colors', prefs.autoValidate ? 'justify-end bg-[#34d399]' : 'justify-start bg-white/30')}>
                <span className="h-6 w-6 rounded-full bg-white" />
              </span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
