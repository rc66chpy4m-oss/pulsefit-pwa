import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Pause, Play, X } from 'lucide-react';
import { cx } from '../lib/cx';
import { prefersReducedMotion } from '../lib/motion';
import { RigStage } from '../rig/RigStage';
import type { Frame } from '../rig/figure';
import { getMovement } from '../rig/moves';
import { Playback } from '../rig/playback';
import { phaseStarts, totalSeconds } from '../rig/timeline';
import type { Movement, PhaseKind, ViewName } from '../rig/types';
import type { ExerciseCoachingGuide, ExerciseDefinition } from '../types';
import { IconButton } from '../ui/Button';
import { Chip, Segmented } from '../ui/Controls';

export interface ExercisePlayerHandle {
  /** Pauses on the start of a phase */
  showPhase: (index: number) => void;
}

interface ExercisePlayerProps {
  exercise: ExerciseDefinition;
  coaching: ExerciseCoachingGuide;
  onPhaseChange?: (index: number) => void;
}

type Speed = 0.5 | 1 | 1.5;
type Tab = ViewName | 'compare';

/** Owns the clock of one movement and stops it while the stage is off screen. */
function useMovementClock(movement: Movement, playing: boolean, speed: number, onFrame: (frame: Frame, progress: number) => void) {
  const playback = useMemo(() => {
    const clock = new Playback(movement);
    // Without motion, open on the most telling instant: the end of the first movement
    if (prefersReducedMotion()) clock.progress = phaseStarts(movement)[2] + 1e-6;
    return clock;
  }, [movement]);
  const rootRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(onFrame);
  frameRef.current = onFrame;

  useLayoutEffect(() => {
    playback.onFrame = (frame, progress) => frameRef.current(frame, progress);
    playback.seek(playback.progress);
    return () => playback.dispose();
  }, [playback]);

  useEffect(() => playback.configure({ playing, speed }), [playback, playing, speed]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => playback.configure({ visible: entry.isIntersecting }), {
      threshold: 0.1,
    });
    observer.observe(rootRef.current!);
    return () => observer.disconnect();
  }, [playback]);

  return { playback, rootRef };
}

/** Current instruction, with a dot that fills and empties with the breath */
const BreathDot: React.FC<{ dotRef: React.Ref<HTMLSpanElement> }> = ({ dotRef }) => (
  <span aria-hidden className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-accent/25">
    <span ref={dotRef} className="h-3.5 w-3.5 rounded-full bg-accent" style={{ transform: 'scale(0.4)' }} />
  </span>
);

const CuePill: React.FC<{ cue: string; dotRef: React.Ref<HTMLSpanElement> }> = ({ cue, dotRef }) => (
  <span className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-2 rounded-full bg-surface/90 py-1 pl-2 pr-3 text-sub font-medium text-ink shadow-card">
    <BreathDot dotRef={dotRef} />
    {cue}
  </span>
);

/** Two short lines in the corner: a pill would cover the head of a standing figure at this size */
const CueCaption: React.FC<{ cue: string; detail: string; dotRef: React.Ref<HTMLSpanElement> }> = ({ cue, detail, dotRef }) => (
  <span className="pointer-events-none absolute left-3.5 top-3 max-w-[38%] text-left text-sub">
    <span className="flex items-center gap-2 font-semibold text-ink">
      <BreathDot dotRef={dotRef} />
      {cue}
    </span>
    <span className="tnum mt-0.5 block text-ink-2">{detail}</span>
  </span>
);

const breathScale = (frame: Frame): string => `scale(${(0.4 + 0.6 * frame.breath).toFixed(2)})`;

const ANGLE_LABELS = { elbow: 'Coude', knee: 'Genou', hip: 'Hanche' } as const;

interface MovementPlayerProps {
  movement: Movement;
  coaching: ExerciseCoachingGuide;
  onPhaseChange?: (index: number) => void;
}

