import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { cx } from '../lib/cx';
import { prefersReducedMotion } from '../lib/motion';
import { Figure, ViewName } from './figure';
import type { Playback } from './playback';
import type { Movement } from './types';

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
  label,
  className,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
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

  return (
    <svg
      ref={svgRef}
      role="img"
      aria-label={label}
      className={cx('block w-full', className)}
      style={{ aspectRatio: `${width} / ${height}` }}
    />
  );
};
