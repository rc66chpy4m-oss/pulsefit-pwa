import type { Figure, Frame } from './figure';
import { Orbit } from './orbit';
import { onTick } from './ticker';
import { totalSeconds } from './timeline';
import type { Movement } from './types';

/**
 * The single clock of a tutorial. Every figure it drives (one, or the good/bad pair) shows the
 * same instant. It only ticks while something visible has to move.
 */
export class Playback {
  progress = 0;
  onFrame?: (frame: Frame, progress: number) => void;
  /** Camera moves made by the user, common to all figures */
  readonly orbit = new Orbit();

  private readonly cycleMs: number;
  private readonly alternate: boolean;
  private readonly figures = new Set<Figure>();
  private mirrored = false;
  private playing = false;
  private visible = false;
  private speed = 1;
  private stop?: () => void;

  constructor(movement: Movement) {
    this.cycleMs = totalSeconds(movement) * 1000;
    this.alternate = Boolean(movement.alternate);
    this.orbit.onChange = () => this.sync();
  }

  attach(figure: Figure): () => void {
    this.figures.add(figure);
    figure.follow(this.orbit);
    this.report(figure.render(this.progress, this.mirrored));
    this.sync();
    return () => {
      this.figures.delete(figure);
      this.sync();
    };
  }

  configure(next: { playing?: boolean; speed?: number; visible?: boolean }): void {
    this.playing = next.playing ?? this.playing;
    this.speed = next.speed ?? this.speed;
    this.visible = next.visible ?? this.visible;
    this.sync();
  }

  seek(progress: number): void {
    this.progress = progress;
    this.draw();
  }

  /** Call after starting a camera move on a figure, so it animates even when paused */
  wake(): void {
    this.sync();
  }

  dispose(): void {
    this.stop?.();
    this.stop = undefined;
    this.figures.clear();
  }

  private get needed(): boolean {
    if (!this.visible || this.figures.size === 0) return false;
    return this.playing || this.orbit.active || [...this.figures].some((figure) => figure.moving);
  }

  private sync(): void {
    if (this.needed && !this.stop) this.stop = onTick(this.tick);
    if (!this.needed && this.stop) {
      this.stop();
      this.stop = undefined;
    }
  }

  private tick = (deltaMs: number): void => {
    if (this.playing) {
      const next = this.progress + (deltaMs * this.speed) / this.cycleMs;
      if (next >= 1 && this.alternate) this.mirrored = !this.mirrored;
      this.progress = next % 1;
    }
    this.orbit.step(deltaMs);
    this.draw();
    this.sync();
  };

  private draw(): void {
    let frame: Frame | undefined;
    for (const figure of this.figures) frame = figure.render(this.progress, this.mirrored);
    if (frame) this.report(frame);
  }

  private report(frame: Frame): void {
    this.onFrame?.(frame, this.progress);
  }
}
