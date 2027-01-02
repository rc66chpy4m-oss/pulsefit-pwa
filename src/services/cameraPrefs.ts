import type { Facing } from './poseEngine';

/** Camera settings of this device. Kept out of AppData: backups and the Drive file keep the same shape. */
export interface CameraPrefs {
  facing: Facing;
  /** null = mirrored with the front camera only, like the Camera app */
  mirror: boolean | null;
  voice: boolean;
  autoValidate: boolean;
  /** Occasional help when the camera sees badly. Strict is the rule, also for those who used to choose "Souple". */
  tolerant: boolean;
}

const KEY = 'pulsefit_camera_v1';
const DEFAULTS: CameraPrefs = { facing: 'user', mirror: null, voice: true, autoValidate: true, tolerant: false };

export function loadCameraPrefs(): CameraPrefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function saveCameraPrefs(prefs: CameraPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private mode: kept until the camera closes
  }
}
