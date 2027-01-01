import {
  AnimationPhase,
  ArticulatedPose,
  BreathCue,
  DetailViewSpec,
  ExerciseAnimationSpec,
  FaultAnimType,
  FrontAnimVariant,
  MuscleZone,
  SceneProp,
  ThirdAngleMode,
  Vec2,
} from '../types';
import { EQUIPMENT_ANIMATIONS } from './exerciseAnimationsEquipment';

interface CameraMetaEntry {
  frontVariant: FrontAnimVariant;
  thirdViewMode: ThirdAngleMode;
  faultType: FaultAnimType;
  faultJoint: keyof ArticulatedPose;
  angleJoint?: 'elbow' | 'knee' | 'hip';
  secondaryMuscles: MuscleZone[];
}

const CAMERA_META: Record<string, CameraMetaEntry> = {
  // Poussée (11)
  wall_pushup: { frontVariant: 'pushup_wall', thirdViewMode: 'three_quarter', faultType: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  incline_pushup: { frontVariant: 'pushup_std', thirdViewMode: 'top', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  knee_pushup: { frontVariant: 'pushup_std', thirdViewMode: 'top', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow', secondaryMuscles: ['shoulders'] },
  knuckle_pushup: { frontVariant: 'pushup_knuckle', thirdViewMode: 'top', faultType: 'wrist_collapse', faultJoint: 'wristR', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  standard_pushup: { frontVariant: 'pushup_std', thirdViewMode: 'top', faultType: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow', secondaryMuscles: ['shoulders', 'core'] },
  diamond_pushup: { frontVariant: 'pushup_diamond', thirdViewMode: 'top', faultType: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow', secondaryMuscles: ['shoulders'] },
  pike_pushup: { frontVariant: 'pushup_pike', thirdViewMode: 'top', faultType: 'head_craning', faultJoint: 'head', angleJoint: 'elbow', secondaryMuscles: ['chest'] },
  decline_pushup: { frontVariant: 'pushup_std', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  archer_pushup: { frontVariant: 'pushup_archer', thirdViewMode: 'top', faultType: 'hip_drop', faultJoint: 'hip', angleJoint: 'elbow', secondaryMuscles: ['obliques'] },
  chair_dips: { frontVariant: 'dips', thirdViewMode: 'three_quarter', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow', secondaryMuscles: ['chest'] },
  pseudo_planche_pushup: { frontVariant: 'pushup_std', thirdViewMode: 'top', faultType: 'wrist_collapse', faultJoint: 'wristR', angleJoint: 'elbow', secondaryMuscles: ['core'] },

  // Tirage & Dos (10)
  superman_hold: { frontVariant: 'superman', thirdViewMode: 'top', faultType: 'head_craning', faultJoint: 'head', secondaryMuscles: ['upper_back'] },
  wyt_floor: { frontVariant: 'wyt_prone', thirdViewMode: 'top', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', secondaryMuscles: ['lower_back'] },
  wall_angel: { frontVariant: 'wall_angel', thirdViewMode: 'three_quarter', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['core'] },
  towel_isometric_row: { frontVariant: 'towel_row', thirdViewMode: 'three_quarter', faultType: 'rounded_back', faultJoint: 'shoulderR', secondaryMuscles: ['biceps'] },
  floor_pull_slides: { frontVariant: 'towel_row', thirdViewMode: 'top', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', secondaryMuscles: ['core'] },
  reverse_snow_angels: { frontVariant: 'snow_angel', thirdViewMode: 'top', faultType: 'head_craning', faultJoint: 'head', secondaryMuscles: ['lower_back'] },
  table_inverted_row: { frontVariant: 'table_row', thirdViewMode: 'three_quarter', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  pullup_pronated: { frontVariant: 'pullup_wide', thirdViewMode: 'three_quarter', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  chinup_supinated: { frontVariant: 'chinup_narrow', thirdViewMode: 'three_quarter', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow', secondaryMuscles: ['core'] },
  band_pull_apart: { frontVariant: 'band_pull', thirdViewMode: 'three_quarter', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['core'] },

  // Jambes & Fessiers (12)
  bodyweight_squat: { frontVariant: 'squat', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['core', 'calves'] },
  tempo_squat: { frontVariant: 'squat', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['hamstrings'] },
  reverse_lunge: { frontVariant: 'lunge', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['calves'] },
  forward_lunge: { frontVariant: 'lunge', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['hips'] },
  bulgarian_split_squat: { frontVariant: 'bulgarian', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['core'] },
  glute_bridge: { frontVariant: 'bridge_2', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['core'] },
  single_leg_glute_bridge: { frontVariant: 'bridge_1', thirdViewMode: 'three_quarter', faultType: 'hip_drop', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['core'] },
  wall_sit: { frontVariant: 'wall_sit', thirdViewMode: 'three_quarter', faultType: 'heel_lift', faultJoint: 'ankleR', angleJoint: 'knee', secondaryMuscles: ['core'] },
  standing_calf_raise: { frontVariant: 'calf', thirdViewMode: 'three_quarter', faultType: 'heel_lift', faultJoint: 'ankleR', secondaryMuscles: ['quads'] },
  assisted_pistol_squat: { frontVariant: 'pistol', thirdViewMode: 'three_quarter', faultType: 'heel_lift', faultJoint: 'ankleR', angleJoint: 'knee', secondaryMuscles: ['hips'] },
  jump_squat: { frontVariant: 'squat', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['core'] },
  jump_lunge: { frontVariant: 'lunge', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee', secondaryMuscles: ['core'] },

  // Abdos, Gainage & Cardio (11)
  forearm_plank: { frontVariant: 'plank', thirdViewMode: 'top', faultType: 'sagging_hips', faultJoint: 'hip', secondaryMuscles: ['lower_back'] },
  side_plank: { frontVariant: 'side_plank', thirdViewMode: 'three_quarter', faultType: 'hip_drop', faultJoint: 'hip', secondaryMuscles: ['shoulders'] },
  dead_bug: { frontVariant: 'dead_bug', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['quads'] },
  hollow_body_hold: { frontVariant: 'hollow', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['shoulders'] },
  leg_raises: { frontVariant: 'leg_raise', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['quads'] },
  bird_dog: { frontVariant: 'bird_dog', thirdViewMode: 'top', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['upper_back'] },
  slow_mountain_climber: { frontVariant: 'climber', thirdViewMode: 'top', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['quads'] },
  fast_mountain_climber: { frontVariant: 'climber', thirdViewMode: 'top', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'hip', secondaryMuscles: ['calves'] },
  tucked_l_sit: { frontVariant: 'l_sit', thirdViewMode: 'three_quarter', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'hip', secondaryMuscles: ['quads'] },
  silent_burpee: { frontVariant: 'burpee', thirdViewMode: 'three_quarter', faultType: 'sagging_hips', faultJoint: 'hip', angleJoint: 'knee', secondaryMuscles: ['calves'] },
  jumping_jacks: { frontVariant: 'jumping_jack', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', secondaryMuscles: ['core'] },

  // Mobilité & Retour au calme (10)
  joint_circles: { frontVariant: 'mobility_stand', thirdViewMode: 'three_quarter', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', secondaryMuscles: ['upper_back'] },
  cat_cow: { frontVariant: 'cat_cow', thirdViewMode: 'three_quarter', faultType: 'head_craning', faultJoint: 'head', secondaryMuscles: ['shoulders'] },
  worlds_greatest_stretch: { frontVariant: 'lunge', thirdViewMode: 'three_quarter', faultType: 'knee_valgus', faultJoint: 'kneeR', secondaryMuscles: ['core'] },
  ankle_wall_mobility: { frontVariant: 'ankle_wall', thirdViewMode: 'three_quarter', faultType: 'heel_lift', faultJoint: 'ankleR', angleJoint: 'knee', secondaryMuscles: ['quads'] },
  doorway_chest_stretch: { frontVariant: 'doorway', thirdViewMode: 'three_quarter', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['upper_back'] },
  hip_flexor_stretch: { frontVariant: 'lunge', thirdViewMode: 'three_quarter', faultType: 'overarch_lower_back', faultJoint: 'hip', secondaryMuscles: ['glutes'] },
  hamstring_stretch: { frontVariant: 'stretch_floor', thirdViewMode: 'top', faultType: 'rounded_back', faultJoint: 'shoulderR', secondaryMuscles: ['hips'] },
  open_book: { frontVariant: 'open_book', thirdViewMode: 'top', faultType: 'hip_drop', faultJoint: 'kneeR', secondaryMuscles: ['obliques'] },
  wrist_prep: { frontVariant: 'cat_cow', thirdViewMode: 'top', faultType: 'wrist_collapse', faultJoint: 'wristR', secondaryMuscles: ['core'] },
  child_pose_breathing: { frontVariant: 'child_pose', thirdViewMode: 'top', faultType: 'shrugged_shoulders', faultJoint: 'shoulderR', secondaryMuscles: ['upper_back'] },
};

/**
 * Helper pour construire une pose articulée (viewBox 340 x 200, sol à y = 166).
 * Pour les vues de profil, shoulderL/elbowL/wristL/kneeL/ankleL servent de membre arrière (légèrement décalé)
 * et *R servent de membre avant (net).
 */
function p(
  head: Vec2,
  neck: Vec2,
  shoulderR: Vec2,
  elbowR: Vec2,
  wristR: Vec2,
  hip: Vec2,
  kneeR: Vec2,
  ankleR: Vec2,
  overrides?: Partial<ArticulatedPose>
): ArticulatedPose {
  const dx = 4;
  const dy = -2;
  return {
    head,
    neck,
    shoulderL: overrides?.shoulderL ?? [shoulderR[0] - 2, shoulderR[1] - 2],
    shoulderR,
    elbowL: overrides?.elbowL ?? [elbowR[0] - dx, elbowR[1] + dy],
    elbowR,
    wristL: overrides?.wristL ?? [wristR[0] - dx, wristR[1] + dy],
    wristR,
    hip,
    kneeL: overrides?.kneeL ?? [kneeR[0] - 4, kneeR[1] - 1],
    kneeR,
    ankleL: overrides?.ankleL ?? [ankleR[0] - 4, ankleR[1]],
    ankleR,
  };
}

/**
 * Construit un cycle dynamique en 4 plans cohérents :
 * 1. Départ (neutral) -> 2. Descente / Entrée (inhale) -> 3. Point clé (peak) -> 4. Retour (exhale)
 */
function dynamic4(
  startPose: ArticulatedPose,
  midPose: ArticulatedPose,
  peakPose: ArticulatedPose,
  returnPose: ArticulatedPose,
  opts: {
    labels?: [string, string, string, string];
    breaths?: [BreathCue, BreathCue, BreathCue, BreathCue];
    breathLabels?: [string, string, string, string];
    durations?: [number, number, number, number];
    efforts?: [number, number, number, number];
    arrows?: [
      { from: Vec2; to: Vec2 } | undefined,
      { from: Vec2; to: Vec2 } | undefined,
      { from: Vec2; to: Vec2 } | undefined,
      { from: Vec2; to: Vec2 } | undefined
    ];
    guideLine?: [keyof ArticulatedPose, keyof ArticulatedPose, (keyof ArticulatedPose)?];
  } = {}
): AnimationPhase[] {
  const labels = opts.labels ?? ['Départ', 'Descente', 'Point bas', 'Remontée'];
  const breaths = opts.breaths ?? ['steady', 'inhale', 'inhale', 'exhale'];
  const breathLabels = opts.breathLabels ?? ['Gainage prêt', 'Inspire', 'Pause contrôlée', 'Expire'];
  const durations = opts.durations ?? [900, 1200, 850, 1000];
  const efforts = opts.efforts ?? [0.25, 0.55, 0.95, 0.85];
  const arrows = opts.arrows ?? [undefined, undefined, undefined, undefined];
  const poses = [startPose, midPose, peakPose, returnPose];

  return [0, 1, 2, 3].map((i) => ({
    id: `p${i + 1}`,
    shortLabel: labels[i],
    breath: breaths[i],
    breathLabel: breathLabels[i],
    durationMs: durations[i],
    effortIntensity: efforts[i],
    pose: poses[i],
    arrow: arrows[i],
    guideLine: opts.guideLine,
  }));
}

/**
 * Construit un cycle isométrique / étirement en 4 plans synchronisés :
 * 1. Installation -> 2. Mise en tension -> 3. Maintien actif -> 4. Respiration fluide
 */
function iso3(
  setupPose: ArticulatedPose,
  holdPose: ArticulatedPose,
  breathePose: ArticulatedPose,
  opts: {
    labels?: [string, string, string] | [string, string, string, string];
    breathLabels?: [string, string, string] | [string, string, string, string];
    guideLine?: [keyof ArticulatedPose, keyof ArticulatedPose, (keyof ArticulatedPose)?];
    arrow?: { from: Vec2; to: Vec2 };
  } = {}
): AnimationPhase[] {
  const tensionPose: ArticulatedPose = {
    head: [(setupPose.head[0] + holdPose.head[0]) / 2, (setupPose.head[1] + holdPose.head[1]) / 2],
    neck: [(setupPose.neck[0] + holdPose.neck[0]) / 2, (setupPose.neck[1] + holdPose.neck[1]) / 2],
    shoulderL: [(setupPose.shoulderL[0] + holdPose.shoulderL[0]) / 2, (setupPose.shoulderL[1] + holdPose.shoulderL[1]) / 2],
    shoulderR: [(setupPose.shoulderR[0] + holdPose.shoulderR[0]) / 2, (setupPose.shoulderR[1] + holdPose.shoulderR[1]) / 2],
    elbowL: [(setupPose.elbowL[0] + holdPose.elbowL[0]) / 2, (setupPose.elbowL[1] + holdPose.elbowL[1]) / 2],
    elbowR: [(setupPose.elbowR[0] + holdPose.elbowR[0]) / 2, (setupPose.elbowR[1] + holdPose.elbowR[1]) / 2],
    wristL: [(setupPose.wristL[0] + holdPose.wristL[0]) / 2, (setupPose.wristL[1] + holdPose.wristL[1]) / 2],
    wristR: [(setupPose.wristR[0] + holdPose.wristR[0]) / 2, (setupPose.wristR[1] + holdPose.wristR[1]) / 2],
    hip: [(setupPose.hip[0] + holdPose.hip[0]) / 2, (setupPose.hip[1] + holdPose.hip[1]) / 2],
    kneeL: [(setupPose.kneeL[0] + holdPose.kneeL[0]) / 2, (setupPose.kneeL[1] + holdPose.kneeL[1]) / 2],
    kneeR: [(setupPose.kneeR[0] + holdPose.kneeR[0]) / 2, (setupPose.kneeR[1] + holdPose.kneeR[1]) / 2],
    ankleL: [(setupPose.ankleL[0] + holdPose.ankleL[0]) / 2, (setupPose.ankleL[1] + holdPose.ankleL[1]) / 2],
    ankleR: [(setupPose.ankleR[0] + holdPose.ankleR[0]) / 2, (setupPose.ankleR[1] + holdPose.ankleR[1]) / 2],
  };

  const labels: [string, string, string, string] =
    opts.labels && opts.labels.length === 4
      ? opts.labels
      : opts.labels && opts.labels.length === 3
      ? [opts.labels[0], 'Mise en tension', opts.labels[1], opts.labels[2]]
      : ['Installation', 'Mise en tension', 'Maintien actif', 'Respiration'];

  const breathLabels: [string, string, string, string] =
    opts.breathLabels && opts.breathLabels.length === 4
      ? opts.breathLabels
      : opts.breathLabels && opts.breathLabels.length === 3
      ? [opts.breathLabels[0], 'Inspire · engage', opts.breathLabels[1], opts.breathLabels[2]]
      : ['Place les appuis', 'Inspire · gaine', 'Respire fluide', 'Expire lentement'];

  const poses = [setupPose, tensionPose, holdPose, breathePose];
  const efforts = [0.3, 0.72, 0.95, 0.75];
  const durations = [950, 950, 1450, 1350];
  const breaths: BreathCue[] = ['steady', 'inhale', 'steady', 'exhale'];

  return [0, 1, 2, 3].map((i) => ({
    id: `p${i + 1}`,
    shortLabel: labels[i],
    breath: breaths[i],
    breathLabel: breathLabels[i],
    durationMs: durations[i],
    effortIntensity: efforts[i],
    pose: poses[i],
    arrow: i === 2 ? opts.arrow : undefined,
    guideLine: opts.guideLine,
  }));
}

function spec(
  exerciseId: string,
  isIsometric: boolean,
  props: SceneProp[],
  activeMuscles: MuscleZone[],
  phases: AnimationPhase[],
  detailView: DetailViewSpec
): ExerciseAnimationSpec {
  const meta = CAMERA_META[exerciseId] ?? {
    frontVariant: 'pushup_std',
    thirdViewMode: 'three_quarter',
    faultType: 'sagging_hips',
    faultJoint: 'hip',
    secondaryMuscles: ['core'],
  };
  return {
    exerciseId,
    isIsometric,
    props,
    activeMuscles,
    secondaryMuscles: meta.secondaryMuscles,
    frontVariant: meta.frontVariant,
    thirdViewMode: meta.thirdViewMode,
    faultType: meta.faultType,
    faultJoint: meta.faultJoint,
    angleJoint: meta.angleJoint,
    phases,
    detailView,
  };
}

// --- Poses de référence réutilisables (adaptées proprement par exercice) ---
const PUSHUP_TOP = p([252, 82], [234, 90], [220, 96], [222, 130], [222, 162], [148, 120], [108, 141], [68, 162]);
const PUSHUP_MID = p([256, 106], [238, 114], [224, 120], [206, 141], [222, 162], [148, 135], [108, 148], [68, 162]);
const PUSHUP_LOW = p([258, 128], [240, 135], [226, 140], [198, 148], [222, 162], [148, 146], [108, 154], [68, 162]);
const PUSHUP_RET = p([254, 100], [236, 108], [222, 114], [210, 138], [222, 162], [148, 131], [108, 146], [68, 162]);

const KNEE_PUSH_TOP = p([246, 88], [228, 96], [214, 102], [216, 132], [218, 162], [148, 130], [108, 162], [74, 156]);
const KNEE_PUSH_MID = p([250, 110], [232, 118], [218, 123], [200, 142], [218, 162], [150, 142], [108, 162], [74, 156]);
const KNEE_PUSH_LOW = p([252, 128], [234, 135], [220, 140], [194, 148], [218, 162], [152, 150], [108, 162], [74, 156]);

const SQUAT_STAND = p([170, 44], [170, 62], [170, 72], [178, 102], [186, 116], [166, 110], [170, 138], [168, 164]);
const SQUAT_HALF = p([182, 62], [176, 78], [172, 86], [198, 94], [222, 92], [146, 122], [180, 138], [168, 164]);
const SQUAT_BOTTOM = p([190, 76], [182, 92], [176, 100], [208, 102], [236, 98], [136, 136], [188, 134], [168, 164]);

const LUNGE_STAND = p([170, 44], [170, 62], [170, 72], [170, 102], [172, 118], [168, 110], [170, 138], [168, 164], {
  kneeL: [164, 138],
  ankleL: [162, 164],
});
const REV_LUNGE_MID = p([172, 54], [170, 72], [168, 82], [168, 108], [176, 116], [166, 120], [196, 136], [198, 164], {
  kneeL: [132, 142],
  ankleL: [104, 160],
});
const REV_LUNGE_LOW = p([176, 66], [172, 82], [170, 92], [172, 116], [180, 124], [166, 132], [206, 132], [206, 164], {
  kneeL: [136, 158],
  ankleL: [102, 160],
});

const FWD_LUNGE_MID = p([188, 56], [182, 74], [178, 84], [178, 108], [186, 118], [174, 120], [212, 136], [216, 164], {
  kneeL: [142, 142],
  ankleL: [118, 160],
});
const FWD_LUNGE_LOW = p([194, 68], [188, 84], [184, 92], [184, 116], [192, 124], [178, 132], [220, 132], [220, 164], {
  kneeL: [144, 158],
  ankleL: [116, 160],
});

const BRIDGE_DOWN = p([82, 152], [98, 156], [110, 158], [142, 162], [176, 163], [168, 160], [208, 126], [232, 164]);
const BRIDGE_MID = p([82, 152], [98, 155], [110, 157], [142, 162], [176, 163], [168, 134], [210, 118], [232, 164]);
const BRIDGE_UP = p([82, 152], [98, 154], [110, 156], [142, 162], [176, 163], [172, 112], [214, 112], [232, 164]);

export const EXERCISE_ANIMATIONS: Record<string, ExerciseAnimationSpec> = {
  // =====================================
  // POUSSÉE (11 exercices)
  // =====================================
  wall_pushup: spec(
    'wall_pushup',
    false,
    ['floor', 'wall_right'],
    ['chest', 'shoulders', 'triceps'],
    dynamic4(
      p([174, 48], [168, 66], [164, 76], [212, 82], [260, 78], [144, 118], [130, 142], [116, 164]),
      p([198, 52], [190, 68], [184, 78], [222, 92], [260, 78], [154, 120], [134, 142], [116, 164]),
      p([220, 56], [210, 72], [202, 80], [230, 98], [260, 78], [164, 122], [138, 144], [116, 164]),
      p([194, 51], [186, 68], [180, 78], [220, 90], [260, 78], [152, 120], [134, 142], [116, 164]),
      {
        arrows: [
          undefined,
          { from: [194, 52], to: [226, 62] },
          undefined,
          { from: [222, 58], to: [182, 48] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'wall_standard',
      title: 'Placement des mains & angle des coudes',
      goodCue: 'Mains hauteur épaules, coudes à 45° sous la ligne d’épaule.',
      badCue: 'Coudes ouverts à 90° qui pincent l’articulation de l’épaule.',
      highlightNote: 'Gaine les fessiers pour éviter de creuser le bas du dos.',
    }
  ),

  incline_pushup: spec(
    'incline_pushup',
    false,
    ['floor', 'ledge_right'],
    ['chest', 'triceps', 'shoulders'],
    dynamic4(
      p([222, 54], [206, 64], [196, 72], [214, 90], [232, 104], [138, 112], [104, 138], [72, 164]),
      p([230, 68], [214, 78], [204, 84], [210, 102], [232, 104], [142, 118], [106, 141], [72, 164]),
      p([238, 82], [222, 92], [212, 98], [206, 112], [232, 104], [148, 126], [108, 145], [72, 164]),
      p([228, 66], [212, 76], [202, 82], [212, 98], [232, 104], [142, 116], [106, 140], [72, 164]),
      {
        arrows: [
          undefined,
          { from: [232, 56], to: [248, 86] },
          undefined,
          { from: [244, 84], to: [224, 54] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'standard',
      title: 'Angle des coudes sur support incliné',
      goodCue: 'Mains bien à plat sur un bord fixe, coudes dirigés à 45° vers l’arrière.',
      badCue: 'Tête qui plonge en avant avant la poitrine.',
      highlightNote: 'Plus le support est bas, plus la difficulté augmente.',
    }
  ),

  knee_pushup: spec(
    'knee_pushup',
    false,
    ['floor'],
    ['chest', 'triceps', 'core'],
    dynamic4(KNEE_PUSH_TOP, KNEE_PUSH_MID, KNEE_PUSH_LOW, KNEE_PUSH_MID, {
      arrows: [
        undefined,
        { from: [246, 86], to: [246, 122] },
        undefined,
        { from: [246, 122], to: [246, 86] },
      ],
      guideLine: ['kneeR', 'hip', 'shoulderR'],
    }),
    {
      kind: 'posture_compare',
      variant: 'knee_pushup_hip',
      title: 'Alignement genoux → hanches → épaules',
      goodCue: 'Hanches engagées dans la ligne droite genoux–épaules.',
      badCue: 'Fesses reculées en arrière (perte du travail des pecs).',
      highlightNote: 'Place une serviette pliée sous les genoux si besoin.',
    }
  ),

  knuckle_pushup: spec(
    'knuckle_pushup',
    false,
    ['floor'],
    ['chest', 'triceps', 'shoulders'],
    dynamic4(PUSHUP_TOP, PUSHUP_MID, PUSHUP_LOW, PUSHUP_RET, {
      arrows: [
        undefined,
        { from: [252, 84], to: [252, 124] },
        undefined,
        { from: [252, 124], to: [252, 84] },
      ],
      guideLine: ['ankleR', 'hip', 'shoulderR'],
    }),
    {
      kind: 'posture_compare',
      variant: 'knuckle_wrist',
      title: 'Poignet neutre sur les poings',
      goodCue: 'Avant-bras aligné verticalement sur index et majeur.',
      badCue: 'Poignet cassé vers l’extérieur (risque d’entorse).',
      highlightNote: 'Exécute sur un tapis ou une serviette pour le confort.',
    }
  ),

  standard_pushup: spec(
    'standard_pushup',
    false,
    ['floor'],
    ['chest', 'triceps', 'shoulders', 'core'],
    dynamic4(PUSHUP_TOP, PUSHUP_MID, PUSHUP_LOW, PUSHUP_RET, {
      arrows: [
        undefined,
        { from: [256, 82], to: [256, 122] },
        undefined,
        { from: [256, 122], to: [256, 82] },
      ],
      guideLine: ['ankleR', 'hip', 'shoulderR'],
    }),
    {
      kind: 'top_pushup',
      variant: 'standard',
      title: 'Vue dessus : mains & coudes à 45°',
      goodCue: 'Mains largeur d’épaules, coudes formant une flèche à 45°.',
      badCue: 'Coudes en T à 90° qui surchargent les épaules.',
      highlightNote: 'Serre fessiers et abdos pour verrouiller la colonne.',
    }
  ),

  diamond_pushup: spec(
    'diamond_pushup',
    false,
    ['floor'],
    ['triceps', 'chest', 'shoulders'],
    dynamic4(
      p([250, 82], [232, 90], [218, 96], [214, 130], [214, 162], [148, 120], [108, 141], [68, 162]),
      p([254, 106], [236, 114], [222, 120], [202, 140], [214, 162], [148, 135], [108, 148], [68, 162]),
      p([256, 128], [238, 135], [224, 140], [192, 146], [214, 162], [148, 146], [108, 154], [68, 162]),
      p([252, 100], [234, 108], [220, 114], [206, 138], [214, 162], [148, 131], [108, 146], [68, 162]),
      {
        arrows: [
          undefined,
          { from: [252, 82], to: [252, 122] },
          undefined,
          { from: [252, 122], to: [252, 82] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'diamond',
      title: 'Prise diamant serrée sous le sternum',
      goodCue: 'Pouces et index proches sous la poitrine, coudes près des flancs.',
      badCue: 'Mains trop hautes devant le visage (pression poignets/épaules).',
      highlightNote: 'Cible prioritairement les triceps et le centre des pecs.',
    }
  ),

  pike_pushup: spec(
    'pike_pushup',
    false,
    ['floor'],
    ['shoulders', 'triceps', 'upper_back'],
    dynamic4(
      p([206, 98], [196, 86], [188, 82], [204, 122], [216, 162], [134, 58], [106, 110], [80, 162]),
      p([220, 120], [208, 108], [198, 102], [196, 132], [216, 162], [138, 66], [108, 114], [80, 162]),
      p([234, 142], [220, 128], [210, 120], [188, 142], [216, 162], [142, 74], [110, 118], [80, 162]),
      p([218, 116], [206, 104], [196, 98], [198, 130], [216, 162], [136, 64], [108, 112], [80, 162]),
      {
        arrows: [
          undefined,
          { from: [212, 98], to: [242, 138] },
          undefined,
          { from: [238, 136], to: [208, 96] },
        ],
        guideLine: ['ankleR', 'hip'],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'pike',
      title: 'Triangle tête–mains en V inversé',
      goodCue: 'Le sommet de la tête descend DEVANT la ligne des mains (triangle).',
      badCue: 'Tête qui descend droit entre les mains (angle épaule moins efficace).',
      highlightNote: 'Fléchis légèrement les genoux si tes ischios tirent.',
    }
  ),

  decline_pushup: spec(
    'decline_pushup',
    false,
    ['floor', 'chair_left'],
    ['chest', 'shoulders', 'triceps', 'core'],
    dynamic4(
      p([262, 104], [244, 106], [228, 108], [226, 136], [224, 162], [156, 106], [122, 106], [88, 106]),
      p([264, 122], [246, 124], [230, 124], [208, 142], [224, 162], [158, 118], [122, 112], [88, 106]),
      p([266, 138], [248, 139], [232, 138], [198, 148], [224, 162], [160, 126], [124, 116], [88, 106]),
      p([264, 118], [246, 120], [230, 120], [212, 140], [224, 162], [158, 114], [122, 110], [88, 106]),
      {
        arrows: [
          undefined,
          { from: [262, 102], to: [262, 136] },
          undefined,
          { from: [262, 136], to: [262, 102] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'decline_core',
      title: 'Pieds surélevés sans cambrer',
      goodCue: 'Bassin gainé et ligne continue pieds–hanches–épaules.',
      badCue: 'Lombaires creusées sous l’angle incliné vers le bas.',
      highlightNote: 'Vérifie que la chaise ne glisse pas avant de démarrer.',
    }
  ),

  archer_pushup: spec(
    'archer_pushup',
    false,
    ['floor'],
    ['chest', 'triceps', 'shoulders', 'obliques'],
    dynamic4(
      p([250, 84], [232, 92], [218, 98], [222, 132], [224, 162], [148, 122], [108, 142], [68, 162], {
        elbowL: [248, 128],
        wristL: [262, 158],
      }),
      p([244, 108], [226, 114], [212, 120], [198, 142], [224, 162], [146, 134], [108, 148], [68, 162], {
        elbowL: [256, 140],
        wristL: [278, 158],
      }),
      p([238, 128], [222, 134], [208, 138], [188, 148], [224, 162], [146, 144], [108, 154], [68, 162], {
        elbowL: [262, 148],
        wristL: [288, 160],
      }),
      p([246, 102], [228, 110], [214, 116], [204, 138], [224, 162], [148, 130], [108, 146], [68, 162], {
        elbowL: [252, 136],
        wristL: [272, 158],
      }),
      {
        arrows: [
          undefined,
          { from: [244, 78], to: [212, 114] },
          undefined,
          { from: [214, 114], to: [246, 78] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'archer',
      title: 'Prise large : 1 bras fléchit, 1 bras tendu',
      goodCue: 'Le buste glisse vers le bras porteur, l’autre reste quasiment tendu.',
      badCue: 'Rotation des hanches ou flexion symétrique des deux bras.',
      highlightNote: 'Doigts orientés légèrement vers l’extérieur pour protéger les poignets.',
    }
  ),

  chair_dips: spec(
    'chair_dips',
    false,
    ['floor', 'chair_left'],
    ['triceps', 'shoulders', 'chest'],
    dynamic4(
      p([138, 56], [134, 72], [130, 82], [122, 96], [104, 108], [136, 118], [186, 128], [212, 164]),
      p([138, 72], [134, 88], [130, 96], [108, 106], [104, 108], [136, 132], [186, 134], [212, 164]),
      p([138, 86], [134, 102], [130, 110], [96, 110], [104, 108], [136, 144], [186, 140], [212, 164]),
      p([138, 70], [134, 86], [130, 94], [110, 105], [104, 108], [136, 130], [186, 134], [212, 164]),
      {
        arrows: [
          undefined,
          { from: [158, 84], to: [158, 120] },
          undefined,
          { from: [158, 120], to: [158, 84] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'dips_shoulder',
      title: 'Amplitude sûre à 90° aux coudes',
      goodCue: 'Dos près du bord, épaules basses et coudes dirigés en arrière.',
      badCue: 'Fesses trop loin de la chaise ou épaules haussées vers les oreilles.',
      highlightNote: 'Garde les genoux pliés pour faciliter, tendus pour intensifier.',
    }
  ),

  pseudo_planche_pushup: spec(
    'pseudo_planche_pushup',
    false,
    ['floor'],
    ['shoulders', 'chest', 'biceps', 'core'],
    dynamic4(
      p([268, 82], [250, 90], [236, 96], [220, 130], [202, 162], [156, 120], [112, 141], [68, 162]),
      p([272, 106], [254, 114], [240, 118], [206, 142], [202, 162], [156, 134], [112, 148], [68, 162]),
      p([276, 126], [258, 134], [244, 138], [196, 150], [202, 162], [156, 146], [112, 154], [68, 162]),
      p([272, 102], [254, 110], [240, 116], [208, 140], [202, 162], [156, 131], [112, 146], [68, 162]),
      {
        arrows: [
          undefined,
          { from: [262, 80], to: [262, 118] },
          undefined,
          { from: [262, 118], to: [262, 80] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'pseudo_lean',
      title: 'Avancée des épaules devant les poignets',
      goodCue: 'Épaules nettement devant les mains + protraction scapulaire.',
      badCue: 'Reculer les épaules en montant (redevient une pompe classique).',
      highlightNote: 'Échauffe soigneusement les poignets avant chaque série.',
    }
  ),

  // =====================================
  // TIRAGE & DOS MAISON (10 exercices)
  // =====================================
  superman_hold: spec(
    'superman_hold',
    true,
    ['floor'],
    ['lower_back', 'glutes', 'upper_back'],
    iso3(
      p([248, 154], [232, 156], [218, 158], [252, 160], [286, 160], [154, 160], [108, 160], [66, 160]),
      p([250, 136], [234, 142], [218, 148], [254, 140], [288, 132], [154, 158], [106, 148], [62, 134]),
      p([250, 140], [234, 146], [218, 151], [254, 144], [288, 136], [154, 158], [106, 151], [62, 138]),
      {
        arrow: { from: [284, 152], to: [284, 126] },
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'superman_neck',
      title: 'Alignement cervical en extension dorsale',
      goodCue: 'Regard au sol, nuque longue, léger décollement poitrine et cuisses.',
      badCue: 'Casser la tête vers le plafond (compression cervicale).',
      highlightNote: 'Contracte d’abord les fessiers pour protéger les lombaires.',
    }
  ),

  wyt_floor: spec(
    'wyt_floor',
    false,
    ['floor'],
    ['upper_back', 'shoulders', 'lower_back'],
    dynamic4(
      p([248, 154], [232, 156], [218, 158], [218, 148], [244, 136], [154, 159], [108, 160], [66, 160], {
        elbowL: [212, 144],
        wristL: [238, 132],
      }),
      p([248, 152], [232, 154], [218, 156], [244, 140], [272, 124], [154, 159], [108, 160], [66, 160], {
        elbowL: [238, 136],
        wristL: [266, 120],
      }),
      p([248, 152], [232, 154], [218, 156], [218, 132], [218, 110], [154, 159], [108, 160], [66, 160], {
        elbowL: [212, 128],
        wristL: [212, 106],
      }),
      p([248, 154], [232, 156], [218, 158], [218, 146], [244, 134], [154, 159], [108, 160], [66, 160], {
        elbowL: [212, 142],
        wristL: [238, 130],
      }),
      {
        labels: ['Position W', 'Passage Y', 'Position T', 'Retour W'],
        breaths: ['exhale', 'inhale', 'exhale', 'inhale'],
        breathLabels: ['Expire · serre', 'Inspire · ouvre Y', 'Expire · squeeze T', 'Inspire · retour'],
        durations: [1100, 1100, 1100, 900],
        arrows: [
          { from: [238, 152], to: [238, 128] },
          { from: [248, 138], to: [274, 120] },
          { from: [226, 136], to: [226, 106] },
          undefined,
        ],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'wyt_top',
      title: 'Vue du dessus : enchaînement W → Y → T',
      goodCue: 'Pouces tournés vers le plafond, épaules abaissées loin des oreilles.',
      badCue: 'Hausser les trapèzes ou relever tout le buste avec élan.',
      highlightNote: 'Marque 2 secondes d’arrêt sur chaque lettre.',
    }
  ),

  wall_angel: spec(
    'wall_angel',
    false,
    ['floor', 'wall_back'],
    ['upper_back', 'shoulders'],
    dynamic4(
      p([170, 44], [170, 62], [186, 74], [208, 92], [208, 62], [170, 114], [172, 140], [172, 164], {
        shoulderL: [154, 74],
        elbowL: [132, 92],
        wristL: [132, 62],
        kneeL: [168, 140],
        ankleL: [168, 164],
      }),
      p([170, 44], [170, 62], [186, 74], [204, 68], [210, 42], [170, 114], [172, 140], [172, 164], {
        shoulderL: [154, 74],
        elbowL: [136, 68],
        wristL: [130, 42],
        kneeL: [168, 140],
        ankleL: [168, 164],
      }),
      p([170, 44], [170, 62], [186, 74], [198, 50], [192, 24], [170, 114], [172, 140], [172, 164], {
        shoulderL: [154, 74],
        elbowL: [142, 50],
        wristL: [148, 24],
        kneeL: [168, 140],
        ankleL: [168, 164],
      }),
      p([170, 44], [170, 62], [186, 74], [206, 78], [208, 52], [170, 114], [172, 140], [172, 164], {
        shoulderL: [154, 74],
        elbowL: [134, 78],
        wristL: [132, 52],
        kneeL: [168, 140],
        ankleL: [168, 164],
      }),
      {
        labels: ['Position W', 'Montée', 'Extension Y', 'Descente'],
        breaths: ['inhale', 'exhale', 'steady', 'inhale'],
        breathLabels: ['Inspire · lombaires collées', 'Expire · glisse haut', 'Maintiens sans cambrer', 'Inspire · redescends'],
        arrows: [
          undefined,
          { from: [222, 86], to: [222, 34] },
          undefined,
          { from: [222, 36], to: [222, 86] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'wall_angel_back',
      title: 'Bas du dos plaqué contre le mur',
      goodCue: 'Côtes rentrées, poignets et coudes glissent au contact du mur.',
      badCue: 'Cambrer fortement les lombaires pour monter les bras.',
      highlightNote: 'Avance les pieds de 20 cm pour faciliter le contact lombaire.',
    }
  ),

  towel_isometric_row: spec(
    'towel_isometric_row',
    true,
    ['floor', 'towel_feet'],
    ['lats', 'upper_back', 'biceps'],
    iso3(
      p([106, 66], [108, 84], [112, 94], [140, 116], [174, 126], [114, 158], [174, 156], [234, 158]),
      p([94, 68], [98, 86], [104, 96], [88, 124], [136, 124], [114, 158], [174, 156], [234, 158]),
      p([96, 68], [100, 86], [106, 96], [92, 122], [138, 124], [114, 158], [174, 156], [234, 158]),
      {
        arrow: { from: [148, 96], to: [92, 96] },
        guideLine: ['hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'towel_spine',
      title: 'Dos droit pendant le tirage isométrique',
      goodCue: 'Colonne neutre, poitrine sortie, coudes tirés vers les hanches.',
      badCue: 'Dos arrondi qui tire sur les lombaires sans activer le grand dorsal.',
      highlightNote: 'Cherche à « écarter » la serviette pour amplifier la contraction.',
    }
  ),

  floor_pull_slides: spec(
    'floor_pull_slides',
    false,
    ['floor'],
    ['lats', 'upper_back', 'shoulders'],
    dynamic4(
      p([192, 146], [178, 150], [164, 152], [202, 156], [244, 160], [106, 158], [68, 160], [34, 160]),
      p([214, 144], [198, 148], [184, 152], [198, 156], [244, 160], [126, 158], [88, 160], [54, 160]),
      p([236, 142], [220, 148], [204, 152], [194, 156], [244, 160], [146, 158], [108, 160], [74, 160]),
      p([212, 145], [196, 149], [182, 152], [200, 156], [244, 160], [124, 158], [86, 160], [52, 160]),
      {
        labels: ['Bras tendus', 'Traction', 'Poitrine haute', 'Retour glissé'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · prêt', 'Expire · tire le sol', 'Serre omoplates', 'Inspire · recule'],
        arrows: [
          undefined,
          { from: [120, 128], to: [194, 128] },
          undefined,
          { from: [194, 128], to: [120, 128] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'floor_slide_lat',
      title: 'Tirer avec le dos, pas avec les orteils',
      goodCue: 'Mains pressent le sol en glissant le buste vers l’avant.',
      badCue: 'Pousser avec les pieds au lieu d’engager les grands dorsaux.',
      highlightNote: 'En chaussettes sur parquet/carrelage, ou serviettes sous les mains.',
    }
  ),

  reverse_snow_angels: spec(
    'reverse_snow_angels',
    false,
    ['floor'],
    ['upper_back', 'shoulders', 'lower_back'],
    dynamic4(
      p([244, 152], [228, 154], [214, 156], [248, 144], [282, 142], [148, 158], [104, 160], [62, 160]),
      p([244, 150], [228, 153], [214, 155], [224, 134], [234, 118], [148, 158], [104, 160], [62, 160]),
      p([244, 150], [228, 153], [214, 155], [176, 140], [140, 136], [148, 158], [104, 160], [62, 160]),
      p([244, 151], [228, 154], [214, 156], [222, 136], [230, 120], [148, 158], [104, 160], [62, 160]),
      {
        labels: ['Bras devant', 'Grand arc', 'Près hanches', 'Arc retour'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · bras levés', 'Expire · arc lent', 'Paumes vers le ciel', 'Inspire · reviens'],
        arrows: [
          undefined,
          { from: [272, 126], to: [192, 118] },
          undefined,
          { from: [168, 122], to: [262, 128] },
        ],
      }
    ),
    {
      kind: 'top_pushup',
      variant: 'snow_angel_top',
      title: 'Vue du dessus : grand arc contrôlé',
      goodCue: 'Mains décollées de 3–5 cm, rotation des paumes vers le ciel près des cuisses.',
      badCue: 'Geste rapide avec élan qui perd la tension entre les omoplates.',
      highlightNote: 'Garde le front près du sol pour détendre la nuque.',
    }
  ),

  table_inverted_row: spec(
    'table_inverted_row',
    false,
    ['floor', 'table_over'],
    ['lats', 'upper_back', 'biceps', 'core'],
    dynamic4(
      p([100, 120], [116, 126], [128, 130], [128, 98], [128, 68], [190, 146], [228, 154], [268, 162]),
      p([100, 102], [116, 108], [128, 112], [116, 92], [128, 68], [190, 136], [228, 148], [268, 162]),
      p([100, 86], [116, 92], [128, 96], [104, 88], [128, 68], [190, 124], [228, 142], [268, 162]),
      p([100, 104], [116, 110], [128, 114], [118, 94], [128, 68], [190, 138], [228, 150], [268, 162]),
      {
        labels: ['Suspendu', 'Tirage', 'Poitrine haute', 'Descente lente'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · gainé', 'Expire · tire', 'Serre les omoplates', 'Inspire · contrôle'],
        arrows: [
          undefined,
          { from: [164, 126], to: [164, 88] },
          undefined,
          { from: [164, 90], to: [164, 126] },
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'grip_front',
      variant: 'table_grip',
      title: 'Sécurité & alignement du rowing sous table',
      goodCue: 'Table très lourde et stable, corps en planche droite.',
      badCue: 'Donner un coup de bassin pour hisser la poitrine.',
      highlightNote: 'Plie les genoux pieds au sol pour rendre l’exercice plus accessible.',
    }
  ),

  pullup_pronated: spec(
    'pullup_pronated',
    false,
    ['pullup_bar'],
    ['lats', 'upper_back', 'biceps', 'core'],
    dynamic4(
      p([170, 86], [170, 98], [188, 104], [198, 68], [202, 34], [170, 146], [174, 172], [176, 190], {
        shoulderL: [152, 104],
        elbowL: [142, 68],
        wristL: [138, 34],
        kneeL: [166, 172],
        ankleL: [164, 190],
      }),
      p([170, 58], [170, 70], [188, 76], [208, 66], [202, 34], [170, 120], [174, 148], [176, 172], {
        shoulderL: [152, 76],
        elbowL: [132, 66],
        wristL: [138, 34],
        kneeL: [166, 148],
        ankleL: [164, 172],
      }),
      p([170, 26], [170, 42], [188, 52], [204, 68], [202, 34], [170, 98], [174, 126], [176, 152], {
        shoulderL: [152, 52],
        elbowL: [136, 68],
        wristL: [138, 34],
        kneeL: [166, 126],
        ankleL: [164, 152],
      }),
      p([170, 62], [170, 74], [188, 80], [206, 66], [202, 34], [170, 124], [174, 152], [176, 176], {
        shoulderL: [152, 80],
        elbowL: [134, 66],
        wristL: [138, 34],
        kneeL: [166, 152],
        ankleL: [164, 176],
      }),
      {
        labels: ['Suspension', 'Tirage', 'Menton haut', 'Descente 3s'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · omoplates basses', 'Expire · tire fort', 'Menton au-dessus', 'Inspire · contrôle'],
        arrows: [
          undefined,
          { from: [236, 98], to: [236, 46] },
          undefined,
          { from: [236, 48], to: [236, 102] },
        ],
      }
    ),
    {
      kind: 'grip_front',
      variant: 'pullup_pronated',
      title: 'Prise pronation large (paumes loin de soi)',
      goodCue: 'Mains un peu plus larges que les épaules, coudes tirés vers les poches.',
      badCue: 'Balancer les jambes ou s’arrêter à demi-extension en bas.',
      highlightNote: 'Commence chaque traction en abaissant activement les épaules.',
    }
  ),

  chinup_supinated: spec(
    'chinup_supinated',
    false,
    ['pullup_bar'],
    ['lats', 'biceps', 'upper_back', 'core'],
    dynamic4(
      p([170, 86], [170, 98], [184, 104], [184, 68], [186, 34], [170, 146], [174, 172], [176, 190], {
        shoulderL: [156, 104],
        elbowL: [156, 68],
        wristL: [154, 34],
        kneeL: [166, 172],
        ankleL: [164, 190],
      }),
      p([170, 56], [170, 70], [184, 76], [188, 66], [186, 34], [170, 118], [174, 146], [176, 170], {
        shoulderL: [156, 76],
        elbowL: [152, 66],
        wristL: [154, 34],
        kneeL: [166, 146],
        ankleL: [164, 170],
      }),
      p([170, 26], [170, 42], [184, 52], [188, 72], [186, 34], [170, 98], [174, 126], [176, 152], {
        shoulderL: [156, 52],
        elbowL: [152, 72],
        wristL: [154, 34],
        kneeL: [166, 126],
        ankleL: [164, 152],
      }),
      p([170, 62], [170, 74], [184, 80], [188, 66], [186, 34], [170, 124], [174, 152], [176, 176], {
        shoulderL: [156, 80],
        elbowL: [152, 66],
        wristL: [154, 34],
        kneeL: [166, 152],
        ankleL: [164, 176],
      }),
      {
        labels: ['Suspension', 'Tirage', 'Menton haut', 'Descente 3s'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · hollow', 'Expire · coudes bas', 'Menton au-dessus', 'Inspire · contrôle'],
        arrows: [
          undefined,
          { from: [228, 98], to: [228, 46] },
          undefined,
          { from: [228, 48], to: [228, 102] },
        ],
      }
    ),
    {
      kind: 'grip_front',
      variant: 'chinup_supinated',
      title: 'Prise supination (paumes face à toi)',
      goodCue: 'Mains largeur d’épaules, forte participation des biceps et du dorsal.',
      badCue: 'Enrouler les épaules vers l’avant au sommet de la traction.',
      highlightNote: 'Garde les pieds légèrement devant pour éviter de cambrer.',
    }
  ),

  band_pull_apart: spec(
    'band_pull_apart',
    false,
    ['floor', 'band_hands'],
    ['upper_back', 'shoulders'],
    dynamic4(
      p([170, 44], [170, 62], [182, 74], [184, 80], [190, 82], [170, 114], [174, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [156, 80],
        wristL: [150, 82],
        kneeL: [166, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [202, 78], [220, 80], [170, 114], [174, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [138, 78],
        wristL: [120, 80],
        kneeL: [166, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [218, 78], [250, 80], [170, 114], [174, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [122, 78],
        wristL: [90, 80],
        kneeL: [166, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [200, 78], [216, 80], [170, 114], [174, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [140, 78],
        wristL: [124, 80],
        kneeL: [166, 140],
        ankleL: [164, 164],
      }),
      {
        labels: ['Tension', 'Ouverture', 'Poitrine', 'Retour lent'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · côtes basses', 'Expire · écarte', 'Serre omoplates', 'Inspire · freine'],
        arrows: [
          undefined,
          { from: [212, 62], to: [252, 62] },
          undefined,
          { from: [248, 62], to: [212, 62] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'band_ribcage',
      title: 'Ouverture à l’horizontale sans cambrer',
      goodCue: 'Bras quasi tendus à hauteur d’épaules, élastique effleure le sternum.',
      badCue: 'Projeter la poitrine en avant et cambrer les lombaires.',
      highlightNote: 'Rapproche les mains sur l’élastique pour augmenter la résistance.',
    }
  ),

  // =====================================
  // JAMBES & FESSIERS (12 exercices)
  // =====================================
  bodyweight_squat: spec(
    'bodyweight_squat',
    false,
    ['floor'],
    ['quads', 'glutes', 'hamstrings', 'core'],
    dynamic4(SQUAT_STAND, SQUAT_HALF, SQUAT_BOTTOM, SQUAT_HALF, {
      arrows: [
        undefined,
        { from: [214, 62], to: [214, 118] },
        undefined,
        { from: [214, 118], to: [214, 62] },
      ],
      guideLine: ['ankleR', 'hip'],
    }),
    {
      kind: 'front_legs',
      variant: 'squat_knees',
      title: 'Vue face : axe genoux & pointes de pieds',
      goodCue: 'Pieds largeur d’épaules, genoux suivent l’axe des 2e/3e orteils.',
      badCue: 'Genoux qui rentrent vers l’intérieur (valgus) à la remontée.',
      highlightNote: 'Garde les talons collés au sol pendant toute la descente.',
    }
  ),

  tempo_squat: spec(
    'tempo_squat',
    false,
    ['floor'],
    ['quads', 'glutes', 'core'],
    dynamic4(SQUAT_STAND, SQUAT_HALF, SQUAT_BOTTOM, SQUAT_HALF, {
      labels: ['Départ', 'Descente 3s', 'Pause 1s', 'Remontée'],
      durations: [800, 2100, 1000, 800],
      breathLabels: ['Inspire haut', 'Inspire lentement', 'Tension maximale', 'Expire fort'],
      arrows: [
        undefined,
        { from: [214, 62], to: [214, 118] },
        undefined,
        { from: [214, 118], to: [214, 62] },
      ],
      guideLine: ['ankleR', 'hip'],
    }),
    {
      kind: 'front_legs',
      variant: 'squat_knees',
      title: 'Contrôle 3-1-1 sans rebond en bas',
      goodCue: '3 secondes de descente régulière + arrêt figé sans relâcher.',
      badCue: 'Accélérer ou rebondir en bas quand les cuisses brûlent.',
      highlightNote: 'Le tempo lent décuple le stimulus sans aucun poids.',
    }
  ),

  reverse_lunge: spec(
    'reverse_lunge',
    false,
    ['floor'],
    ['quads', 'glutes', 'hamstrings', 'hips'],
    dynamic4(LUNGE_STAND, REV_LUNGE_MID, REV_LUNGE_LOW, REV_LUNGE_MID, {
      labels: ['Debout', 'Pas arrière', 'Fente 90°', 'Retour'],
      arrows: [
        undefined,
        { from: [144, 134], to: [104, 152] },
        undefined,
        { from: [182, 128], to: [182, 82] },
      ],
    }),
    {
      kind: 'front_legs',
      variant: 'lunge_rails',
      title: 'Vue face : pieds sur deux rails parallèles',
      goodCue: 'Écartement largeur de hanches pour une stabilité maximale.',
      badCue: 'Pieds alignés sur une seule ligne (perte d’équilibre).',
      highlightNote: 'Plus doux pour les genoux que la fente avant.',
    }
  ),

  forward_lunge: spec(
    'forward_lunge',
    false,
    ['floor'],
    ['quads', 'glutes', 'calves'],
    dynamic4(LUNGE_STAND, FWD_LUNGE_MID, FWD_LUNGE_LOW, FWD_LUNGE_MID, {
      labels: ['Debout', 'Pas avant', 'Fente 90°', 'Repousse'],
      arrows: [
        undefined,
        { from: [192, 134], to: [226, 154] },
        undefined,
        { from: [216, 140], to: [176, 118] },
      ],
    }),
    {
      kind: 'front_legs',
      variant: 'lunge_rails',
      title: 'Grand pas avant & genou stable',
      goodCue: 'Pose le talon puis tout le pied avant de fléchir à 90°.',
      badCue: 'Pas trop court qui projette le genou trop en avant.',
      highlightNote: 'Garde le buste vertical et les abdos gainés.',
    }
  ),

  bulgarian_split_squat: spec(
    'bulgarian_split_squat',
    false,
    ['floor', 'chair_left'],
    ['quads', 'glutes', 'hamstrings'],
    dynamic4(
      p([180, 48], [176, 66], [174, 76], [178, 102], [182, 116], [168, 110], [188, 136], [190, 164], {
        kneeL: [130, 128],
        ankleL: [98, 104],
      }),
      p([184, 62], [178, 78], [174, 88], [178, 114], [184, 126], [164, 126], [194, 136], [190, 164], {
        kneeL: [130, 142],
        ankleL: [98, 104],
      }),
      p([188, 74], [182, 90], [178, 98], [182, 122], [188, 134], [160, 138], [198, 134], [190, 164], {
        kneeL: [132, 152],
        ankleL: [98, 104],
      }),
      p([184, 60], [178, 76], [174, 86], [178, 112], [184, 124], [164, 124], [194, 136], [190, 164], {
        kneeL: [130, 140],
        ankleL: [98, 104],
      }),
      {
        arrows: [
          undefined,
          { from: [216, 76], to: [216, 122] },
          undefined,
          { from: [216, 122], to: [216, 76] },
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'bulgarian_align',
      title: 'Poids sur la jambe avant (pied arrière support)',
      goodCue: '80 % du poids sur le pied avant ancré, buste légèrement penché.',
      badCue: 'Se tenir trop près de la chaise ou pousser avec le pied arrière.',
      highlightNote: 'Termine toutes les reps d’une jambe puis change.',
    }
  ),

  glute_bridge: spec(
    'glute_bridge',
    false,
    ['floor'],
    ['glutes', 'hamstrings', 'lower_back'],
    dynamic4(BRIDGE_DOWN, BRIDGE_MID, BRIDGE_UP, BRIDGE_MID, {
      labels: ['Allongé', 'Montée', 'Squeeze 2s', 'Descente'],
      breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
      breathLabels: ['Inspire · bassin posé', 'Expire · pousse talons', 'Serre les fessiers', 'Inspire · redescends'],
      arrows: [
        undefined,
        { from: [168, 150], to: [168, 104] },
        undefined,
        { from: [168, 104], to: [168, 150] },
      ],
      guideLine: ['shoulderR', 'hip', 'kneeR'],
    }),
    {
      kind: 'posture_compare',
      variant: 'bridge_arch',
      title: 'Alignement épaules → hanches → genoux',
      goodCue: 'Extension franche des hanches, lombaires neutres.',
      badCue: 'Monter trop haut en cambrant fort le bas du dos.',
      highlightNote: 'Appuie fermement sur les talons pour recruter les fessiers.',
    }
  ),

  single_leg_glute_bridge: spec(
    'single_leg_glute_bridge',
    false,
    ['floor'],
    ['glutes', 'hamstrings', 'core'],
    dynamic4(
      p([82, 152], [98, 156], [110, 158], [142, 162], [176, 163], [168, 160], [208, 126], [232, 164], {
        kneeL: [204, 124],
        ankleL: [242, 100],
      }),
      p([82, 152], [98, 155], [110, 157], [142, 162], [176, 163], [168, 134], [210, 118], [232, 164], {
        kneeL: [206, 106],
        ankleL: [244, 78],
      }),
      p([82, 152], [98, 154], [110, 156], [142, 162], [176, 163], [172, 112], [214, 112], [232, 164], {
        kneeL: [210, 88],
        ankleL: [248, 56],
      }),
      p([82, 152], [98, 155], [110, 157], [142, 162], [176, 163], [168, 134], [210, 118], [232, 164], {
        kneeL: [206, 106],
        ankleL: [244, 78],
      }),
      {
        labels: ['1 jambe haute', 'Poussée', 'Hanches à plat', 'Contrôle'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · prêt', 'Expire · monte', 'Bassin horizontal', 'Inspire · redescends'],
        arrows: [
          undefined,
          { from: [162, 148], to: [162, 104] },
          undefined,
          { from: [162, 104], to: [162, 148] },
        ],
        guideLine: ['shoulderR', 'hip', 'kneeR'],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'single_bridge_level',
      title: 'Bassin parfaitement horizontal',
      goodCue: 'Les deux hanches montent et restent strictement au même niveau.',
      badCue: 'Laisser tomber la hanche du côté de la jambe levée.',
      highlightNote: 'Fais le même nombre de répétitions de chaque côté.',
    }
  ),

  wall_sit: spec(
    'wall_sit',
    true,
    ['floor', 'wall_left'],
    ['quads', 'glutes', 'calves'],
    iso3(
      p([118, 48], [114, 66], [114, 76], [122, 104], [134, 114], [116, 112], [156, 128], [164, 164]),
      p([118, 56], [114, 74], [114, 84], [128, 106], [142, 108], [116, 120], [168, 120], [168, 164]),
      p([118, 56], [114, 74], [114, 84], [128, 108], [142, 110], [116, 120], [168, 120], [168, 164]),
      {
        guideLine: ['hip', 'kneeR', 'ankleR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'wall_sit_90',
      title: 'Double angle 90° & mains libres',
      goodCue: 'Hanches et genoux à 90°, bas du dos collé au mur, mains hors cuisses.',
      badCue: 'Prendre appui avec les mains sur les cuisses.',
      highlightNote: 'Respire lentement pour tenir sans bloquer la cage thoracique.',
    }
  ),

  standing_calf_raise: spec(
    'standing_calf_raise',
    false,
    ['floor', 'wall_right'],
    ['calves', 'ankles'],
    dynamic4(
      p([174, 46], [174, 64], [174, 74], [202, 86], [234, 82], [172, 112], [174, 138], [174, 164]),
      p([174, 38], [174, 56], [174, 66], [202, 80], [234, 78], [172, 104], [174, 132], [178, 154]),
      p([174, 30], [174, 48], [174, 58], [202, 74], [234, 74], [172, 96], [174, 124], [180, 146]),
      p([174, 38], [174, 56], [174, 66], [202, 80], [234, 78], [172, 104], [174, 132], [178, 154]),
      {
        labels: ['Pieds à plat', 'Impulsion', 'Pointes 2s', 'Descente 3s'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire bas', 'Expire · monte', 'Contracte mollets', 'Inspire · descends'],
        durations: [800, 900, 1100, 1600],
        arrows: [
          undefined,
          { from: [204, 160], to: [204, 132] },
          undefined,
          { from: [204, 132], to: [204, 160] },
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'calf_axis',
      title: 'Poussée sur le gros et 2e orteil',
      goodCue: 'Chevilles droites, poids centré sur l’avant-pied intérieur.',
      badCue: 'Rebondir vite ou basculer vers le petit orteil.',
      highlightNote: 'La main au mur sert uniquement à l’équilibre.',
    }
  ),

  assisted_pistol_squat: spec(
    'assisted_pistol_squat',
    false,
    ['floor', 'wall_right'],
    ['quads', 'glutes', 'core', 'ankles'],
    dynamic4(
      p([174, 48], [172, 66], [170, 76], [202, 84], [236, 82], [166, 112], [170, 138], [168, 164], {
        kneeL: [194, 118],
        ankleL: [218, 128],
      }),
      p([174, 68], [170, 84], [166, 94], [200, 94], [236, 86], [148, 126], [182, 136], [168, 164], {
        kneeL: [194, 128],
        ankleL: [228, 130],
      }),
      p([172, 86], [166, 102], [162, 110], [198, 102], [236, 92], [134, 144], [188, 134], [168, 164], {
        kneeL: [188, 140],
        ankleL: [232, 142],
      }),
      p([174, 68], [170, 84], [166, 94], [200, 94], [236, 86], [148, 126], [182, 136], [168, 164], {
        kneeL: [194, 128],
        ankleL: [228, 130],
      }),
      {
        arrows: [
          undefined,
          { from: [148, 86], to: [148, 128] },
          undefined,
          { from: [148, 128], to: [148, 86] },
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'squat_knees',
      title: 'Stabilité unilatérale & assistance minimale',
      goodCue: 'Genou dans l’axe du pied, talon collé, aide légère de la main.',
      badCue: 'Tirer fort avec le bras ou décoller le talon d’appui.',
      highlightNote: 'Garde la jambe libre tendue devant sans poser le talon.',
    }
  ),

  jump_squat: spec(
    'jump_squat',
    false,
    ['floor'],
    ['quads', 'glutes', 'calves'],
    dynamic4(
      SQUAT_HALF,
      SQUAT_BOTTOM,
      p([170, 22], [170, 40], [170, 50], [156, 36], [144, 24], [168, 88], [170, 116], [170, 140]),
      SQUAT_HALF,
      {
        labels: ['Chargement', 'Demi-squat', 'Impulsion air', 'Réception douce'],
        breaths: ['inhale', 'inhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · prépare', 'Inspire · charge', 'Expire fort !', 'Amortis souple'],
        durations: [600, 650, 750, 750],
        arrows: [
          undefined,
          { from: [220, 70], to: [220, 116] },
          { from: [220, 132], to: [220, 34] },
          { from: [220, 54], to: [220, 108] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'jump_landing',
      title: 'Réception silencieuse et amortie',
      goodCue: 'Avant-pied puis talon en fléchissant immédiatement les genoux.',
      badCue: 'Atterrir jambes tendues (choc dans les genoux et lombaires).',
      highlightNote: 'Exercice sonore : désactivé automatiquement en Mode Silencieux.',
    }
  ),

  jump_lunge: spec(
    'jump_lunge',
    false,
    ['floor'],
    ['quads', 'glutes', 'calves'],
    dynamic4(
      REV_LUNGE_LOW,
      p([174, 34], [172, 52], [170, 62], [190, 48], [206, 36], [168, 100], [184, 128], [176, 150], {
        kneeL: [152, 126],
        ankleL: [132, 146],
      }),
      p([176, 66], [172, 82], [170, 92], [172, 116], [180, 124], [166, 132], [136, 158], [102, 160], {
        kneeL: [206, 132],
        ankleL: [206, 164],
      }),
      p([172, 54], [170, 72], [168, 82], [168, 108], [176, 116], [166, 120], [196, 136], [198, 164], {
        kneeL: [132, 142],
        ankleL: [104, 160],
      }),
      {
        labels: ['Fente basse', 'Saut inverse', 'Réception', 'Transition'],
        breaths: ['inhale', 'exhale', 'inhale', 'steady'],
        breathLabels: ['Inspire · prêt', 'Expire · décolle !', 'Amortis souple', 'Stabilise'],
        durations: [650, 700, 750, 600],
        arrows: [
          undefined,
          { from: [170, 118], to: [170, 32] },
          undefined,
          undefined,
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'lunge_rails',
      title: 'Alternance aérienne dans l’axe',
      goodCue: 'Garde les pieds écartés largeur de hanches à chaque réception.',
      badCue: 'Genou qui rentre ou tape violemment au sol.',
      highlightNote: 'Exercice explosif avec impact (non silencieux).',
    }
  ),

  // =====================================
  // ABDOS, GAINAGE & CARDIO (11 exercices)
  // =====================================
  forearm_plank: spec(
    'forearm_plank',
    true,
    ['floor'],
    ['core', 'shoulders', 'glutes'],
    iso3(
      p([250, 122], [234, 124], [220, 126], [220, 160], [250, 162], [148, 138], [108, 148], [68, 162]),
      p([250, 118], [234, 120], [220, 122], [220, 160], [250, 162], [148, 134], [108, 147], [68, 162]),
      p([250, 120], [234, 122], [220, 124], [220, 160], [250, 162], [148, 136], [108, 148], [68, 162]),
      {
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'plank_line',
      title: 'Planche alignée vs dos creusé',
      goodCue: 'Rétroversion légère du bassin, fessiers et abdos verrouillés.',
      badCue: 'Lombaires qui creusent vers le sol ou fesses trop hautes.',
      highlightNote: 'Repousse le sol avec les avant-bras pour engager le haut du dos.',
    }
  ),

  side_plank: spec(
    'side_plank',
    true,
    ['floor'],
    ['obliques', 'core', 'shoulders', 'glutes'],
    iso3(
      p([236, 98], [224, 108], [216, 114], [216, 160], [244, 162], [148, 138], [112, 150], [74, 162], {
        shoulderL: [216, 100],
        elbowL: [216, 72],
        wristL: [216, 48],
      }),
      p([236, 90], [224, 100], [216, 106], [216, 160], [244, 162], [148, 128], [112, 144], [74, 162], {
        shoulderL: [216, 92],
        elbowL: [216, 66],
        wristL: [216, 40],
      }),
      p([236, 92], [224, 102], [216, 108], [216, 160], [244, 162], [148, 131], [112, 146], [74, 162], {
        shoulderL: [216, 94],
        elbowL: [216, 68],
        wristL: [216, 42],
      }),
      {
        guideLine: ['ankleR', 'hip', 'shoulderR'],
        arrow: { from: [148, 156], to: [148, 126] },
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'side_plank_hip',
      title: 'Hanches hautes sans affaisser la taille',
      goodCue: 'Ligne droite chevilles–bassin–tête, coude sous l’épaule.',
      badCue: 'Hanche qui s’effondre vers le sol ou épaule qui remonte.',
      highlightNote: 'Partage le temps équitablement entre le côté droit et gauche.',
    }
  ),

  dead_bug: spec(
    'dead_bug',
    false,
    ['floor'],
    ['core', 'hips'],
    dynamic4(
      p([86, 152], [102, 156], [114, 156], [114, 124], [114, 92], [188, 156], [190, 114], [226, 114], {
        elbowL: [110, 124],
        wristL: [110, 94],
        kneeL: [184, 114],
        ankleL: [220, 114],
      }),
      p([86, 152], [102, 156], [114, 156], [88, 134], [62, 122], [188, 156], [218, 130], [248, 130], {
        elbowL: [114, 124],
        wristL: [114, 92],
        kneeL: [190, 114],
        ankleL: [226, 114],
      }),
      p([86, 152], [102, 156], [114, 156], [70, 148], [38, 148], [188, 156], [234, 148], [280, 146], {
        elbowL: [114, 124],
        wristL: [114, 92],
        kneeL: [190, 114],
        ankleL: [226, 114],
      }),
      p([86, 152], [102, 156], [114, 156], [90, 134], [66, 122], [188, 156], [216, 130], [246, 130], {
        elbowL: [114, 124],
        wristL: [114, 92],
        kneeL: [190, 114],
        ankleL: [226, 114],
      }),
      {
        labels: ['90° / 90°', 'Extension', 'Bas dos collé', 'Retour centre'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · prêt', 'Expire · allonge', 'Lombaires plaquées', 'Inspire · reviens'],
        arrows: [
          undefined,
          { from: [232, 122], to: [278, 142] },
          undefined,
          { from: [274, 140], to: [226, 120] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'deadbug_back',
      title: 'Zéro jour sous le bas du dos',
      goodCue: 'Lombaires écrasées au sol pendant toute l’extension.',
      badCue: 'Dos qui se creuse dès que la jambe s’abaisse trop loin.',
      highlightNote: 'Réduis l’amplitude si tu sens le bas du dos décoller.',
    }
  ),

  hollow_body_hold: spec(
    'hollow_body_hold',
    true,
    ['floor'],
    ['core', 'quads', 'hips'],
    iso3(
      p([92, 146], [108, 152], [122, 154], [84, 132], [50, 118], [182, 158], [220, 138], [256, 118]),
      p([94, 132], [108, 144], [122, 148], [84, 120], [52, 102], [182, 158], [222, 134], [262, 110]),
      p([94, 136], [108, 146], [122, 150], [84, 124], [52, 106], [182, 158], [222, 138], [262, 116]),
      {
        guideLine: ['shoulderR', 'hip', 'ankleR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'deadbug_back',
      title: 'Forme de « banane » dos plaqué',
      goodCue: 'Omoplates décollées, lombaires fermement collées au tapis.',
      badCue: 'Creuser le bas du dos (signe de fatigue : plie les genoux).',
      highlightNote: 'Respire par le haut de la cage thoracique sans relâcher le ventre.',
    }
  ),

  leg_raises: spec(
    'leg_raises',
    false,
    ['floor'],
    ['core', 'hips'],
    dynamic4(
      p([86, 152], [102, 156], [116, 158], [148, 162], [180, 163], [184, 158], [186, 116], [188, 74]),
      p([86, 152], [102, 156], [116, 158], [148, 162], [180, 163], [184, 158], [218, 130], [252, 104]),
      p([86, 152], [102, 156], [116, 158], [148, 162], [180, 163], [184, 158], [228, 152], [272, 146]),
      p([86, 152], [102, 156], [116, 158], [148, 162], [180, 163], [184, 158], [218, 128], [250, 98]),
      {
        labels: ['Jambes 90°', 'Descente 3s', 'Arrêt contrôle', 'Remontée'],
        breaths: ['steady', 'inhale', 'inhale', 'exhale'],
        breathLabels: ['Dos plaqué', 'Inspire · descends', 'Avant de cambrer', 'Expire · monte'],
        durations: [800, 1600, 750, 1000],
        arrows: [
          undefined,
          { from: [216, 74], to: [256, 124] },
          undefined,
          { from: [258, 126], to: [214, 74] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'deadbug_back',
      title: 'Stoppe dès que les lombaires se décollent',
      goodCue: 'Descente lente contrôlée sans jamais cambrer.',
      badCue: 'Laisser les talons tomber et claquer au sol avec élan.',
      highlightNote: 'Fléchis légèrement les genoux si besoin pour garder le dos collé.',
    }
  ),

  bird_dog: spec(
    'bird_dog',
    false,
    ['floor'],
    ['core', 'lower_back', 'glutes', 'shoulders'],
    dynamic4(
      p([218, 102], [206, 110], [194, 114], [194, 138], [194, 162], [128, 114], [128, 138], [128, 162]),
      p([218, 102], [206, 110], [194, 114], [224, 110], [254, 110], [128, 114], [96, 118], [66, 122], {
        elbowL: [194, 138],
        wristL: [194, 162],
        kneeL: [128, 138],
        ankleL: [128, 162],
      }),
      p([218, 102], [206, 110], [194, 114], [234, 108], [272, 108], [128, 114], [88, 112], [50, 110], {
        elbowL: [194, 138],
        wristL: [194, 162],
        kneeL: [128, 138],
        ankleL: [128, 162],
      }),
      p([218, 102], [206, 110], [194, 114], [220, 114], [244, 120], [128, 114], [100, 122], [76, 130], {
        elbowL: [194, 138],
        wristL: [194, 162],
        kneeL: [128, 138],
        ankleL: [128, 162],
      }),
      {
        labels: ['Quatre pattes', 'Allongement', 'Ligne droite', 'Retour'],
        breaths: ['inhale', 'exhale', 'steady', 'inhale'],
        breathLabels: ['Inspire · bassin stable', 'Expire · allonge', 'Tiens 2s horizontal', 'Inspire · reviens'],
        arrows: [
          undefined,
          { from: [242, 92], to: [278, 92] },
          undefined,
          undefined,
        ],
        guideLine: ['ankleR', 'hip', 'wristR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'birddog_hip',
      title: 'Bassin plat comme un plateau',
      goodCue: 'Talon poussé loin derrière sans ouvrir la hanche sur le côté.',
      badCue: 'Lever la jambe trop haut en creusant le bas du dos.',
      highlightNote: 'Garde le regard vers le sol pour préserver la nuque.',
    }
  ),

  slow_mountain_climber: spec(
    'slow_mountain_climber',
    false,
    ['floor'],
    ['core', 'hips', 'shoulders'],
    dynamic4(
      PUSHUP_TOP,
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 122], [156, 144], [134, 158], {
        kneeL: [108, 142],
        ankleL: [68, 162],
      }),
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 120], [186, 136], [166, 152], {
        kneeL: [108, 142],
        ankleL: [68, 162],
      }),
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 122], [152, 144], [128, 158], {
        kneeL: [108, 142],
        ankleL: [68, 162],
      }),
      {
        labels: ['Planche haute', 'Montée lente', 'Genou poitrine', 'Pose douce'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · stable', 'Expire · tire genou', 'Contracte abdos', 'Inspire · repose'],
        durations: [900, 1100, 850, 950],
        arrows: [
          undefined,
          { from: [120, 140], to: [184, 128] },
          undefined,
          { from: [182, 134], to: [118, 144] },
        ],
        guideLine: ['ankleL', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'plank_line',
      title: 'Zéro rebond • Bassin bas et stable',
      goodCue: 'Épaules fixes au-dessus des poignets, pied posé sans bruit.',
      badCue: 'Fesses qui montent en pyramide à chaque répétition.',
      highlightNote: 'Version 100 % silencieuse pour protéger les voisins.',
    }
  ),

  fast_mountain_climber: spec(
    'fast_mountain_climber',
    false,
    ['floor'],
    ['core', 'hips', 'shoulders', 'quads'],
    dynamic4(
      PUSHUP_TOP,
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 120], [186, 136], [166, 152], {
        kneeL: [108, 142],
        ankleL: [68, 162],
      }),
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 120], [108, 142], [68, 162], {
        kneeL: [186, 136],
        ankleL: [166, 152],
      }),
      p([250, 84], [232, 92], [218, 98], [220, 130], [222, 162], [148, 120], [186, 136], [166, 152], {
        kneeL: [108, 142],
        ankleL: [68, 162],
      }),
      {
        labels: ['Planche', 'Genou droit', 'Genou gauche', 'Cadence'],
        breaths: ['steady', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Rythme fluide', 'Expire !', 'Expire !', 'Inspire court'],
        durations: [450, 450, 450, 450],
        arrows: [
          undefined,
          { from: [120, 140], to: [186, 126] },
          { from: [186, 126], to: [120, 140] },
          undefined,
        ],
        guideLine: ['ankleR', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'plank_line',
      title: 'Épaules avancées au-dessus des mains',
      goodCue: 'Mouvement rapide des jambes sous un buste immobile.',
      badCue: 'Reculer les épaules et bloquer sa respiration.',
      highlightNote: 'Cardio dynamique avec impact léger.',
    }
  ),

  tucked_l_sit: spec(
    'tucked_l_sit',
    true,
    ['floor'],
    ['core', 'hips', 'triceps', 'shoulders'],
    iso3(
      p([146, 70], [146, 88], [146, 98], [146, 130], [146, 162], [146, 148], [184, 142], [198, 164]),
      p([146, 56], [146, 74], [146, 84], [146, 124], [146, 162], [146, 128], [186, 118], [194, 140]),
      p([146, 58], [146, 76], [146, 86], [146, 124], [146, 162], [146, 130], [186, 120], [194, 142]),
      {
        arrow: { from: [126, 152], to: [126, 118] },
        guideLine: ['wristR', 'elbowR', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'lsit_shoulders',
      title: 'Dépression des épaules & bras verrouillés',
      goodCue: 'Bras tendus, épaules repoussées loin des oreilles, fesses décollées.',
      badCue: 'Épaules haussées et coudes fléchis.',
      highlightNote: '100 % au sol sans matériel : appuie fort dans les paumes.',
    }
  ),

  silent_burpee: spec(
    'silent_burpee',
    false,
    ['floor'],
    ['quads', 'core', 'shoulders', 'chest'],
    dynamic4(
      SQUAT_STAND,
      p([198, 108], [186, 118], [176, 122], [196, 144], [216, 162], [134, 140], [164, 138], [132, 164]),
      PUSHUP_TOP,
      p([170, 32], [170, 50], [170, 60], [170, 38], [170, 18], [168, 100], [170, 128], [174, 150]),
      {
        labels: ['Debout', 'Mains au sol', 'Planche (pas)', 'Grandis-toi'],
        breaths: ['inhale', 'inhale', 'exhale', 'exhale'],
        breathLabels: ['Inspire', 'Pose sans bruit', 'Recule 1 pied puis 2', 'Expire · pointes'],
        durations: [800, 900, 1100, 900],
        arrows: [
          undefined,
          { from: [216, 98], to: [216, 150] },
          { from: [128, 122], to: [72, 150] },
          { from: [198, 110], to: [198, 36] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'plank_line',
      title: 'Zéro saut, 100 % fluide et gainé',
      goodCue: 'Recule un pied après l’autre en planche gainée sans creuser le dos.',
      badCue: 'Laisser tomber les hanches en arrivant en planche.',
      highlightNote: 'Monte sur la pointe des pieds en haut à la place du saut.',
    }
  ),

  jumping_jacks: spec(
    'jumping_jacks',
    false,
    ['floor'],
    ['calves', 'shoulders', 'quads'],
    dynamic4(
      p([170, 44], [170, 62], [182, 74], [184, 102], [186, 124], [170, 112], [174, 138], [174, 164], {
        shoulderL: [158, 74],
        elbowL: [156, 102],
        wristL: [154, 124],
        kneeL: [166, 138],
        ankleL: [166, 164],
      }),
      p([170, 40], [170, 58], [182, 70], [204, 62], [224, 52], [170, 108], [184, 136], [194, 162], {
        shoulderL: [158, 70],
        elbowL: [136, 62],
        wristL: [116, 52],
        kneeL: [156, 136],
        ankleL: [146, 162],
      }),
      p([170, 36], [170, 54], [182, 66], [200, 44], [184, 18], [170, 104], [194, 134], [212, 164], {
        shoulderL: [158, 66],
        elbowL: [140, 44],
        wristL: [156, 18],
        kneeL: [146, 134],
        ankleL: [128, 164],
      }),
      p([170, 40], [170, 58], [182, 70], [204, 62], [224, 52], [170, 108], [184, 136], [194, 162], {
        shoulderL: [158, 70],
        elbowL: [136, 62],
        wristL: [116, 52],
        kneeL: [156, 136],
        ankleL: [146, 162],
      }),
      {
        labels: ['Pieds joints', 'Ouverture', 'Étoile haute', 'Retour'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire', 'Expire · ouvre', 'Léger sur appuis', 'Inspire · ferme'],
        durations: [450, 450, 450, 450],
        arrows: [
          undefined,
          { from: [212, 92], to: [212, 34] },
          undefined,
          { from: [212, 36], to: [212, 96] },
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'jj_soft',
      title: 'Appuis légers & genoux souples',
      goodCue: 'Atterris souplement sur l’avant-pied, rythme respiratoire régulier.',
      badCue: 'Atterrir à plat sur les talons avec les genoux bloqués.',
      highlightNote: 'Exercice sonore : remplacé automatiquement en Mode Silencieux.',
    }
  ),

  // =====================================
  // MOBILITÉ, ÉCHAUFFEMENT & RETOUR AU CALME (10 exercices)
  // =====================================
  joint_circles: spec(
    'joint_circles',
    false,
    ['floor'],
    ['shoulders', 'hips', 'ankles', 'wrists'],
    dynamic4(
      p([170, 44], [170, 62], [182, 74], [212, 74], [238, 74], [170, 114], [176, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [128, 74],
        wristL: [102, 74],
        kneeL: [164, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [202, 54], [220, 38], [170, 114], [176, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [138, 54],
        wristL: [120, 38],
        kneeL: [164, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [204, 96], [224, 112], [178, 116], [178, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [136, 96],
        wristL: [116, 112],
        kneeL: [166, 140],
        ankleL: [164, 164],
      }),
      p([170, 44], [170, 62], [182, 74], [212, 74], [238, 74], [164, 116], [176, 140], [176, 164], {
        shoulderL: [158, 74],
        elbowL: [128, 74],
        wristL: [102, 74],
        kneeL: [164, 140],
        ankleL: [164, 164],
      }),
      {
        labels: ['Épaules', 'Cercles haut', 'Hanches', 'Chevilles'],
        breaths: ['inhale', 'exhale', 'inhale', 'exhale'],
        breathLabels: ['Inspire calmement', 'Expire lentement', 'Cercles amples', 'Détends tout'],
        durations: [1100, 1100, 1100, 1100],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'mobility_slow',
      title: 'Amples et lents, zéro douleur',
      goodCue: 'Cercles contrôlés du haut vers le bas du corps.',
      badCue: 'Mouvements brusques ou saccadés.',
      highlightNote: 'Prépare le liquide synovial avant tout effort.',
    }
  ),

  cat_cow: spec(
    'cat_cow',
    false,
    ['floor'],
    ['lower_back', 'upper_back', 'core'],
    dynamic4(
      p([220, 106], [206, 112], [194, 116], [194, 140], [194, 162], [128, 116], [128, 140], [128, 162]),
      p([220, 94], [206, 108], [194, 116], [194, 140], [194, 162], [128, 110], [128, 140], [128, 162]),
      p([214, 122], [202, 108], [192, 102], [194, 134], [194, 162], [128, 100], [128, 136], [128, 162]),
      p([220, 106], [206, 112], [194, 116], [194, 140], [194, 162], [128, 116], [128, 140], [128, 162]),
      {
        labels: ['Neutre', 'Dos creux', 'Dos rond', 'Retour'],
        breaths: ['steady', 'inhale', 'exhale', 'inhale'],
        breathLabels: ['Prêt', 'Inspire · ouvre', 'Expire · arrondis', 'Inspire calme'],
        durations: [800, 1400, 1400, 800],
        arrows: [
          undefined,
          { from: [160, 102], to: [160, 132] },
          { from: [160, 128], to: [160, 86] },
          undefined,
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'cat_cow_spine',
      title: 'Mobilité vertébrale fluide',
      goodCue: 'Synchronise chaque vertèbre avec une respiration lente.',
      badCue: 'Casser la nuque en regardant au plafond.',
      highlightNote: 'Idéal le matin ou après de longues heures assises.',
    }
  ),

  worlds_greatest_stretch: spec(
    'worlds_greatest_stretch',
    false,
    ['floor'],
    ['hips', 'hamstrings', 'upper_back', 'shoulders'],
    dynamic4(
      p([216, 86], [202, 96], [190, 104], [192, 132], [194, 162], [148, 128], [204, 126], [206, 164], {
        kneeL: [110, 144],
        ankleL: [76, 162],
      }),
      p([222, 108], [206, 114], [192, 118], [198, 144], [204, 162], [148, 130], [204, 126], [206, 164], {
        kneeL: [110, 144],
        ankleL: [76, 162],
      }),
      p([204, 78], [194, 92], [186, 102], [196, 66], [204, 34], [148, 128], [204, 126], [206, 164], {
        elbowL: [188, 134],
        wristL: [188, 162],
        kneeL: [110, 144],
        ankleL: [76, 162],
      }),
      p([192, 96], [180, 106], [170, 112], [188, 140], [196, 162], [134, 96], [178, 128], [206, 164], {
        kneeL: [116, 134],
        ankleL: [84, 162],
      }),
      {
        labels: ['Fente basse', 'Coude sol', 'Ouverture ciel', 'Étire ischio'],
        breaths: ['inhale', 'inhale', 'exhale', 'exhale'],
        breathLabels: ['Inspire · ancre', 'Inspire · descends', 'Expire · regarde haut', 'Expire · recule'],
        durations: [1000, 1100, 1300, 1200],
        arrows: [
          undefined,
          { from: [212, 112], to: [212, 148] },
          { from: [214, 126], to: [214, 42] },
          { from: [164, 102], to: [122, 94] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'wgs_open',
      title: 'Regard qui suit la main vers le plafond',
      goodCue: 'Rotation thoracique ample sans laisser le genou avant rentrer.',
      badCue: 'Retenir sa respiration ou cambrer violemment.',
      highlightNote: 'Enchaîne les deux côtés (droite puis gauche).',
    }
  ),

  ankle_wall_mobility: spec(
    'ankle_wall_mobility',
    false,
    ['floor', 'wall_right'],
    ['ankles', 'calves', 'hips'],
    dynamic4(
      p([166, 68], [164, 84], [162, 94], [168, 118], [188, 124], [162, 128], [198, 128], [204, 164], {
        kneeL: [134, 160],
        ankleL: [100, 160],
      }),
      p([180, 68], [176, 84], [172, 94], [184, 118], [204, 124], [174, 126], [226, 128], [204, 164], {
        kneeL: [134, 160],
        ankleL: [100, 160],
      }),
      p([192, 68], [186, 84], [182, 94], [194, 118], [216, 124], [186, 124], [250, 128], [204, 164], {
        kneeL: [134, 160],
        ankleL: [100, 160],
      }),
      p([174, 68], [170, 84], [166, 94], [174, 118], [196, 124], [168, 126], [212, 128], [204, 164], {
        kneeL: [134, 160],
        ankleL: [100, 160],
      }),
      {
        labels: ['Pied ancré', 'Genou avant', 'Touche mur', 'Retour'],
        breaths: ['inhale', 'exhale', 'steady', 'inhale'],
        breathLabels: ['Talon collé', 'Expire · avance', 'Tiens 2s', 'Inspire · recule'],
        arrows: [
          undefined,
          { from: [204, 112], to: [250, 112] },
          undefined,
          { from: [248, 112], to: [204, 112] },
        ],
      }
    ),
    {
      kind: 'front_legs',
      variant: 'ankle_heel',
      title: 'Talon STRICTEMENT collé au sol',
      goodCue: 'Genou avance dans l’axe du 2e orteil vers le mur.',
      badCue: 'Décoller le talon (rapproche les orteils du mur).',
      highlightNote: 'Améliore directement la profondeur de tes squats.',
    }
  ),

  doorway_chest_stretch: spec(
    'doorway_chest_stretch',
    true,
    ['floor', 'doorframe'],
    ['chest', 'shoulders'],
    iso3(
      p([166, 46], [166, 64], [166, 74], [196, 74], [202, 46], [164, 112], [174, 138], [182, 164], {
        kneeL: [152, 138],
        ankleL: [142, 164],
      }),
      p([180, 46], [178, 64], [176, 74], [202, 74], [204, 46], [176, 112], [188, 138], [196, 164], {
        kneeL: [158, 138],
        ankleL: [142, 164],
      }),
      p([180, 46], [178, 64], [176, 74], [202, 74], [204, 46], [176, 112], [188, 138], [196, 164], {
        kneeL: [158, 138],
        ankleL: [142, 164],
      }),
      {
        arrow: { from: [144, 84], to: [194, 84] },
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'chest_ribcage',
      title: 'Ouverture douce sans cambrer le dos',
      goodCue: 'Avant-bras posé à 90°, avance doucement jusqu’à sentir les pecs.',
      badCue: 'Forcer jusqu’au pincement d’épaule ou cambrer fort.',
      highlightNote: 'Parfait pour corriger les épaules enroulées.',
    }
  ),

  hip_flexor_stretch: spec(
    'hip_flexor_stretch',
    true,
    ['floor'],
    ['hips', 'quads'],
    iso3(
      p([164, 52], [162, 70], [160, 80], [166, 108], [174, 120], [156, 118], [198, 126], [204, 164], {
        kneeL: [128, 160],
        ankleL: [92, 160],
      }),
      p([174, 50], [170, 68], [168, 78], [168, 46], [168, 22], [168, 118], [206, 128], [208, 164], {
        kneeL: [128, 160],
        ankleL: [92, 160],
      }),
      p([174, 52], [170, 70], [168, 80], [168, 48], [168, 24], [168, 118], [206, 128], [208, 164], {
        kneeL: [128, 160],
        ankleL: [92, 160],
      }),
      {
        arrow: { from: [144, 118], to: [182, 118] },
        guideLine: ['kneeL', 'hip', 'shoulderR'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'hip_tuck',
      title: 'Rétroversion du bassin + fessier serré',
      goodCue: 'Rentre le coccyx et contracte le fessier arrière pour étirer le psoas.',
      badCue: 'Cambrer fort le bas du dos en avançant trop loin.',
      highlightNote: 'Indispensable si tu passes plus de 6h assis par jour.',
    }
  ),

  hamstring_stretch: spec(
    'hamstring_stretch',
    true,
    ['floor'],
    ['hamstrings', 'calves', 'lower_back'],
    iso3(
      p([118, 66], [116, 84], [116, 94], [142, 118], [172, 134], [114, 158], [176, 158], [238, 154]),
      p([166, 76], [154, 92], [146, 102], [182, 124], [218, 140], [114, 158], [176, 158], [238, 154]),
      p([170, 80], [158, 96], [150, 104], [186, 126], [222, 142], [114, 158], [176, 158], [238, 154]),
      {
        guideLine: ['hip', 'shoulderR', 'head'],
        arrow: { from: [138, 72], to: [186, 96] },
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'hamstring_back',
      title: 'Dos droit vs dos rond',
      goodCue: 'Bascule le bassin depuis les hanches en gardant la poitrine fière.',
      badCue: 'Arrondir fortement le dos pour atteindre les orteils.',
      highlightNote: 'Ramène doucement les orteils vers toi pour étirer aussi le mollet.',
    }
  ),

  open_book: spec(
    'open_book',
    false,
    ['floor'],
    ['upper_back', 'shoulders', 'chest'],
    dynamic4(
      p([94, 128], [110, 132], [122, 136], [164, 140], [204, 140], [178, 146], [218, 134], [240, 162], {
        elbowL: [164, 144],
        wristL: [204, 144],
        kneeL: [216, 138],
        ankleL: [238, 162],
      }),
      p([94, 128], [110, 132], [122, 136], [148, 102], [168, 66], [178, 146], [218, 134], [240, 162], {
        elbowL: [164, 144],
        wristL: [204, 144],
        kneeL: [216, 138],
        ankleL: [238, 162],
      }),
      p([94, 128], [110, 132], [122, 136], [104, 108], [84, 86], [178, 146], [218, 134], [240, 162], {
        elbowL: [164, 144],
        wristL: [204, 144],
        kneeL: [216, 138],
        ankleL: [238, 162],
      }),
      p([94, 128], [110, 132], [122, 136], [148, 102], [168, 66], [178, 146], [218, 134], [240, 162], {
        elbowL: [164, 144],
        wristL: [204, 144],
        kneeL: [216, 138],
        ankleL: [238, 162],
      }),
      {
        labels: ['Fermé', 'Ouverture', 'Bras ouvert', 'Fermeture'],
        breaths: ['inhale', 'exhale', 'exhale', 'inhale'],
        breathLabels: ['Inspire · genoux collés', 'Expire · ouvre livre', 'Relâche l’épaule', 'Inspire · reviens'],
        arrows: [
          undefined,
          { from: [198, 118], to: [120, 68] },
          undefined,
          { from: [118, 70], to: [196, 118] },
        ],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'wgs_open',
      title: 'Genoux collés au sol pendant la rotation',
      goodCue: 'Seul le haut du dos tourne, les genoux restent soudés ensemble.',
      badCue: 'Laisser le genou supérieur se décoller.',
      highlightNote: 'Excellent déblocage thoracique avant les pompes ou la natation.',
    }
  ),

  wrist_prep: spec(
    'wrist_prep',
    true,
    ['floor'],
    ['wrists', 'shoulders'],
    iso3(
      p([218, 102], [206, 110], [194, 114], [194, 138], [194, 162], [128, 114], [128, 138], [128, 162]),
      p([236, 100], [224, 108], [212, 112], [204, 138], [194, 162], [142, 114], [134, 138], [128, 162]),
      p([206, 104], [194, 112], [182, 116], [188, 140], [194, 162], [120, 116], [124, 139], [128, 162]),
      {
        arrow: { from: [176, 86], to: [226, 86] },
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'wrist_lean',
      title: 'Transfert progressif sans pincement',
      goodCue: 'Doigts écartés à plat, bascule douce avant/arrière.',
      badCue: 'Plonger brutalement tout son poids sur les poignets froids.',
      highlightNote: 'Arrête immédiatement dès la moindre gêne aiguë.',
    }
  ),

  child_pose_breathing: spec(
    'child_pose_breathing',
    true,
    ['floor'],
    ['lower_back', 'shoulders', 'hips'],
    iso3(
      p([192, 134], [178, 130], [168, 128], [214, 146], [262, 160], [108, 136], [134, 158], [76, 160]),
      p([196, 148], [180, 140], [166, 132], [218, 150], [268, 160], [104, 142], [134, 158], [76, 160]),
      p([196, 146], [180, 136], [166, 126], [218, 148], [268, 160], [104, 140], [134, 158], [76, 160]),
      {
        labels: ['Installation', 'Inspire 4s (dos)', 'Expire 6s (relâche)'],
        breathLabels: ['Front relâché', 'Gonfle les côtes (4s)', 'Relâche tout (6s)'],
      }
    ),
    {
      kind: 'posture_compare',
      variant: 'child_pose_relax',
      title: 'Respiration calmante 4s / 6s',
      goodCue: 'Épaules fondues, mâchoire détendue, inspiration par le nez dans le dos.',
      badCue: 'Respirer vite par le haut de la poitrine en crispant la nuque.',
      highlightNote: 'Idéal en soirée pour faire redescendre le système nerveux.',
    }
  ),
  ...EQUIPMENT_ANIMATIONS,
};

export function getExerciseAnimation(exerciseId: string): ExerciseAnimationSpec {
  return EXERCISE_ANIMATIONS[exerciseId] ?? EXERCISE_ANIMATIONS.standard_pushup;
}
