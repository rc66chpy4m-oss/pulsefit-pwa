import type { ExerciseCoachingGuide } from '../types';

type Step = readonly [title: string, action: string, posture: string];
type Mistake = readonly [mistake: string, why: string, correction: string];

interface Draft {
  /**
   * down = on descend d'abord, up = on monte ou on tire d'abord, static = position tenue,
   * ou quatre consignes de respiration écrites à la main.
   */
  rhythm: 'down' | 'up' | 'static' | readonly [string, string, string, string];
  /** Durées des phases 2 à 4, en secondes */
  tempo?: readonly [number, number, number];
  tempoNote?: string;
  setup: readonly string[];
  steps: readonly [Step, Step, Step, Step];
  feel: string;
  stop: string;
  rom: string;
  mistakes: readonly [Mistake, Mistake, Mistake];
  tip: string;
  joint: string;
}

function breathing({ rhythm, tempo }: Draft): readonly string[] {
  if (typeof rhythm !== 'string') return rhythm;
  if (rhythm === 'static') return ['Place les appuis', 'Inspire · gaine', 'Respire fluide', 'Expire lentement'];
  const [first, pause, last] = tempo ?? [2, 1, 2];
  return rhythm === 'down'
    ? ['Inspire · prêt', `Inspire ${first}s`, `Pause ${pause}s`, 'Expire fort']
    : ['Inspire · prêt', 'Expire · effort', `Pause ${pause}s`, `Inspire ${last}s`];
}

function tempoText({ rhythm, tempo, tempoNote }: Draft): string {
  if (tempoNote) return tempoNote;
  if (!tempo) return 'Tiens la position en respirant calmement : la qualité passe avant la durée.';
  const [first, pause, last] = tempo;
  return rhythm === 'down'
    ? `${first} s pour descendre, ${pause} s d’arrêt sans rebond, ${last} s pour remonter.`
    : `${first} s d’effort, ${pause} s de contraction, ${last} s pour revenir en freinant.`;
}

export function guide(draft: Draft): ExerciseCoachingGuide {
  const breaths = breathing(draft);
  return {
    setupChecklist: [...draft.setup],
    detailedSteps: draft.steps.map(([title, action, postureCue], i) => ({ title, action, breath: breaths[i], postureCue })),
    feelTarget: draft.feel,
    avoidFeeling: draft.stop,
    tempoCode: draft.tempo ? `${draft.tempo.join('-')}-0` : 'Statique',
    tempoExplained: tempoText(draft),
    romCue: draft.rom,
    detailedMistakes: draft.mistakes.map(([mistake, why, correction]) => ({ mistake, why, correction })),
    coachTip: draft.tip,
    jointTip: draft.joint,
  };
}
