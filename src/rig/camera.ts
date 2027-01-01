import type { V3 } from './types';
import { RAD, mix, mix3, sub } from './vec';

export interface Camera {
  /** 0 = profile, 90 = facing the person */
  yaw: number;
  /** 0 = eye level, 90 = from above */
  pitch: number;
  /** World point at the center of the stage */
  center: V3;
  zoom: number;
}

export interface Projected {
  x: number;
  y: number;
  /** Larger = closer to the viewer */
  depth: number;
  /** Size factor at this depth */
  scale: number;
}

export interface Lens {
  project: (point: V3) => Projected;
  /** Unit vector from the scene to the viewer */
  toViewer: V3;
  zoom: number;
}

/** Long lens: a hint of perspective without distorting joint angles */
const DISTANCE = 900;

export function createLens(camera: Camera, width: number, height: number): Lens {
  const cy = Math.cos(camera.yaw * RAD);
  const sy = Math.sin(camera.yaw * RAD);
  const cp = Math.cos(camera.pitch * RAD);
  const sp = Math.sin(camera.pitch * RAD);
  const { center, zoom } = camera;
  return {
    zoom,
    toViewer: [sy * cp, sp, cy * cp],
    project: (point) => {
      const [x, y, z] = sub(point, center);
      const across = x * cy - z * sy;
      const ahead = x * sy + z * cy;
      const depth = ahead * cp + y * sp;
      const scale = (zoom * DISTANCE) / (DISTANCE - depth);
      return {
        x: width / 2 + across * scale,
        y: height / 2 - (y * cp - ahead * sp) * scale,
        depth,
        scale,
      };
    },
  };
}

export const mixCamera = (a: Camera, b: Camera, t: number): Camera => ({
  yaw: mix(a.yaw, b.yaw, t),
  pitch: mix(a.pitch, b.pitch, t),
  center: mix3(a.center, b.center, t),
  zoom: mix(a.zoom, b.zoom, t),
});

/**
 * Centers and scales the whole movement, so nothing leaves the stage at any point of the rep.
 * What is close to the camera looks bigger, so the first guess is corrected with the real projection.
 */
export function fitCamera(
  view: { yaw: number; pitch: number },
  points: V3[],
  width: number,
  height: number,
  margin: { top: number; side: number; bottom: number }
): Camera {
  const cy = Math.cos(view.yaw * RAD);
  const sy = Math.sin(view.yaw * RAD);
  const cp = Math.cos(view.pitch * RAD);
  const sp = Math.sin(view.pitch * RAD);
  let [midX, midY, zoom] = [0, 0, 1];
  // Screen right and screen up, expressed in world space
  const camera = (): Camera => ({
    ...view,
    zoom,
    center: [midX * cy + midY * sp * sy, -midY * cp, -midX * sy + midY * sp * cy],
  });

  for (let pass = 0; pass < 4; pass++) {
    const lens = createLens(camera(), 0, 0);
    let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const point of points) {
      const p = lens.project(point);
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const factor = Math.min(
      (width - margin.side * 2) / Math.max(1, maxX - minX),
      (height - margin.top - margin.bottom) / Math.max(1, maxY - minY),
      1.55 / zoom
    );
    midX += (minX + maxX) / 2 / zoom;
    midY += (minY + maxY) / 2 / zoom;
    zoom *= factor;
    // The free area, not the full stage, is centered
    if (pass === 3) midY -= (margin.top - margin.bottom) / 2 / zoom;
  }
  return camera();
}
