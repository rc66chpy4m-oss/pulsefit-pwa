import type { Movement, Pose } from '../types';

/* Pull-up: hands stay locked on the bar. The body travels up and slightly back so the face clears it. */
const BAR = [0, 205] as const;
const GRIP_WIDTH = 27;

const HANG: Pose = {
  pelvis: [-3, 100.2, 0],
  lean: 0,
  neck: -4,
  arms: { at: [BAR[0], BAR[1], GRIP_WIDTH], pole: [0.2, -1, 0.6] },
  legs: { swing: 5, bend: 9, spread: 1 },
  foot: 38,
};

const CHIN_OVER_BAR: Pose = {
  ...HANG,
  pelvis: [-4.6, 152.4, 0],
  lean: -13,
  curve: -10,
  neck: -2,
  shrug: -1.5,
  arms: { at: [BAR[0], BAR[1], GRIP_WIDTH], pole: [0.35, -1, 0.5] },
  legs: { swing: 9, bend: 14, spread: 1 },
};

export const pronatedPullup: Movement = {
  id: 'pullup_pronated',
  start: HANG,
  phases: [
    { label: 'Suspension', cue: 'Omoplates basses', kind: 'hold', seconds: 0.8 },
    { label: 'Tirage', cue: 'Expire · tire fort', kind: 'lift', seconds: 1, to: CHIN_OVER_BAR },
    { label: 'Menton haut', cue: 'Menton au-dessus', kind: 'hold', seconds: 1 },
    { label: 'Descente 3s', cue: 'Inspire · contrôle', kind: 'lower', seconds: 3 },
  ],
  gear: [{ kind: 'pullup-bar', at: BAR, halfWidth: 46 }],
  primary: ['lats', 'biceps', 'upper_back'],
  secondary: ['core', 'forearms'],
  angle: 'elbow',
  trace: 'neck',
  fromBehind: true,
  thirdView: 'quarter',
  load: 'shoulderR',
  fault: {
    view: 'side',
    joint: 'kneeR',
    good: 'Mains un peu plus larges que les épaules, coudes tirés vers les poches.',
    bad: 'Balancer les jambes ou s’arrêter à demi-extension en bas.',
    apply: (pose) => ({
      ...pose,
      pelvis: [pose.pelvis[0] + 9, pose.pelvis[1] + 5, 0],
      lean: pose.lean - 13,
      legs: { swing: 62, bend: 70, spread: 1 },
    }),
  },
};
