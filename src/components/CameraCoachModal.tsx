import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, FlipHorizontal2, Hand, Minus, Pause, Play, Plus, RefreshCw, SwitchCamera, Volume2, VolumeX, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { CoachProfile, isHold, placeText } from '../data/cameraCoach';
import { CoachEvent, CoachSession, CoachView, LANDMARK, PosePoint, activeParts, reachedAt, spokenResult } from '../engine/poseCoach';
import { reliableBones } from '../engine/poseMeasures';
import { cx } from '../lib/cx';
import { playCountdownTick, playRepBeep, playRestEndBeep, playWarnBeep, triggerHaptic } from '../services/audio';
import { CameraPrefs, loadCameraPrefs, saveCameraPrefs } from '../services/cameraPrefs';
import { PoseDetector, cameraErrorText, closeCamera, openCamera, openPoseDetector, releasePoseDetector } from '../services/poseEngine';
import { speak, stopVoice } from '../services/voice';
import { disableWakeLock, enableWakeLock } from '../services/wakeLock';
import { Button } from '../ui/Button';
import { useOverlay } from '../ui/Sheet';

/* ---------- Skeleton drawn over the picture ---------- */

const CYAN = '#22d3ee';
const GREEN = '#34d399';
const ORANGE = '#fb923c';
const RED = '#ef4444';
const { shoulder, elbow, wrist, hip, knee, ankle } = LANDMARK;

