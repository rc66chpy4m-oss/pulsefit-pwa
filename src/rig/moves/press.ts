import type { Movement, Pose } from '../types';

/* Push-up: toes and palms never move, the body pivots around the toes as one straight line. */
const PALMS = { at: [38, 3.5, 30], pole: [-0.5, -0.8, 0.8], flat: true } as const;
const TOES = { at: [-78, 17, 6] } as const;

const PUSHUP_TOP: Pose = {
  pelvis: [2.1, 41.8, 0],
  pivot: TOES.at,
  lean: 72.8,
  neck: 2,
  arms: PALMS,
  legs: TOES,
  foot: -78,
};

const PUSHUP_BOTTOM: Pose = {
  ...PUSHUP_TOP,
  pelvis: [5.8, 19.3, 0],
  lean: 88.4,
  neck: -3,
};

export const standardPushup: Movement = {
  id: 'standard_pushup',
  start: PUSHUP_TOP,
  phases: [
    { label: 'Départ', cue: 'Gainage prêt', kind: 'hold', seconds: 0.8 },
    { label: 'Descente', cue: 'Inspire', kind: 'lower', seconds: 3, to: PUSHUP_BOTTOM },
    { label: 'Point bas', cue: 'Pause contrôlée', kind: 'hold', seconds: 1 },
    { label: 'Remontée', cue: 'Expire', kind: 'lift', seconds: 1 },
  ],
  primary: ['chest', 'triceps'],
  secondary: ['shoulders', 'core'],
  angle: 'elbow',
  align: ['ankleR', 'hipR', 'shoulderR'],
  thirdView: 'top',
  load: 'shoulderR',
  fault: {
    view: 'third',
    joint: 'elbowR',
    good: 'Mains largeur d’épaules, coudes formant une flèche à 45°.',
    bad: 'Coudes en T à 90° qui surchargent les épaules.',
    apply: (pose) => ({ ...pose, arms: { at: [52, 3.5, 38], pole: [-0.35, 0.1, 1], flat: true } }),
  },
};
