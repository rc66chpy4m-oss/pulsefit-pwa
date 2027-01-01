import { useEffect } from 'react';
import type { RefObject } from 'react';
import { prefersReducedMotion } from '../lib/motion';
import type { Figure } from './figure';
import type { Orbit } from './orbit';

/** Half a turn for one swipe across the stage */
const DEGREES_PER_WIDTH = 180;
const TAP_MS = 300;
const KEY_STEP = 15;

interface Point {
  x: number;
  y: number;
}

/**
 * Drag to orbit, pinch or wheel to zoom, two fingers to move, double tap to reset, arrow keys.
 *
 * On a touch screen the pad has `touch-action: pan-y`: a vertical swipe stays a page scroll. A drag
 * that starts sideways belongs to the camera until the finger lifts, in every direction.
 */
export function useOrbitGestures(
  padRef: RefObject<HTMLElement>,
  figureRef: RefObject<Figure>,
  orbit: Orbit,
  enabled: boolean
): void {
  useEffect(() => {
    const pad = padRef.current;
    if (!enabled || !pad) return;

    const pointers = new Map<number, Point>();
    /** The camera owns the gesture; null = not decided yet, false = left to the page */
    let owned: boolean | null = null;
    let start = { x: 0, y: 0, time: 0 };
    let speed = { yaw: 0, pitch: 0, time: 0 };
    let lastTap = { x: 0, y: 0, time: -Infinity };

    const middle = (): Point & { spread: number } => {
      const [a, b] = [...pointers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    const reset = () => orbit.reset(!prefersReducedMotion());

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (pointers.size >= 2) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      pad.setPointerCapture(event.pointerId);
      orbit.hold();
      speed = { yaw: 0, pitch: 0, time: event.timeStamp };
      if (pointers.size === 1) {
        owned = null;
        start = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      } else {
        owned = true;
      }
    };

    const onMove = (event: PointerEvent) => {
      const point = pointers.get(event.pointerId);
      const figure = figureRef.current;
      if (!point || !figure) return;
      const next = { x: event.clientX, y: event.clientY };

      if (owned === null) {
        const across = Math.abs(next.x - start.x);
        const along = Math.abs(next.y - start.y);
        const touch = event.pointerType === 'touch';
        if (Math.max(across, along) < (touch ? 7 : 3)) return;
        owned = !touch || across >= along;
        pointers.set(event.pointerId, next);
        pad.dataset.dragging = String(owned);
        return;
      }
      if (!owned) return;

      const box = pad.getBoundingClientRect();
      if (pointers.size === 1) {
        const turn = DEGREES_PER_WIDTH / box.width;
        const yaw = -(next.x - point.x) * turn;
        const pitch = (next.y - point.y) * turn;
        const ms = Math.max(1, event.timeStamp - speed.time);
        speed = { yaw: speed.yaw * 0.6 + (yaw / ms) * 0.4, pitch: speed.pitch * 0.6 + (pitch / ms) * 0.4, time: event.timeStamp };
        pointers.set(event.pointerId, next);
        orbit.turn(yaw, pitch);
        return;
      }
      const before = middle();
      pointers.set(event.pointerId, next);
      const after = middle();
      const unit = figure.width / box.width;
      figure.pan((after.x - before.x) * unit, (after.y - before.y) * unit);
      figure.zoomAt(after.spread / before.spread, (after.x - box.left) * unit, (after.y - box.top) * unit);
    };

    const onEnd = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return;
      if (pointers.size > 0) {
        speed = { yaw: 0, pitch: 0, time: event.timeStamp };
        return;
      }
      delete pad.dataset.dragging;
      if (event.type === 'pointercancel') return;
      if (owned) {
        // Only a finger still moving when it leaves gives momentum
        if (event.timeStamp - speed.time < 50 && Math.hypot(speed.yaw, speed.pitch) > 0.05 && !prefersReducedMotion()) {
          orbit.fling(speed.yaw, speed.pitch);
        }
      } else if (owned === null && event.timeStamp - start.time < TAP_MS) {
        const near = Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 30;
        const double = near && event.timeStamp - lastTap.time < TAP_MS + 50;
        lastTap = { x: event.clientX, y: event.clientY, time: double ? -Infinity : event.timeStamp };
        if (double && orbit.free) reset();
      }
    };

    const onWheel = (event: WheelEvent) => {
      const figure = figureRef.current;
      if (!figure) return;
      event.preventDefault();
      orbit.hold();
      const box = pad.getBoundingClientRect();
      const unit = figure.width / box.width;
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 24 : 1;
      // A trackpad pinch arrives as a wheel with ctrl and much smaller steps
      const amount = Math.max(-0.25, Math.min(0.25, -event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.0016)));
      figure.zoomAt(Math.exp(amount), (event.clientX - box.left) * unit, (event.clientY - box.top) * unit);
    };

    const onKey = (event: KeyboardEvent) => {
      const figure = figureRef.current;
      if (!figure || event.ctrlKey || event.metaKey || event.altKey) return;
      const keys: Record<string, () => void> = {
        ArrowLeft: () => orbit.turn(-KEY_STEP, 0),
        ArrowRight: () => orbit.turn(KEY_STEP, 0),
        ArrowUp: () => orbit.turn(0, KEY_STEP),
        ArrowDown: () => orbit.turn(0, -KEY_STEP),
        '+': () => figure.zoomAt(1.2),
        '=': () => figure.zoomAt(1.2),
        '-': () => figure.zoomAt(1 / 1.2),
        '0': reset,
      };
      const run = keys[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    };

    // iOS: once the camera owns the touch, the page must not start scrolling halfway
    const onTouchMove = (event: TouchEvent) => {
      if ((owned || event.touches.length > 1) && event.cancelable) event.preventDefault();
    };
    const block = (event: Event) => event.preventDefault();

    pad.addEventListener('pointerdown', onDown);
    pad.addEventListener('pointermove', onMove);
    pad.addEventListener('pointerup', onEnd);
    pad.addEventListener('pointercancel', onEnd);
    pad.addEventListener('wheel', onWheel, { passive: false });
    pad.addEventListener('keydown', onKey);
    pad.addEventListener('touchmove', onTouchMove, { passive: false });
    // Safari only: its own page zoom
    pad.addEventListener('gesturestart', block);
    return () => {
      pad.removeEventListener('pointerdown', onDown);
      pad.removeEventListener('pointermove', onMove);
      pad.removeEventListener('pointerup', onEnd);
      pad.removeEventListener('pointercancel', onEnd);
      pad.removeEventListener('wheel', onWheel);
      pad.removeEventListener('keydown', onKey);
      pad.removeEventListener('touchmove', onTouchMove);
      pad.removeEventListener('gesturestart', block);
    };
  }, [padRef, figureRef, orbit, enabled]);
}