/** Only what is really seen: the detector also returns guesses for hidden legs, which are never drawn */
function drawSkeleton(canvas: HTMLCanvasElement, video: HTMLVideoElement, points: PosePoint[] | null, reliable: readonly boolean[], active: ReadonlySet<number>, tint: string): void {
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
  const bones = reliableBones(reliable);
  const size = Math.max(4, Math.min(width, height) / 90);

  g.lineCap = 'round';
  // A wide transparent line under a thin bright one: neon glow without the cost of a blur
  for (const [lineWidth, alpha] of [[size * 3.2, 0.22], [size, 1]] as const) {
    g.globalAlpha = alpha;
    g.lineWidth = lineWidth;
    for (const [a, b] of bones) {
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
      if (!reliable[i]) continue;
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

const TONES: Record<CoachView['tone'], string> = { info: 'bg-black/65', ok: 'bg-[#34d399] text-black', warn: 'bg-[#fb923c] text-black', stop: 'bg-[#dc2626] text-white' };

const clock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

const sameView = (a: CoachView, b: CoachView) =>
  (Object.keys(a) as (keyof CoachView)[]).every((key) => key === 'depth' || a[key] === b[key]);

/** One set to do in front of the camera. A new key starts a new count, without closing the camera. */
export interface CameraTask {
  key: string;
  title: string;
  subtitle?: string;
  profile: CoachProfile;
  /** Reps or seconds (per side). null = as many as possible */
  goal: number | null;
}

export interface CameraCoachModalProps {
  task: CameraTask;
  soundEnabled: boolean;
  /** Called once per task. validated: save it now; otherwise only keep the number. 0 = nothing was done */
  onResult: (value: number, validated: boolean) => void;
  /** Whole workout: sets save themselves, and the close button gives way to the manual mode */
  guided?: boolean;
  /** off = camera asleep, warm = camera on but nothing is counted yet */
  standby?: 'off' | 'warm' | null;
  /** Shown over the camera, e.g. the rest between two sets */
  children?: React.ReactNode;
}

export const CameraCoachModal: React.FC<CameraCoachModalProps> = ({ task, soundEnabled, onResult, guided = false, standby = null, children }) => {
  const [prefs, setPrefs] = useState(loadCameraPrefs);
  const { profile, goal } = task;
  const autoValidate = guided || prefs.autoValidate;
  const session = useMemo(
    () => new CoachSession(profile, { goal, autoValidate, tolerant: prefs.tolerant, stopAtGoal: guided, name: task.title }),
    // Settings changed during a set are applied to the running session below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [task.key]
  );
  const [view, setView] = useState<CoachView>(() => ({ ...session.view }));
  const [status, setStatus] = useState<'loading' | 'live' | 'manual'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [manualRunning, setManualRunning] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const percentRef = useRef<HTMLParagraphElement>(null);
  /** Key of the task that already gave its result */
  const doneRef = useRef<string | null>(null);
  const applyStandby = useRef<(mode: 'off' | 'warm' | null) => void>(() => undefined);

  const hold = isHold(profile);
  /** Part of the full movement that makes a rep count */
  const reached = reachedAt(profile, prefs.tolerant);
  const mirrored = prefs.mirror ?? prefs.facing === 'user';

  const updatePrefs = (patch: Partial<CameraPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveCameraPrefs(next);
  };

  const finish = (validated: boolean) => {
    if (doneRef.current === task.key) return;
    doneRef.current = task.key;
    setManualRunning(false);
    if (!validated) stopVoice();
    onResult(session.value(), validated && session.value() > 0);
  };

  useOverlay(true, panelRef, () => finish(false));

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
        // A guided workout has more to say: the rest, and what comes next
        if (prefs.voice && !guided) speak(`Série validée, ${spokenResult(session.value(), hold)} !`, true);
        finish(true);
      }
    }
  };
  // The camera loop outlives renders and sets: it always reads the current ones
  const live = useRef({ session, react, standby, profile, reached });
  live.current = { session, react, standby, profile, reached };

  const refresh = useCallback(() => {
    const now = live.current.session.view;
    setView((shown) => (sameView(shown, now) ? shown : { ...now }));
  }, []);
  useEffect(refresh, [session, refresh]);

  useEffect(() => {
    enableWakeLock('camera').catch(() => undefined);
    return () => {
      disableWakeLock('camera').catch(() => undefined);
      releasePoseDetector();
      // After a saved set, the voice may still be talking
      if (doneRef.current === null) stopVoice();
    };
  }, []);

  useEffect(() => {
    session.autoValidate = autoValidate;
    session.tolerant = prefs.tolerant;
  }, [session, autoValidate, prefs.tolerant]);

  // Camera + detection, for as long as this view is open. Everything stops with it.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    let stopped = false;
    let stream: MediaStream | null = null;
    let detector: PoseDetector | null = null;
    let request = 0;
    let lastFrame = -1;
    let lastRun = 0;

    const giveUp = (reason: unknown) => {
      if (stopped) return;
      console.warn('camera coach', reason);
      cancelAnimationFrame(request);
      closeCamera(stream);
      stream = null;
      detector = null;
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

    const tick = () => {
      if (stopped || !detector) return;
      request = requestAnimationFrame(tick);
      const now = performance.now();
      // 30 pictures per second are enough, and each one is read only once
      if (document.hidden || video.readyState < 2 || video.currentTime === lastFrame || now - lastRun < 28) return;
      lastFrame = video.currentTime;
      lastRun = now;
      try {
        const { session: current, profile: watched, reached: line } = live.current;
        const events = current.update(detector.detect(video, now), now);
        const { tone, depth, running } = current.view;
        const tint = tone === 'stop' ? RED : tone === 'warn' ? ORANGE : running || (depth !== null && depth >= line) ? GREEN : CYAN;
        const active = new Set(activeParts(watched).flatMap((part) => [LANDMARK[part].L, LANDMARK[part].R]));
        drawSkeleton(canvas, video, current.picture, current.reliable, active, tint);
        if (gaugeRef.current) {
          gaugeRef.current.style.transform = `scaleY(${depth ?? 0})`;
          gaugeRef.current.style.backgroundColor = tint;
        }
        if (percentRef.current) percentRef.current.textContent = `${Math.round((depth ?? 0) * 100)} %`;
        refresh();
        live.current.react(events);
      } catch (reason) {
        giveUp(reason);
      }
    };

    /** Between two sets the camera sleeps: no picture is taken nor analysed, and the phone cools down */
    applyStandby.current = (mode) => {
      if (stopped || !stream || !detector) return;
      cancelAnimationFrame(request);
      const tracks = stream.getVideoTracks();
      if (mode === 'off') {
        video.pause();
        tracks.forEach((track) => (track.enabled = false));
        return;
      }
      tracks.forEach((track) => (track.enabled = true));
      const ready = tracks.some((track) => track.readyState === 'ended') ? connect() : video.play();
      ready.catch((reason) => {
        // A play() interrupted by the next pause is not a failure
        if (!(reason instanceof DOMException && reason.name === 'AbortError')) giveUp(reason);
      });
      if (mode === null) request = requestAnimationFrame(tick);
    };

    const run = async () => {
      // Both at once: the download and the permission question do not wait for each other
      const detectorReady = openPoseDetector();
      detectorReady.catch(() => undefined);
      await connect();
      detector = await detectorReady;
      if (stopped) return;
      setError(null);
      setStatus('live');
      applyStandby.current(live.current.standby);
    };
    run().catch(giveUp);

    // iOS ends the camera when the app goes to the background
    const onVisible = () => {
      if (!document.hidden && live.current.standby !== 'off') applyStandby.current(live.current.standby);
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      document.removeEventListener('visibilitychange', onVisible);
      closeCamera(stream);
      video.srcObject = null;
    };
  }, [prefs.facing, attempt, refresh]);

  useEffect(() => applyStandby.current(standby), [standby]);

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
      aria-label={`Coach caméra : ${task.title}`}
      tabIndex={-1}
      className="theme-dark fixed inset-0 z-[9999] overflow-hidden bg-black text-white"
    >
      <div className={cx('absolute inset-0', manual && 'hidden')} style={mirrored ? { transform: 'scaleX(-1)' } : undefined}>
        <video ref={videoRef} muted playsInline autoPlay aria-hidden className="absolute inset-0 h-full w-full object-cover" />
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-black/75 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/80 to-transparent" />

      {/* How far the movement goes, from 0 to 100 %. The line is where a rep starts to count. */}
      {!manual && !hold && view.stage === 'active' && (
        <div aria-hidden className="absolute bottom-[30%] right-[max(env(safe-area-inset-right),12px)] top-[30%] flex w-14 flex-col items-center gap-1.5">
          <p ref={percentRef} className="tnum text-title3 [text-shadow:0_1px_6px_rgb(0_0_0/0.9)]">
            0 %
          </p>
          <div className="relative min-h-0 w-5 flex-1">
            <div className="h-full w-full overflow-hidden rounded-full bg-white/25">
              <div ref={gaugeRef} className="h-full w-full origin-bottom rounded-full" style={{ transform: 'scaleY(0)' }} />
            </div>
            <div className="absolute -inset-x-1.5 h-0.5 bg-white" style={{ bottom: `${reached * 100}%` }} />
          </div>
        </div>
      )}

      {/* inert: what is behind the rest screen cannot be reached */}
      <div
        {...(children ? { inert: '' } : {})}
        className="safe-top safe-bottom relative flex h-full flex-col"
        style={{ paddingLeft: 'max(env(safe-area-inset-left), 16px)', paddingRight: 'max(env(safe-area-inset-right), 16px)' }}
      >
        <div className="flex items-center gap-2">
          {guided ? (
            <button
              type="button"
              aria-label="Quitter caméra / Mode manuel"
              onClick={() => finish(false)}
              className="press flex min-h-[48px] shrink-0 items-center gap-2 rounded-full bg-black/55 px-4 text-body font-semibold"
            >
              <Hand aria-hidden className="h-5 w-5" />
              Mode manuel
            </button>
          ) : (
            <RoundButton icon={X} label="Fermer la caméra" onClick={() => finish(false)} />
          )}
          <div className="min-w-0 flex-1 px-1 text-center">
            <p className="hidden truncate text-title3 landscape:block">
              {task.title}
              {task.subtitle && <span className="text-white/75"> · {task.subtitle}</span>}
            </p>
          </div>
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
        <div className="mt-2 text-center [text-shadow:0_1px_8px_rgb(0_0_0/0.8)] landscape:hidden">
          <p className="truncate text-title2">{task.title}</p>
          {task.subtitle && <p className="tnum text-body text-white/80">{task.subtitle}</p>}
        </div>

        {/* Readable from two meters away */}
        <div className="pointer-events-none mt-1 flex flex-col items-center text-center [text-shadow:0_2px_16px_rgb(0_0_0/0.7)]">
          {(view.stage === 'active' || manual || (view.stage === 'framing' && goalText)) && (
            <p role="timer" aria-live="off" className="tnum font-bold leading-none tracking-tight">
              <span
                key={hold ? 'hold' : view.count}
                className={cx('inline-block', !hold && 'anim-pop', hold ? 'text-[clamp(84px,24vmin,210px)]' : 'text-[clamp(112px,34vmin,300px)]')}
              >
                {hold ? clock(view.count) : view.count}
              </span>
              {goalText && (
                <span className={cx('text-[clamp(36px,10vmin,84px)] text-white/70', hold && 'mt-1 block')}>
                  {' '}
                  / {goalText}
                  {!hold && <span className="text-[0.55em]"> {goal === 1 ? 'rep' : 'reps'}</span>}
                </span>
              )}
            </p>
          )}
          {view.stage === 'countdown' && !manual && (
            <p aria-hidden key={view.countdown} className="anim-pop tnum text-[clamp(160px,48vmin,420px)] font-bold leading-none">
              {view.countdown}
            </p>
          )}
          {profile.eachSide && !manual && <p className="mt-1 text-title2">{view.side === 1 ? '1er côté' : '2e côté'}</p>}
          {!manual && status === 'live' && (view.message || view.closing !== null) && (
            <p
              role="status"
              className={cx(
                'mt-3 max-w-[calc(100%-120px)] rounded-3xl px-5 py-3 text-[clamp(26px,6.6vmin,56px)] font-bold leading-tight [text-shadow:none]',
                TONES[view.closing !== null ? 'ok' : view.tone]
              )}
            >
              {view.closing !== null ? `Validation dans ${view.closing}…` : view.message}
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

        <div className="mx-auto w-full max-w-xl pb-1 landscape:max-w-3xl">
          {view.stage !== 'active' && status === 'live' && (
            <div className="mb-3 flex items-center gap-3">
              <p className="min-w-0 flex-1 text-body text-white/90">{placeText(profile)}</p>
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
          {/* Side by side when the phone lies on its side: there is no height to spare */}
          <div className="landscape:flex landscape:items-center landscape:gap-8">
            {!manual && profile.kind !== 'clock' && (
              <div role="radiogroup" aria-label="Sensibilité" className="mt-2 flex min-h-[44px] items-center justify-between gap-3 px-1 landscape:mt-1 landscape:flex-1">
                <span className="text-body font-medium">Sensibilité</span>
                <span className="flex rounded-full bg-white/20 p-1">
                  {([['Strict', false], ['Tolérant', true]] as const).map(([label, tolerant]) => (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={prefs.tolerant === tolerant}
                      onClick={() => updatePrefs({ tolerant })}
                      className={cx('hit-44 min-h-[36px] rounded-full px-4 text-body font-semibold', prefs.tolerant === tolerant ? 'bg-white text-black' : 'text-white')}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </div>
            )}
            {!manual && !guided && (
              <button
                type="button"
                role="switch"
                aria-checked={prefs.autoValidate}
                onClick={() => updatePrefs({ autoValidate: !prefs.autoValidate })}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-ctl px-1 text-left landscape:mt-1 landscape:w-auto landscape:flex-1"
              >
                <span className="text-body font-medium">Validation auto à la fin de la série</span>
                <span aria-hidden className={cx('flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 transition-colors', prefs.autoValidate ? 'justify-end bg-[#34d399]' : 'justify-start bg-white/30')}>
                  <span className="h-6 w-6 rounded-full bg-white" />
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
      {children}
    </div>,
    document.body
  );
};
