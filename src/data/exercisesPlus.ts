import type { EquipmentItem, ExerciseCategory, ExerciseDefinition, JointZone, SpaceAvailable } from '../types';

interface Extra {
  /** Trois durées écrites ainsi pilotent aussi l'animation : « 3s descente – 1s pause – 1s montée » */
  tempo?: string;
  timed?: boolean;
  /** Saut ou impact : retiré en mode silencieux */
  loud?: boolean;
  space?: SpaceAvailable;
  avoid?: JointZone[];
  easier?: string;
  harder?: string;
  gentle?: string;
}

const DOWN = '3s descente – 1s pause – 1s montée';

function exercise(
  id: string,
  name: string,
  category: ExerciseCategory,
  primaryMuscles: string[],
  secondaryMuscles: string[],
  difficulty: 1 | 2 | 3 | 4 | 5,
  gear: EquipmentItem[],
  extra: Extra = {}
): ExerciseDefinition {
  return {
    id,
    name,
    category,
    primaryMuscles,
    secondaryMuscles,
    difficulty,
    silent: !extra.loud,
    equipmentRequired: gear.length > 0 ? gear : ['bodyweight'],
    minSpace: extra.space ?? 'small_room',
    avoidIfJoints: extra.avoid ?? [],
    isTimed: extra.timed ?? false,
    tempo: extra.tempo ?? (extra.timed ? 'Maintien statique' : DOWN),
    easierId: extra.easier,
    harderId: extra.harder,
    jointFriendlyId: extra.gentle,
  };
}

/**
 * Exercices ajoutés en 2027. Ils complètent la bibliothèque et l'éditeur ; le générateur de
 * programmes continue d'utiliser uniquement les 100 exercices d'origine.
 */
export const MORE_EXERCISES: ExerciseDefinition[] = [
  // --- Pectoraux & triceps, sans matériel (5) ---
  exercise('wide_pushup', 'Pompes prise large', 'push', ['Pectoraux'], ['Épaules avant', 'Triceps'], 3, [], {
    avoid: ['shoulders'], easier: 'knee_pushup', harder: 'archer_pushup', gentle: 'incline_pushup',
  }),
  exercise('spiderman_pushup', 'Pompes Spiderman', 'push', ['Pectoraux', 'Obliques'], ['Triceps', 'Hanches'], 4, [], {
    avoid: ['wrists'], easier: 'standard_pushup', harder: 'archer_pushup', gentle: 'knuckle_pushup',
  }),
  exercise('floor_tricep_extension', 'Extensions triceps au sol', 'push', ['Triceps'], ['Gainage', 'Épaules'], 4, [], {
    avoid: ['elbows', 'wrists'], easier: 'diamond_pushup', harder: 'pseudo_planche_pushup', gentle: 'incline_pushup',
  }),
  exercise('clap_pushup', 'Pompes claquées (explosives)', 'push', ['Pectoraux', 'Triceps'], ['Épaules'], 5, [], {
    tempo: 'Descente contrôlée – poussée explosive', loud: true, avoid: ['wrists', 'elbows', 'shoulders'],
    easier: 'standard_pushup', gentle: 'incline_pushup',
  }),
  exercise('hindu_pushup', 'Pompes hindoues', 'push', ['Épaules', 'Pectoraux'], ['Triceps', 'Haut du dos'], 3, [], {
    tempo: 'Mouvement continu et fluide', space: 'living_room', avoid: ['lower_back', 'wrists'],
    easier: 'knee_pushup', harder: 'pike_pushup', gentle: 'incline_pushup',
  }),
  // --- Pectoraux & triceps, avec matériel (10) ---
  exercise('db_fly', 'Écartés couchés haltères', 'push', ['Pectoraux'], ['Épaules avant'], 2, ['dumbbells', 'bench'], {
    avoid: ['shoulders'], easier: 'db_floor_press', harder: 'db_incline_fly', gentle: 'db_bench_press',
  }),
  exercise('db_incline_fly', 'Écartés inclinés haltères', 'push', ['Haut des pectoraux'], ['Épaules avant'], 3, ['dumbbells', 'bench'], {
    avoid: ['shoulders'], easier: 'db_fly', gentle: 'db_incline_press',
  }),
  exercise('db_pullover', 'Pull-over haltère', 'push', ['Pectoraux', 'Grand dorsal'], ['Triceps'], 3, ['dumbbells', 'bench'], {
    avoid: ['shoulders'], easier: 'db_fly', gentle: 'db_floor_press',
  }),
  exercise('db_tricep_kickback', 'Kickback triceps haltères', 'push', ['Triceps'], ['Épaules arrière', 'Lombaires'], 2, ['dumbbells'], {
    tempo: '1s extension – 1s contraction – 2s retour', avoid: ['lower_back'], easier: 'band_tricep_pushdown', harder: 'db_overhead_tricep',
  }),
  exercise('bb_close_grip_bench', 'Développé couché prise serrée', 'push', ['Triceps', 'Pectoraux'], ['Épaules avant'], 3, ['barbell', 'bench'], {
    avoid: ['wrists', 'elbows'], easier: 'db_floor_press', harder: 'bb_bench_press', gentle: 'db_bench_press',
  }),
  exercise('bb_incline_bench', 'Développé incliné barre', 'push', ['Haut des pectoraux', 'Triceps'], ['Épaules avant'], 4, ['barbell', 'bench'], {
    avoid: ['shoulders'], easier: 'db_incline_press', gentle: 'db_incline_press',
  }),
  exercise('band_chest_press', 'Développé debout élastique', 'push', ['Pectoraux', 'Triceps'], ['Épaules avant', 'Gainage'], 1, ['bands'], {
    tempo: '2s poussée – 1s contraction – 2s retour', harder: 'band_pushup',
  }),
  exercise('cable_fly', 'Écartés à la poulie vis-à-vis', 'push', ['Pectoraux'], ['Épaules avant'], 2, ['gym_machines'], {
    tempo: '2s fermeture – 1s contraction – 3s ouverture', easier: 'machine_chest_press', harder: 'db_fly',
  }),
  exercise('cable_tricep_pushdown', 'Extensions triceps à la corde', 'push', ['Triceps'], ['Avant-bras'], 1, ['gym_machines'], {
    tempo: '1s extension – 1s contraction – 2s retour', harder: 'db_overhead_tricep', gentle: 'band_tricep_pushdown',
  }),
  exercise('machine_chest_press', 'Développé assis à la machine', 'push', ['Pectoraux', 'Triceps'], ['Épaules avant'], 1, ['gym_machines'], {
    tempo: '2s poussée – 1s contraction – 3s retour', harder: 'db_bench_press',
  }),
];
