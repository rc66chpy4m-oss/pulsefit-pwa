import React, { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Rotate3d, RotateCcw } from 'lucide-react';
import { cx } from '../lib/cx';
import { prefersReducedMotion } from '../lib/motion';
import { Figure } from './figure';
import type { Playback } from './playback';
import type { Movement, ViewName } from './types';
import { useOrbitGestures } from './useOrbitGestures';

export type StageSize = 'lying' | 'upright' | 'compact' | 'wide-half' | 'tall-half';

const SIZES: Record<StageSize, { width: number; height: number; margin: { top: number; side: number; bottom: number } }> = {
  lying: { width: 340, height: 212, margin: { top: 36, side: 16, bottom: 14 } },
  upright: { width: 340, height: 304, margin: { top: 44, side: 16, bottom: 14 } },
  compact: { width: 340, height: 190, margin: { top: 12, side: 16, bottom: 10 } },
  'wide-half': { width: 340, height: 136, margin: { top: 16, side: 18, bottom: 16 } },
  'tall-half': { width: 168, height: 224, margin: { top: 16, side: 12, bottom: 14 } },
};

interface RigStageProps {
  movement: Movement;
  playback: Playback;
  view: ViewName;
  guides: boolean;
  size: StageSize;
  faulty?: boolean;
  /** Lets the user turn around the figure and zoom */
  freeCamera?: boolean;
  /** Off when a neighbour following the same camera already has the button */
  cameraButton?: boolean;
  label: string;
  className?: string;
}

/** Hosts a Figure. React mounts it and passes settings; the figure draws itself. */
export const RigStage: React.FC<RigStageProps> = ({
  movement,
  playback,
  view,
  guides,
  size,
  faulty = false,
  freeCamera = false,
  cameraButton = true,
  label,
  className,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<Figure | null>(null);
  const initialView = useRef(view);
  const { width, height } = SIZES[size];

  useLayoutEffect(() => {
    const figure = new Figure(svgRef.current!, movement, { ...SIZES[size], faulty }, initialView.current);
    figureRef.current = figure;
    return playback.attach(figure);
  }, [movement, playback, size, faulty]);

  useEffect(() => {
    initialView.current = view;
    figureRef.current?.setView(view, !prefersReducedMotion());
    playback.wake();
  }, [view, playback]);

  useLayoutEffect(() => figureRef.current?.setGuides(guides), [guides, movement, size, faulty]);

  const { orbit } = playback;
  const moved = useSyncExternalStore(orbit.subscribe, orbit.isFree);
  useOrbitGestures(padRef, figureRef, orbit, freeCamera);

  const drawing = (
    <svg
      ref={svgRef}
      role="img"
      aria-label={label}
      className={cx('block w-full', freeCamera && 'pointer-events-none', className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    />
  );
  if (!freeCamera) return drawing;

  return (
    <div className="relative">
      <div
        ref={padRef}
        tabIndex={0}
        role="group"
        aria-label="Caméra libre : flèches pour tourner, + et − pour zoomer, 0 pour réinitialiser"
        className="orbit-pad"
      >
        {drawing}
      </div>
      <div className={cx('pointer-events-none absolute bottom-2 right-2 h-9 w-9 items-center justify-center', cameraButton ? 'flex' : 'hidden')}>
        {moved ? (
          <button
            type="button"
            aria-label="Réinitialiser la vue"
            title="Réinitialiser la vue"
            onClick={() => {
              // The button is about to disappear: keep the keyboard where it was
              padRef.current?.focus({ preventScroll: true });
              orbit.reset(!prefersReducedMotion());
            }}
            className="press hit-44 anim-pop pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-ink-2 shadow-card"
          >
            <RotateCcw aria-hidden className="h-4 w-4" />
          </button>
        ) : (
          <Rotate3d aria-hidden className="h-[18px] w-[18px] text-ink-3" />
        )}
      </div>
    </div>
  );
};
