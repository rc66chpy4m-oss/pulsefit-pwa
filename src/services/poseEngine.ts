import type { PoseLandmarker } from '@mediapipe/tasks-vision';
// Our own copies, served with the app: no request to another server, and it works offline
import wasmBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import wasmLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import modelUrl from '../assets/pose_landmarker_lite.task?url';
import { PoseFrame } from '../engine/poseCoach';

/**
 * MediaPipe Pose Landmarker, running on the phone. Pictures are read from the camera, turned into 33
 * points and forgotten: nothing is stored, nothing is sent.
 */
export interface PoseDetector {
  /** null when nobody is visible */
  detect: (video: HTMLVideoElement, now: number) => PoseFrame | null;
}

export class PoseUnavailableError extends Error {}

/** Kept between two sets, released after a few minutes: the model takes about 100 MB of memory */
const RELEASE_AFTER_MS = 4 * 60_000;
/** Under 5 pictures per second a rep can be missed */
const SLOW_MS = 200;
let loading: Promise<PoseLandmarker> | null = null;
let delegate: 'GPU' | 'CPU' = 'GPU';
let releaseTimer: number | undefined;
/** The detector only accepts increasing times, even after the camera was closed and reopened */
let lastTime = 0;

async function create(): Promise<PoseLandmarker> {
  const [{ PoseLandmarker: Landmarker }, model] = await Promise.all([
    import('@mediapipe/tasks-vision'),
    fetch(modelUrl).then(async (response) => {
      if (!response.ok) throw new PoseUnavailableError(`model ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    }),
  ]);
  const files = { wasmLoaderPath: wasmLoaderUrl, wasmBinaryPath: wasmBinaryUrl };
  const build = () =>
    Landmarker.createFromOptions(files, {
      // The buffer is consumed by the first attempt
      baseOptions: { modelAssetBuffer: model.slice(), delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      // Bodies lying down get low scores. Wrong guesses are harmless: a start position is required next.
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.4,
      minTrackingConfidence: 0.4,
    });
  try {
    return await build();
  } catch (error) {
    if (delegate === 'CPU') throw error;
    delegate = 'CPU';
    return build();
  }
}

function load(): Promise<PoseLandmarker> {
  window.clearTimeout(releaseTimer);
  loading ??= create().catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** Loads the detector, or reuses the one of the previous set */
export async function openPoseDetector(): Promise<PoseDetector> {
  let landmarker = await load();
  let replacing = false;
  let slow = 0;
  let failure: unknown = null;

  const useProcessor = () => {
    delegate = 'CPU';
    replacing = true;
    loading = null;
    const old = landmarker;
    void load()
      .then((next) => {
        landmarker = next;
        replacing = false;
        old.close();
      })
      .catch((error) => {
        failure = error ?? new PoseUnavailableError('processor');
      });
  };

  return {
    detect: (video, now) => {
      if (failure) throw failure;
      if (replacing) return null;
      lastTime = Math.max(lastTime + 1, now);
      try {
        const before = performance.now();
        const { landmarks, worldLandmarks } = landmarker.detectForVideo(video, lastTime);
        // The very first pictures prepare the graphics chip and are always slow
        slow = performance.now() - before > SLOW_MS ? slow + 1 : 0;
        if (slow >= 4 && delegate === 'GPU') useProcessor();
        if (!landmarks[0] || !worldLandmarks[0]) return null;
        return { image: landmarks[0], world: worldLandmarks[0], aspect: video.videoWidth / video.videoHeight };
      } catch (error) {
        if (delegate === 'CPU') throw error;
        // The graphics chip gave up in the middle of a set: go on with the processor
        useProcessor();
        return null;
      }
    },
  };
}

/** Call when the camera closes */
export function releasePoseDetector(): void {
  window.clearTimeout(releaseTimer);
  releaseTimer = window.setTimeout(() => {
    const current = loading;
    loading = null;
    void current?.then((landmarker) => landmarker.close()).catch(() => undefined);
  }, RELEASE_AFTER_MS);
}

/* ---------- Camera ---------- */

export type Facing = 'user' | 'environment';

export async function openCamera(facing: Facing): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('no camera', 'NotSupportedError');
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
  });
}

export const closeCamera = (stream: MediaStream | null): void => stream?.getTracks().forEach((track) => track.stop());

export function cameraErrorText(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Accès à la caméra refusé. Autorise-la dans Réglages iOS → PulseFit (ou Safari) → Caméra, puis réessaie.';
  }
  if (name === 'NotFoundError' || name === 'NotSupportedError' || name === 'OverconstrainedError') return 'Aucune caméra disponible sur cet appareil.';
  if (name === 'NotReadableError' || name === 'AbortError') return 'La caméra est déjà utilisée par une autre app. Ferme-la, puis réessaie.';
  return navigator.onLine
    ? 'Le coach caméra n’a pas pu démarrer sur cet appareil.'
    : 'Le coach caméra doit être chargé une première fois avec une connexion internet.';
}
