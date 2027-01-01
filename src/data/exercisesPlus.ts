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
const CURL = '2s montée – 1s contraction – 3s descente';
const PULL = '2s tirage – 1s contraction – 3s retour';
const RAISE = '2s montée – 1s pause – 3s descente';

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

  // --- Dos & biceps, sans matériel (4) ---
  exercise('superman_pulldown', 'Superman tirage', 'pull', ['Grand dorsal', 'Haut du dos'], ['Lombaires', 'Fessiers'], 2, [], {
    tempo: '2s tirage – 1s contraction – 2s retour', avoid: ['lower_back'], easier: 'superman_hold', harder: 'reverse_snow_angels', gentle: 'wall_angel',
  }),
  exercise('doorframe_row', 'Tirage au cadre de porte', 'pull', ['Grand dorsal', 'Haut du dos'], ['Biceps', 'Avant-bras'], 1, [], {
    tempo: PULL, harder: 'table_inverted_row', gentle: 'wyt_floor',
  }),
  exercise('prone_cobra', 'Cobra au sol (posture)', 'pull', ['Haut du dos', 'Lombaires'], ['Épaules arrière', 'Fessiers'], 1, [], {
    timed: true, easier: 'wall_angel', harder: 'superman_hold',
  }),
  exercise('reverse_plank', 'Planche inversée', 'pull', ['Épaules arrière', 'Fessiers'], ['Triceps', 'Ischio-jambiers', 'Lombaires'], 2, [], {
    timed: true, avoid: ['wrists', 'shoulders'], easier: 'glute_bridge', gentle: 'glute_bridge',
  }),
  // --- Dos & biceps, avec matériel (14) ---
  exercise('bb_bent_over_row', 'Rowing barre buste penché', 'pull', ['Grand dorsal', 'Haut du dos'], ['Biceps', 'Lombaires'], 4, ['barbell'], {
    tempo: PULL, space: 'living_room', avoid: ['lower_back'], easier: 'db_bent_over_row', gentle: 'db_chest_supported_row',
  }),
  exercise('db_chest_supported_row', 'Rowing haltères buste en appui', 'pull', ['Haut du dos', 'Grand dorsal'], ['Biceps', 'Épaules arrière'], 2, ['dumbbells', 'bench'], {
    tempo: PULL, easier: 'band_seated_row', harder: 'db_bent_over_row',
  }),
  exercise('kb_gorilla_row', 'Gorilla row kettlebells', 'pull', ['Grand dorsal', 'Haut du dos'], ['Biceps', 'Gainage'], 3, ['kettlebell'], {
    tempo: '1s tirage – 1s contraction – 2s retour', avoid: ['lower_back'], easier: 'db_one_arm_row', harder: 'bb_bent_over_row', gentle: 'band_seated_row',
  }),
  exercise('band_lat_pulldown', 'Tirage vertical élastique à genoux', 'pull', ['Grand dorsal'], ['Biceps', 'Haut du dos'], 1, ['bands'], {
    tempo: '2s tirage – 1s contraction – 2s retour', harder: 'band_assisted_pullup',
  }),
  exercise('band_straight_arm_pulldown', 'Pull-over debout élastique', 'pull', ['Grand dorsal'], ['Abdos', 'Triceps'], 2, ['bands'], {
    tempo: '2s tirage – 1s contraction – 2s retour', easier: 'band_lat_pulldown', harder: 'db_pullover',
  }),
  exercise('cable_lat_pulldown', 'Tirage vertical à la poulie', 'pull', ['Grand dorsal', 'Haut du dos'], ['Biceps'], 2, ['gym_machines'], {
    tempo: PULL, easier: 'band_lat_pulldown', harder: 'pullup_pronated',
  }),
  exercise('cable_seated_row', 'Tirage horizontal à la poulie', 'pull', ['Haut du dos', 'Grand dorsal'], ['Biceps', 'Lombaires'], 2, ['gym_machines'], {
    tempo: PULL, easier: 'band_seated_row', harder: 'db_bent_over_row',
  }),
  exercise('db_shrug', 'Shrugs haltères (trapèzes)', 'pull', ['Trapèzes'], ['Avant-bras'], 1, ['dumbbells'], {
    tempo: '1s montée – 2s contraction – 2s descente', harder: 'db_farmers_walk',
  }),
  exercise('bb_curl', 'Curl biceps barre', 'pull', ['Biceps'], ['Avant-bras'], 2, ['barbell'], {
    tempo: CURL, avoid: ['wrists', 'elbows'], easier: 'db_bicep_curl', gentle: 'db_hammer_curl',
  }),
  exercise('db_incline_curl', 'Curl incliné haltères', 'pull', ['Biceps'], ['Avant-bras'], 3, ['dumbbells', 'bench'], {
    tempo: CURL, avoid: ['shoulders'], easier: 'db_bicep_curl', gentle: 'db_hammer_curl',
  }),
  exercise('db_concentration_curl', 'Curl concentré haltère', 'pull', ['Biceps'], ['Avant-bras'], 2, ['dumbbells', 'bench'], {
    tempo: CURL, easier: 'db_bicep_curl', harder: 'db_incline_curl',
  }),
  exercise('band_curl', 'Curl biceps élastique', 'pull', ['Biceps'], ['Avant-bras'], 1, ['bands'], {
    tempo: '2s montée – 1s contraction – 2s retour', harder: 'db_bicep_curl',
  }),
  exercise('db_wrist_curl', 'Flexions des poignets haltères', 'pull', ['Avant-bras'], ['Poignets'], 1, ['dumbbells', 'bench'], {
    tempo: '1s montée – 1s contraction – 2s descente', avoid: ['wrists'], harder: 'db_reverse_curl',
  }),
  exercise('db_reverse_curl', 'Curl inversé haltères', 'pull', ['Avant-bras', 'Biceps'], ['Poignets'], 2, ['dumbbells'], {
    tempo: CURL, avoid: ['wrists'], easier: 'db_hammer_curl', gentle: 'db_hammer_curl',
  }),

  // --- Épaules, sans matériel (4) ---
  exercise('scapular_pushup', 'Pompes scapulaires', 'push', ['Épaules', 'Haut du dos'], ['Gainage'], 1, [], {
    tempo: '2s descente – 1s pause – 2s poussée', avoid: ['wrists'], easier: 'wall_angel', harder: 'standard_pushup', gentle: 'wall_angel',
  }),
  exercise('wall_handstand_hold', 'Équilibre contre le mur', 'push', ['Épaules', 'Triceps'], ['Gainage', 'Haut du dos'], 4, [], {
    timed: true, space: 'living_room', avoid: ['wrists', 'shoulders'], easier: 'pike_pushup', harder: 'handstand_pushup_wall', gentle: 'forearm_plank',
  }),
  exercise('wall_walk', 'Marche au mur (wall walk)', 'push', ['Épaules', 'Abdos'], ['Triceps', 'Haut du dos'], 4, [], {
    tempo: 'Montée et descente pas à pas', space: 'living_room', avoid: ['wrists', 'shoulders'], easier: 'pike_pushup', harder: 'wall_handstand_hold', gentle: 'forearm_plank',
  }),
  exercise('handstand_pushup_wall', 'Pompes en équilibre contre le mur', 'push', ['Épaules', 'Triceps'], ['Haut du dos', 'Gainage'], 5, [], {
    space: 'living_room', avoid: ['wrists', 'shoulders', 'elbows'], easier: 'pike_pushup', gentle: 'incline_pushup',
  }),
  // --- Épaules, avec matériel (7) ---
  exercise('db_arnold_press', 'Développé Arnold haltères', 'push', ['Épaules'], ['Triceps', 'Gainage'], 3, ['dumbbells'], {
    tempo: '2s montée – 1s haut – 3s descente', avoid: ['shoulders'], easier: 'db_lateral_raise', harder: 'bb_overhead_press', gentle: 'db_overhead_press',
  }),
  exercise('db_front_raise', 'Élévations frontales haltères', 'push', ['Épaules avant'], ['Gainage'], 2, ['dumbbells'], {
    tempo: RAISE, easier: 'band_lateral_raise', harder: 'db_overhead_press',
  }),
  exercise('db_reverse_fly', 'Oiseau haltères (arrière d’épaule)', 'pull', ['Épaules arrière', 'Haut du dos'], ['Lombaires'], 2, ['dumbbells'], {
    tempo: RAISE, avoid: ['lower_back'], easier: 'band_pull_apart', harder: 'db_bent_over_row', gentle: 'band_face_pull',
  }),
  exercise('bb_overhead_press', 'Développé militaire barre', 'push', ['Épaules', 'Triceps'], ['Gainage', 'Haut du dos'], 4, ['barbell'], {
    tempo: '2s montée – 1s haut – 3s descente', avoid: ['shoulders', 'lower_back'], easier: 'db_overhead_press', gentle: 'db_lateral_raise',
  }),
  exercise('band_lateral_raise', 'Élévations latérales élastique', 'push', ['Épaules'], ['Haut du dos'], 1, ['bands'], {
    tempo: '2s montée – 1s pause – 2s descente', harder: 'db_lateral_raise',
  }),
  exercise('band_external_rotation', 'Rotation externe élastique', 'push', ['Coiffe des rotateurs'], ['Épaules arrière'], 1, ['bands'], {
    tempo: '2s ouverture – 1s pause – 2s retour', harder: 'band_face_pull',
  }),
  exercise('kb_halo', 'Halo kettlebell', 'push', ['Épaules'], ['Gainage', 'Haut du dos'], 2, ['kettlebell'], {
    tempo: 'Cercle lent et contrôlé', avoid: ['shoulders'], easier: 'band_external_rotation', harder: 'kb_clean_press',
  }),

  // --- Abdos & gainage, sans matériel (8) ---
  exercise('bicycle_crunch', 'Crunch vélo', 'core', ['Obliques', 'Abdos'], ['Hanches'], 2, [], {
    tempo: '1s à droite – 1s à gauche', easier: 'dead_bug', harder: 'v_up', gentle: 'dead_bug',
  }),
  exercise('reverse_crunch', 'Crunch inversé', 'core', ['Abdos'], ['Hanches'], 2, [], {
    tempo: '2s enroulement – 1s pause – 3s retour', easier: 'dead_bug', harder: 'leg_raises', gentle: 'dead_bug',
  }),
  exercise('russian_twist', 'Russian twist', 'core', ['Obliques'], ['Abdos', 'Hanches'], 2, [], {
    tempo: '1s par rotation', avoid: ['lower_back'], easier: 'bicycle_crunch', harder: 'v_up', gentle: 'side_plank',
  }),
  exercise('v_up', 'V-Ups', 'core', ['Abdos', 'Hanches'], ['Quadriceps'], 4, [], {
    tempo: '1s montée – 1s pause – 2s descente', avoid: ['lower_back'], easier: 'reverse_crunch', gentle: 'hollow_body_hold',
  }),
  exercise('plank_shoulder_tap', 'Planche avec touches d’épaule', 'core', ['Gainage', 'Épaules'], ['Obliques', 'Triceps'], 2, [], {
    tempo: '1s touche – 1s contrôle – 1s retour', avoid: ['wrists'], easier: 'forearm_plank', harder: 'archer_pushup', gentle: 'bird_dog',
  }),
  exercise('bear_plank', 'Planche de l’ours', 'core', ['Gainage', 'Quadriceps'], ['Épaules'], 2, [], {
    timed: true, avoid: ['wrists'], easier: 'bird_dog', harder: 'slow_mountain_climber', gentle: 'bird_dog',
  }),
  exercise('one_leg_l_sit', 'L-Sit une jambe', 'core', ['Abdos', 'Hanches'], ['Triceps', 'Quadriceps'], 5, [], {
    timed: true, avoid: ['wrists'], easier: 'tucked_l_sit', harder: 'parallel_bar_lsit', gentle: 'hollow_body_hold',
  }),
  exercise('flutter_kicks', 'Battements de jambes', 'core', ['Abdos', 'Hanches'], ['Quadriceps'], 2, [], {
    timed: true, avoid: ['lower_back'], easier: 'dead_bug', harder: 'hollow_body_hold', gentle: 'dead_bug',
  }),
  // --- Abdos & gainage, avec matériel (4) ---
  exercise('kb_suitcase_carry', 'Marche valise kettlebell', 'core', ['Obliques', 'Avant-bras'], ['Gainage', 'Fessiers'], 2, ['kettlebell'], {
    timed: true, tempo: 'Marche lente et droite', space: 'living_room', easier: 'side_plank', harder: 'db_farmers_walk',
  }),
  exercise('band_woodchop', 'Bûcheron élastique', 'core', ['Obliques'], ['Abdos', 'Épaules'], 2, ['bands'], {
    tempo: '1s tirage – 1s contraction – 2s retour', easier: 'band_pallof_press', harder: 'russian_twist', gentle: 'band_pallof_press',
  }),
  exercise('toes_to_bar', 'Pieds à la barre', 'core', ['Abdos', 'Hanches'], ['Avant-bras', 'Grand dorsal'], 5, ['pullup_bar'], {
    tempo: '2s montée – 1s pause – 3s descente', avoid: ['shoulders'], easier: 'hanging_leg_raise', gentle: 'hanging_knee_raise',
  }),
  exercise('cable_crunch', 'Crunch à la poulie', 'core', ['Abdos'], ['Obliques'], 2, ['gym_machines'], {
    tempo: '2s enroulement – 1s contraction – 3s retour', easier: 'reverse_crunch', harder: 'hanging_knee_raise',
  }),

  // --- Jambes & fessiers, sans matériel (12) ---
  exercise('sumo_squat', 'Squat sumo', 'legs', ['Adducteurs', 'Fessiers'], ['Quadriceps'], 1, [], {
    easier: 'glute_bridge', harder: 'cossack_squat', gentle: 'glute_bridge',
  }),
  exercise('split_squat', 'Fentes statiques (split squat)', 'legs', ['Quadriceps', 'Fessiers'], ['Ischio-jambiers', 'Gainage'], 2, [], {
    avoid: ['knees'], easier: 'bodyweight_squat', harder: 'bulgarian_split_squat', gentle: 'glute_bridge',
  }),
  exercise('lateral_lunge', 'Fentes latérales', 'legs', ['Fessiers', 'Adducteurs'], ['Quadriceps'], 2, [], {
    tempo: '2s descente – 1s pause – 1s montée', space: 'living_room', avoid: ['knees'], easier: 'sumo_squat', harder: 'cossack_squat', gentle: 'glute_bridge',
  }),
  exercise('cossack_squat', 'Squat cosaque', 'legs', ['Adducteurs', 'Quadriceps'], ['Fessiers', 'Hanches'], 4, [], {
    tempo: '3s descente – 1s pause – 2s montée', space: 'living_room', avoid: ['knees'], easier: 'lateral_lunge', harder: 'pistol_squat', gentle: 'sumo_squat',
  }),
  exercise('shrimp_squat', 'Shrimp squat', 'legs', ['Quadriceps', 'Fessiers'], ['Gainage'], 5, [], {
    tempo: '3s descente – 1s pause – 2s montée', avoid: ['knees'], easier: 'bulgarian_split_squat', gentle: 'single_leg_glute_bridge',
  }),
  exercise('pistol_squat', 'Pistol squat', 'legs', ['Quadriceps', 'Fessiers'], ['Gainage', 'Chevilles'], 5, [], {
    tempo: '3s descente – 1s pause – 2s montée', avoid: ['knees', 'ankles'], easier: 'assisted_pistol_squat', gentle: 'single_leg_glute_bridge',
  }),
  exercise('single_leg_deadlift', 'Soulevé de terre une jambe', 'legs', ['Ischio-jambiers', 'Fessiers'], ['Lombaires', 'Chevilles'], 3, [], {
    easier: 'glute_bridge', harder: 'db_rdl', gentle: 'single_leg_glute_bridge',
  }),
  exercise('hamstring_walkout', 'Pont marché (ischio-jambiers)', 'legs', ['Ischio-jambiers'], ['Fessiers', 'Gainage'], 3, [], {
    tempo: 'Petits pas contrôlés', easier: 'glute_bridge', harder: 'sliding_leg_curl', gentle: 'glute_bridge',
  }),
  exercise('single_leg_calf_raise', 'Mollets sur une jambe', 'legs', ['Mollets'], ['Chevilles'], 2, [], {
    tempo: '2s montée – 2s contraction – 3s descente', avoid: ['ankles'], easier: 'standing_calf_raise', harder: 'db_calf_raise', gentle: 'standing_calf_raise',
  }),
  exercise('donkey_kick', 'Donkey kicks', 'legs', ['Fessiers'], ['Gainage', 'Ischio-jambiers'], 1, [], {
    tempo: '1s montée – 2s contraction – 2s descente', avoid: ['wrists'], harder: 'single_leg_glute_bridge', gentle: 'glute_bridge',
  }),
  exercise('nordic_curl', 'Nordic curl', 'legs', ['Ischio-jambiers'], ['Fessiers', 'Gainage'], 5, [], {
    tempo: '4s descente – 1s pause – 2s remontée', avoid: ['knees'], easier: 'sliding_leg_curl', gentle: 'glute_bridge',
  }),
  exercise('sliding_leg_curl', 'Leg curl glissé (serviette)', 'legs', ['Ischio-jambiers', 'Fessiers'], ['Gainage'], 4, ['towel'], {
    tempo: '2s flexion – 1s pause – 3s extension', easier: 'hamstring_walkout', harder: 'nordic_curl', gentle: 'glute_bridge',
  }),
  // --- Jambes & fessiers, avec matériel (12) ---
  exercise('chair_step_up', 'Montées sur chaise', 'legs', ['Quadriceps', 'Fessiers'], ['Mollets', 'Gainage'], 2, ['chair'], {
    tempo: '1s montée – 1s pause – 3s descente', avoid: ['knees'], easier: 'split_squat', harder: 'bulgarian_split_squat', gentle: 'glute_bridge',
  }),
  exercise('bench_hip_thrust', 'Hip thrust sur banc', 'legs', ['Fessiers'], ['Ischio-jambiers', 'Quadriceps'], 2, ['bench'], {
    tempo: '2s montée – 1s contraction – 2s descente', easier: 'glute_bridge', harder: 'bb_hip_thrust', gentle: 'glute_bridge',
  }),
  exercise('bb_hip_thrust', 'Hip thrust barre', 'legs', ['Fessiers'], ['Ischio-jambiers', 'Quadriceps'], 3, ['barbell', 'bench'], {
    tempo: '2s montée – 1s contraction – 2s descente', easier: 'bench_hip_thrust', harder: 'bb_deadlift', gentle: 'bench_hip_thrust',
  }),
  exercise('bb_front_squat', 'Squat avant barre', 'legs', ['Quadriceps'], ['Fessiers', 'Haut du dos', 'Gainage'], 4, ['barbell'], {
    space: 'living_room', avoid: ['knees', 'wrists'], easier: 'db_goblet_squat', harder: 'bb_back_squat', gentle: 'bb_hip_thrust',
  }),
  exercise('bb_rdl', 'Soulevé de terre roumain barre', 'legs', ['Ischio-jambiers', 'Fessiers'], ['Lombaires', 'Avant-bras'], 3, ['barbell'], {
    tempo: '3s descente – 1s étirement – 1s montée', space: 'living_room', avoid: ['lower_back'], easier: 'db_rdl', harder: 'bb_deadlift', gentle: 'bb_hip_thrust',
  }),
  exercise('db_walking_lunge', 'Fentes marchées haltères', 'legs', ['Quadriceps', 'Fessiers'], ['Ischio-jambiers', 'Avant-bras'], 3, ['dumbbells'], {
    tempo: '2s descente – 1s pause – 1s montée', space: 'living_room', avoid: ['knees'], easier: 'forward_lunge', harder: 'db_bulgarian_squat', gentle: 'db_rdl',
  }),
  exercise('db_calf_raise', 'Mollets debout haltères', 'legs', ['Mollets'], ['Chevilles', 'Avant-bras'], 2, ['dumbbells'], {
    tempo: '2s montée – 2s contraction – 3s descente', easier: 'standing_calf_raise', gentle: 'standing_calf_raise',
  }),
  exercise('band_lateral_walk', 'Pas latéraux élastique', 'legs', ['Fessiers'], ['Quadriceps', 'Hanches'], 1, ['bands'], {
    tempo: 'Pas lents, tension constante', harder: 'lateral_lunge',
  }),
  exercise('band_glute_kickback', 'Kickback fessier élastique', 'legs', ['Fessiers'], ['Ischio-jambiers'], 1, ['bands', 'chair'], {
    tempo: '1s extension – 1s contraction – 2s retour', easier: 'donkey_kick', harder: 'bench_hip_thrust',
  }),
  exercise('machine_leg_press', 'Presse à cuisses', 'legs', ['Quadriceps', 'Fessiers'], ['Ischio-jambiers'], 2, ['gym_machines'], {
    easier: 'bodyweight_squat', harder: 'bb_back_squat', gentle: 'machine_leg_curl',
  }),
  exercise('machine_leg_curl', 'Leg curl allongé (machine)', 'legs', ['Ischio-jambiers'], ['Mollets'], 1, ['gym_machines'], {
    tempo: '2s flexion – 1s contraction – 3s retour', harder: 'sliding_leg_curl',
  }),
  exercise('machine_leg_extension', 'Leg extension (machine)', 'legs', ['Quadriceps'], [], 1, ['gym_machines'], {
    tempo: '2s extension – 1s contraction – 3s retour', avoid: ['knees'], harder: 'machine_leg_press', gentle: 'wall_sit',
  }),

  // --- Corps entier (9) ---
  exercise('burpee_jump', 'Burpee avec saut', 'core', ['Quadriceps', 'Abdos', 'Épaules'], ['Pectoraux', 'Cardio'], 4, [], {
    tempo: 'Rythme régulier et explosif', loud: true, space: 'living_room', avoid: ['knees', 'wrists', 'ankles'],
    easier: 'silent_burpee', gentle: 'silent_burpee',
  }),
  exercise('high_knees', 'Montées de genoux (cardio)', 'core', ['Hanches', 'Mollets'], ['Abdos', 'Quadriceps', 'Cardio'], 2, [], {
    timed: true, loud: true, tempo: 'Cadence vive et légère', avoid: ['knees', 'ankles'],
    easier: 'jumping_jacks', harder: 'fast_mountain_climber', gentle: 'slow_mountain_climber',
  }),
  exercise('skater_hops', 'Sauts du patineur', 'legs', ['Fessiers', 'Quadriceps'], ['Mollets', 'Adducteurs', 'Cardio'], 3, [], {
    tempo: 'Bond latéral – réception stable', loud: true, space: 'living_room', avoid: ['knees', 'ankles'],
    easier: 'lateral_lunge', harder: 'jump_lunge', gentle: 'lateral_lunge',
  }),
  exercise('inchworm', 'Marche de la chenille (inchworm)', 'core', ['Abdos', 'Ischio-jambiers'], ['Épaules', 'Lombaires'], 2, [], {
    tempo: 'Petits pas de mains', space: 'living_room', avoid: ['wrists'], easier: 'downward_dog', harder: 'wall_walk', gentle: 'bird_dog',
  }),
  exercise('bear_crawl', 'Marche de l’ours', 'core', ['Gainage', 'Épaules'], ['Quadriceps', 'Hanches'], 3, [], {
    timed: true, tempo: 'Pas lents et contrôlés', space: 'living_room', avoid: ['wrists'], easier: 'bear_plank', harder: 'wall_walk', gentle: 'bird_dog',
  }),
  exercise('kb_turkish_getup', 'Turkish get-up kettlebell', 'core', ['Gainage', 'Épaules'], ['Fessiers', 'Obliques', 'Quadriceps'], 5, ['kettlebell'], {
    tempo: 'Très lent, étape par étape', space: 'living_room', avoid: ['shoulders', 'knees'], easier: 'kb_halo', gentle: 'kb_suitcase_carry',
  }),
  exercise('kb_snatch', 'Arraché kettlebell', 'push', ['Épaules', 'Fessiers'], ['Ischio-jambiers', 'Haut du dos', 'Cardio'], 5, ['kettlebell'], {
    tempo: 'Geste fluide et explosif', space: 'living_room', avoid: ['shoulders', 'lower_back'], easier: 'kb_swing', gentle: 'kb_clean_press',
  }),
  exercise('db_thruster', 'Thrusters haltères', 'legs', ['Quadriceps', 'Épaules'], ['Fessiers', 'Triceps', 'Cardio'], 3, ['dumbbells'], {
    tempo: 'Descente contrôlée – poussée explosive', avoid: ['knees', 'shoulders'], easier: 'db_goblet_squat', harder: 'kb_clean_press', gentle: 'db_goblet_squat',
  }),
  exercise('db_renegade_row', 'Renegade row haltères', 'pull', ['Haut du dos', 'Gainage'], ['Grand dorsal', 'Obliques', 'Triceps'], 4, ['dumbbells'], {
    tempo: '1s tirage – 1s contraction – 2s retour', avoid: ['wrists'], easier: 'plank_shoulder_tap', gentle: 'db_one_arm_row',
  }),
  // --- Mobilité (7) ---
  exercise('deep_squat_hold', 'Squat profond (mobilité)', 'mobility', ['Hanches', 'Chevilles'], ['Adducteurs', 'Lombaires'], 1, [], {
    timed: true, avoid: ['knees'], easier: 'ankle_wall_mobility', harder: 'cossack_squat', gentle: 'child_pose_breathing',
  }),
  exercise('hip_90_90', 'Rotations de hanches 90/90', 'mobility', ['Hanches'], ['Fessiers', 'Adducteurs'], 1, [], {
    tempo: '2s par côté', harder: 'pigeon_stretch', gentle: 'joint_circles',
  }),
  exercise('pigeon_stretch', 'Étirement du pigeon (fessiers)', 'mobility', ['Fessiers', 'Hanches'], ['Lombaires'], 2, [], {
    timed: true, tempo: 'Maintien doux 45–60s', avoid: ['knees'], easier: 'hip_90_90', gentle: 'hip_90_90',
  }),
  exercise('downward_dog', 'Chien tête en bas', 'mobility', ['Ischio-jambiers', 'Mollets', 'Épaules'], ['Haut du dos'], 1, [], {
    timed: true, avoid: ['wrists'], easier: 'hamstring_stretch', harder: 'inchworm', gentle: 'child_pose_breathing',
  }),
  exercise('thread_the_needle', 'Rotation thoracique (fil dans l’aiguille)', 'mobility', ['Haut du dos', 'Épaules arrière'], ['Mobilité thoracique'], 1, [], {
    tempo: '3s glisse – 2s pause – 2s retour', easier: 'cat_cow', harder: 'open_book', gentle: 'open_book',
  }),
  exercise('leg_swings', 'Balancements de jambes', 'mobility', ['Hanches', 'Ischio-jambiers'], ['Fessiers'], 1, [], {
    tempo: 'Balancier souple', harder: 'worlds_greatest_stretch', gentle: 'hip_flexor_stretch',
  }),
  exercise('band_dislocates', 'Passages d’épaules élastique', 'mobility', ['Épaules', 'Pectoraux'], ['Haut du dos'], 1, ['bands'], {
    tempo: 'Cercle lent, bras tendus', avoid: ['shoulders'], easier: 'doorway_chest_stretch', harder: 'kb_halo', gentle: 'wall_angel',
  }),
];
