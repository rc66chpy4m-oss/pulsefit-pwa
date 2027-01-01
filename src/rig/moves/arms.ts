import type { Movement, Pose } from '../types';

/* Curl: everything above and below the elbows stays still. */
const ARMS_DOWN: Pose = {
  pelvis: [-0.5, 90.8, 0],
  lean: 1,
  arms: { swing: 1, spread: 8, bend: 14 },
  legs: { at: [0, 7, 10] },
};

const ARMS_CURLED: Pose = {
  ...ARMS_DOWN,
  arms: { swing: 9, spread: 7, bend: 138 },
};

export const dumbbellCurl: Movement = {
  id: 'db_bicep_curl',
  start: ARMS_DOWN,
  phases: [
    { label: 'Bras tendus', cue: 'Épaules fixes', kind: 'hold', seconds: 0.8 },
    { label: 'Flexion', cue: 'Expire · monte', kind: 'lift', seconds: 2, to: ARMS_CURLED },
    { label: 'Contraction', cue: 'Pause 1s', kind: 'hold', seconds: 1 },
    { label: 'Descente 3s', cue: 'Inspire · freine', kind: 'lower', seconds: 3 },
  ],
  gear: [{ kind: 'dumbbells', hold: 'across' }],
  primary: ['biceps'],
  secondary: ['forearms'],
  angle: 'elbow',
  trace: 'gripR',
  thirdView: 'quarter',
  load: 'gripR',
  fault: {
    view: 'side',
    joint: 'pelvis',
    good: 'Zéro élan du bas du dos.',
    bad: 'Balancer les hanches.',
    apply: (pose, effort) => ({
      ...pose,
      pelvis: [pose.pelvis[0] + 9 * effort, pose.pelvis[1] - 0.8 * effort, 0],
      lean: pose.lean - 19 * effort,
      curve: -14 * effort,
      arms: 'swing' in pose.arms ? { ...pose.arms, swing: pose.arms.swing + 34 * effort } : pose.arms,
    }),
  },
};