const MovementPlayer = forwardRef<ExercisePlayerHandle, MovementPlayerProps>(
  ({ movement, coaching, onPhaseChange }, ref) => {
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const [speed, setSpeed] = useState<Speed>(1);
    const [tab, setTab] = useState<Tab>(movement.bestView ?? 'side');
    const [guides, setGuides] = useState(true);
    const [phase, setPhase] = useState(0);
    const phaseRef = useRef(-1);
    const bars = useRef<Array<HTMLSpanElement | null>>([]);
    const dotRef = useRef<HTMLSpanElement>(null);
    const angleRef = useRef<HTMLSpanElement>(null);

    const timing = useMemo(() => {
      const total = totalSeconds(movement);
      return phaseStarts(movement).map((start, i) => {
        const { seconds, path } = movement.phases[i];
        const share = seconds / total;
        // Frozen on a movement, show it well under way; on a hold, the position itself
        return { start, share, still: start + share * (path.length > 0 ? 0.6 : 0.02) };
      });
    }, [movement]);

    const handleFrame = (frame: Frame, progress: number) => {
      timing.forEach(({ start, share }, i) => {
        const bar = bars.current[i];
        if (bar) bar.style.transform = `scaleX(${Math.min(1, Math.max(0, (progress - start) / share)).toFixed(3)})`;
      });
      if (dotRef.current) dotRef.current.style.transform = breathScale(frame);
      if (angleRef.current && frame.angle !== null) {
        const text = `${Math.round(frame.angle)}°`;
        if (angleRef.current.textContent !== text) angleRef.current.textContent = text;
      }
      if (frame.phaseIndex !== phaseRef.current) {
        phaseRef.current = frame.phaseIndex;
        setPhase(frame.phaseIndex);
        onPhaseChange?.(frame.phaseIndex);
      }
    };
    const { playback, rootRef } = useMovementClock(movement, playing, speed, handleFrame);

    const showPhase = useCallback(
      (index: number) => {
        setPlaying(false);
        playback.seek(timing[index].still);
      },
      [playback, timing]
    );
    useImperativeHandle(ref, () => ({ showPhase }), [showPhase]);

    /** Every tab opens on its own camera; touching the current one goes back to it */
    const selectTab = (next: Tab) => {
      if (next === tab) playback.orbit.reset(!prefersReducedMotion());
      else {
        playback.orbit.clear();
        setTab(next);
      }
    };

    const { lying } = movement;
    const mistake = coaching.detailedMistakes[movement.fault.mistake];
    const halves = [
      { faulty: false, title: 'Juste', icon: Check, tone: 'bg-ok/15 text-ok-ink', text: mistake.correction },
      { faulty: true, title: 'Erreur', icon: X, tone: 'bg-danger/15 text-danger-ink', text: mistake.mistake },
    ];

    return (
      <div ref={rootRef} className="space-y-3">
        {tab === 'compare' ? (
          <div className={cx('grid gap-2.5', !lying && 'grid-cols-2')}>
            {halves.map(({ faulty, title, icon: Icon, tone, text }) => (
              <figure key={title} className="hairline overflow-hidden rounded-card bg-stage">
                <RigStage
                  movement={movement}
                  playback={playback}
                  view={movement.fault.view}
                  guides={false}
                  size={lying ? 'wide-half' : 'tall-half'}
                  faulty={faulty}
                  freeCamera
                  cameraButton={faulty}
                  label={faulty ? 'Erreur fréquente animée' : 'Exécution correcte animée'}
                />
                <figcaption className="flex items-start gap-2 bg-surface p-3 text-sub text-ink-2">
                  <span className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-full', tone)}>
                    <Icon aria-hidden className="h-3 w-3" strokeWidth={3} />
                  </span>
                  <span>
                    <strong className="block font-semibold text-ink">{title}</strong>
                    {text}
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="hairline relative overflow-hidden rounded-card bg-stage">
            <RigStage
              movement={movement}
              playback={playback}
              view={tab}
              guides={guides}
              size={lying ? 'lying' : 'upright'}
              freeCamera
              label="Démonstration animée de l’exercice"
            />
            <CuePill cue={coaching.detailedSteps[phase].breath} dotRef={dotRef} />
            {guides && movement.angle && (
              <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-full bg-surface/90 px-3 py-1 text-sub font-medium text-ink-2 shadow-card">
                {ANGLE_LABELS[movement.angle]}{' '}
                <span ref={angleRef} className="tnum inline-block w-[34px] text-right font-semibold text-ok-ink" />
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Phases du mouvement">
          {coaching.detailedSteps.map(({ title }, index) => (
            <button
              key={title}
              type="button"
              aria-pressed={phase === index}
              aria-label={`Figer la phase ${index + 1} : ${title}`}
              onClick={() => showPhase(index)}
              className="flex min-h-[44px] flex-col gap-1.5 pt-1.5 text-left"
            >
              <span aria-hidden className="block h-1 w-full overflow-hidden rounded-full bg-track">
                <span
                  ref={(node) => {
                    bars.current[index] = node;
                  }}
                  className="block h-full w-full origin-left rounded-full bg-accent"
                  style={{ transform: 'scaleX(0)' }}
                />
              </span>
              <span
                className={cx(
                  'text-cap font-medium transition-colors duration-micro',
                  phase === index ? 'text-ink' : 'text-ink-3'
                )}
              >
                {title}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <IconButton
            icon={playing ? Pause : Play}
            label={playing ? 'Pause' : 'Lecture'}
            tone="accent"
            onClick={() => setPlaying((value) => !value)}
          />
          <Segmented<Speed>
            label="Vitesse"
            size="sm"
            className="flex-1"
            value={speed}
            onChange={setSpeed}
            options={[
              { value: 0.5, label: '0,5×' },
              { value: 1, label: '1×' },
              { value: 1.5, label: '1,5×' },
            ]}
          />
          <Chip
            selected={guides}
            icon={guides ? Eye : EyeOff}
            disabled={tab === 'compare'}
            onClick={() => setGuides((value) => !value)}
            className="disabled:opacity-40"
          >
            Repères
          </Chip>
        </div>

        <Segmented<Tab>
          label="Angle de vue"
          size="sm"
          value={tab}
          onChange={selectTab}
          options={[
            { value: 'side', label: 'Profil' },
            { value: 'front', label: movement.fromBehind ? 'Dos' : 'Face' },
            { value: 'third', label: movement.thirdView === 'top' ? 'Dessus' : 'Vue 3/4' },
            { value: 'compare', label: 'Bon/Erreur' },
          ]}
        />
      </div>
    );
  }
);
MovementPlayer.displayName = 'MovementPlayer';

/** Full tutorial player */
export const ExercisePlayer = forwardRef<ExercisePlayerHandle, ExercisePlayerProps>(({ exercise, coaching, onPhaseChange }, ref) => {
  const movement = getMovement(exercise);
  if (!movement) return null;
  return <MovementPlayer key={movement.id} ref={ref} movement={movement} coaching={coaching} onPhaseChange={onPhaseChange} />;
});
ExercisePlayer.displayName = 'ExercisePlayer';

/* ---------- Small looping preview used during a workout ---------- */

const WORDS: Record<PhaseKind, string> = {
  hold: 'Pause',
  lower: 'Inspire',
  lift: 'Expire',
  inhale: 'Inspire',
  exhale: 'Expire',
  enter: 'En place',
  release: 'Respire',
};

/** One word per phase: the coaching text stays in the tutorial */
function shortCue(movement: Movement, index: number): string {
  const { kind } = movement.phases[index];
  if (kind !== 'hold') return WORDS[kind];
  if (index === 0) return 'Prêt';
  return movement.kinds.includes('enter') ? 'Respire' : WORDS.hold;
}

const MovementPreview: React.FC<{ movement: Movement; className?: string }> = ({ movement, className }) => {
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [phase, setPhase] = useState(0);
  const dotRef = useRef<HTMLSpanElement>(null);
  const { playback, rootRef } = useMovementClock(movement, playing, 1, (frame) => {
    if (dotRef.current) dotRef.current.style.transform = breathScale(frame);
    setPhase(frame.phaseIndex);
  });
  const Icon = playing ? Pause : Play;

  return (
    <div ref={rootRef} className={className}>
      <button
        type="button"
        aria-label={playing ? 'Mettre l’animation en pause' : 'Lire l’animation'}
        onClick={() => setPlaying((value) => !value)}
        className="press press-soft hairline relative block w-full overflow-hidden rounded-card bg-stage"
      >
        <RigStage
          movement={movement}
          playback={playback}
          view={movement.bestView ?? 'side'}
          guides={false}
          size="compact"
          label="Démonstration animée de l’exercice"
        />
        <CueCaption
          cue={shortCue(movement, phase)}
          detail={`${movement.phases[phase].seconds.toLocaleString('fr-FR')} s`}
          dotRef={dotRef}
        />
        <span aria-hidden className="absolute bottom-2.5 right-2.5 text-ink-3">
          <Icon className="h-4 w-4" />
        </span>
      </button>
    </div>
  );
};

export const ExercisePreview: React.FC<{ exercise: ExerciseDefinition; className?: string }> = ({ exercise, className }) => {
  const movement = getMovement(exercise);
  return movement ? <MovementPreview key={movement.id} movement={movement} className={className} /> : null;
};
