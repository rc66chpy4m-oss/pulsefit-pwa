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
  return {
    head,
    neck,
    shoulderL: overrides?.shoulderL ?? [shoulderR[0] - 2, shoulderR[1] - 2],
    shoulderR,
    elbowL: overrides?.elbowL ?? [elbowR[0] - 4, elbowR[1] + 2],
    elbowR,
    wristL: overrides?.wristL ?? [wristR[0] - 4, wristR[1] + 2],
    wristR,
    hip,
    kneeL: overrides?.kneeL ?? [kneeR[0] - 4, kneeR[1] - 1],
    kneeR,
    ankleL: overrides?.ankleL ?? [ankleR[0] - 4, ankleR[1]],
    ankleR,
  };
}

function make4(
  poses: [ArticulatedPose, ArticulatedPose, ArticulatedPose, ArticulatedPose],
  labels: [string, string, string, string],
  breaths: [BreathCue, BreathCue, BreathCue, BreathCue],
  breathLabels: [string, string, string, string],
  opts?: {
    durations?: [number, number, number, number];
    guideLine?: [keyof ArticulatedPose, keyof ArticulatedPose, (keyof ArticulatedPose)?];
    arrow?: { from: Vec2; to: Vec2 };
  }
): AnimationPhase[] {
  const durs = opts?.durations ?? [850, 1100, 900, 1050];
  const efforts = [0.28, 0.65, 0.95, 0.78];
  return [0, 1, 2, 3].map((i) => ({
    id: `p${i + 1}`,
    shortLabel: labels[i],
    breath: breaths[i],
    breathLabel: breathLabels[i],
    durationMs: durs[i],
    effortIntensity: efforts[i],
    pose: poses[i],
    arrow: i === 1 ? opts?.arrow : undefined,
    guideLine: opts?.guideLine,
  }));
}

interface BuildInput {
  id: string;
  iso?: boolean;
  props: SceneProp[];
  primary: MuscleZone[];
  secondary: MuscleZone[];
  front: FrontAnimVariant;
  third: ThirdAngleMode;
  fault: FaultAnimType;
  faultJoint: keyof ArticulatedPose;
  angleJoint?: 'elbow' | 'knee' | 'hip';
  poses: [ArticulatedPose, ArticulatedPose, ArticulatedPose, ArticulatedPose];
  labels?: [string, string, string, string];
  breaths?: [BreathCue, BreathCue, BreathCue, BreathCue];
  breathLabels?: [string, string, string, string];
  guideLine?: [keyof ArticulatedPose, keyof ArticulatedPose, (keyof ArticulatedPose)?];
  arrow?: { from: Vec2; to: Vec2 };
  detail: DetailViewSpec;
}

function buildSpec(b: BuildInput): ExerciseAnimationSpec {
  return {
    exerciseId: b.id,
    isIsometric: Boolean(b.iso),
    props: b.props,
    activeMuscles: b.primary,
    secondaryMuscles: b.secondary,
    frontVariant: b.front,
    thirdViewMode: b.third,
    faultType: b.fault,
    faultJoint: b.faultJoint,
    angleJoint: b.angleJoint,
    phases: make4(
      b.poses,
      b.labels ?? (b.iso ? ['Installation', 'Tension', 'Maintien', 'Respiration'] : ['Départ', 'Descente', 'Point clé', 'Retour']),
      b.breaths ?? (b.iso ? ['steady', 'inhale', 'steady', 'exhale'] : ['steady', 'inhale', 'exhale', 'inhale']),
      b.breathLabels ?? (b.iso ? ['Place appuis', 'Inspire · gaine', 'Respire fluide', 'Expire doux'] : ['Prêt gainé', 'Inspire · contrôle', 'Expire · effort', 'Inspire · retour']),
      { guideLine: b.guideLine, arrow: b.arrow }
    ),
    detailView: b.detail,
  };
}

// Reusable pose archetypes for equipment exercises
const PULL_LOW = p([170, 88], [170, 100], [186, 106], [194, 68], [196, 34], [170, 146], [174, 170], [176, 188], {
  shoulderL: [154, 106], elbowL: [146, 68], wristL: [144, 34], kneeL: [166, 170], ankleL: [164, 188],
});
const PULL_MID = p([170, 58], [170, 72], [186, 78], [202, 66], [196, 34], [170, 120], [174, 146], [176, 170], {
  shoulderL: [154, 78], elbowL: [138, 66], wristL: [144, 34], kneeL: [166, 146], ankleL: [164, 170],
});
const PULL_HIGH = p([170, 26], [170, 42], [186, 52], [200, 68], [196, 34], [170, 98], [174, 126], [176, 152], {
  shoulderL: [154, 52], elbowL: [140, 68], wristL: [144, 34], kneeL: [166, 126], ankleL: [164, 152],
});

const PULL_WIDE_LOW = p([170, 88], [170, 100], [188, 106], [206, 68], [216, 34], [170, 146], [174, 170], [176, 188], {
  shoulderL: [152, 106], elbowL: [134, 68], wristL: [124, 34], kneeL: [166, 170], ankleL: [164, 188],
});
const PULL_WIDE_HIGH = p([170, 26], [170, 42], [188, 52], [214, 68], [216, 34], [170, 98], [174, 126], [176, 152], {
  shoulderL: [152, 52], elbowL: [126, 68], wristL: [124, 34], kneeL: [166, 126], ankleL: [164, 152],
});

const DIPS_TOP = p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 114], [174, 138], [168, 156]);
const DIPS_MID = p([174, 58], [172, 74], [170, 84], [156, 92], [170, 98], [166, 126], [174, 144], [168, 160]);
const DIPS_LOW = p([178, 70], [174, 86], [172, 94], [144, 96], [170, 98], [164, 136], [172, 150], [164, 162]);

const RING_DIPS_TOP = p([170, 42], [170, 60], [170, 70], [170, 84], [170, 98], [168, 114], [172, 138], [168, 156]);
const RING_DIPS_LOW = p([178, 70], [174, 86], [172, 94], [146, 96], [170, 98], [164, 136], [172, 150], [164, 162]);

const BENCH_TOP = p([100, 102], [116, 108], [130, 110], [130, 80], [130, 52], [186, 112], [220, 128], [224, 164]);
const BENCH_MID = p([100, 102], [116, 108], [130, 110], [128, 98], [130, 72], [186, 112], [220, 128], [224, 164]);
const BENCH_LOW = p([100, 102], [116, 108], [130, 110], [126, 118], [130, 92], [186, 112], [220, 128], [224, 164]);

const OHP_LOW = p([170, 44], [170, 62], [170, 72], [186, 86], [176, 62], [168, 114], [172, 140], [172, 164]);
const OHP_MID = p([170, 44], [170, 62], [170, 72], [178, 62], [174, 42], [168, 114], [172, 140], [172, 164]);
const OHP_HIGH = p([170, 44], [170, 62], [170, 72], [172, 46], [172, 22], [168, 114], [172, 140], [172, 164]);

const ROW_START = p([210, 68], [198, 82], [188, 90], [188, 116], [188, 140], [146, 110], [164, 138], [166, 164]);
const ROW_MID = p([210, 68], [198, 82], [188, 90], [174, 108], [180, 122], [146, 110], [164, 138], [166, 164]);
const ROW_HIGH = p([210, 68], [198, 82], [188, 90], [162, 92], [172, 106], [146, 110], [164, 138], [166, 164]);

const CURL_LOW = p([170, 44], [170, 62], [170, 72], [172, 102], [176, 128], [168, 114], [172, 140], [172, 164]);
const CURL_MID = p([170, 44], [170, 62], [170, 72], [174, 100], [198, 98], [168, 114], [172, 140], [172, 164]);
const CURL_HIGH = p([170, 44], [170, 62], [170, 72], [176, 98], [188, 72], [168, 114], [172, 140], [172, 164]);

const SQ_TOP = p([170, 44], [170, 62], [170, 72], [186, 86], [198, 82], [166, 112], [170, 138], [168, 164]);
const SQ_MID = p([180, 62], [174, 78], [170, 86], [190, 96], [202, 92], [146, 124], [182, 138], [168, 164]);
const SQ_LOW = p([188, 74], [180, 90], [176, 98], [196, 108], [208, 102], [136, 136], [190, 134], [168, 164]);

const HINGE_TOP = p([170, 44], [170, 62], [170, 72], [176, 100], [182, 124], [168, 112], [172, 138], [170, 164]);
const HINGE_MID = p([196, 62], [186, 76], [178, 84], [182, 110], [188, 134], [146, 110], [168, 138], [170, 164]);
const HINGE_LOW = p([224, 82], [210, 90], [196, 96], [198, 124], [200, 148], [132, 108], [166, 138], [170, 164]);

const RING_ROW_LOW = p([112, 118], [128, 124], [140, 128], [156, 96], [172, 68], [196, 146], [232, 154], [268, 162]);
const RING_ROW_MID = p([126, 98], [140, 104], [150, 108], [150, 88], [172, 68], [198, 136], [232, 148], [268, 162]);
const RING_ROW_HIGH = p([140, 82], [152, 88], [162, 92], [142, 88], [172, 68], [200, 124], [232, 142], [268, 162]);

const HANG_LOW = p([170, 84], [170, 96], [182, 102], [182, 68], [182, 34], [170, 138], [174, 164], [176, 186], {
  shoulderL: [158, 102], elbowL: [158, 68], wristL: [158, 34], kneeL: [166, 164], ankleL: [164, 186],
});
const HANG_KNEE = p([170, 84], [170, 96], [182, 102], [182, 68], [182, 34], [170, 132], [206, 116], [196, 146], {
  shoulderL: [158, 102], elbowL: [158, 68], wristL: [158, 34], kneeL: [202, 116], ankleL: [192, 146],
});
const HANG_LEG = p([170, 84], [170, 96], [182, 102], [182, 68], [182, 34], [170, 132], [210, 126], [248, 122], {
  shoulderL: [158, 102], elbowL: [158, 68], wristL: [158, 34], kneeL: [206, 126], ankleL: [244, 122],
});

const PUSH_TOP = p([252, 82], [234, 90], [220, 96], [222, 130], [222, 162], [148, 120], [108, 141], [68, 162]);
const PUSH_MID = p([256, 106], [238, 114], [224, 120], [206, 141], [222, 162], [148, 135], [108, 148], [68, 162]);
const PUSH_LOW = p([258, 128], [240, 135], [226, 140], [198, 148], [222, 162], [148, 146], [108, 154], [68, 162]);

const BULG_TOP = p([180, 48], [176, 66], [174, 76], [178, 106], [182, 128], [168, 110], [188, 136], [190, 164], {
  kneeL: [130, 128], ankleL: [98, 104],
});
const BULG_LOW = p([188, 74], [182, 90], [178, 98], [182, 126], [186, 148], [160, 138], [198, 134], [190, 164], {
  kneeL: [132, 152], ankleL: [98, 104],
});

const STAND_BAND = p([170, 44], [170, 62], [182, 74], [198, 84], [218, 82], [170, 114], [174, 140], [176, 164], {
  shoulderL: [158, 74], elbowL: [142, 84], wristL: [122, 82], kneeL: [166, 140], ankleL: [164, 164],
});
const STAND_BAND_OPEN = p([170, 44], [170, 62], [182, 74], [212, 72], [238, 66], [170, 114], [174, 140], [176, 164], {
  shoulderL: [158, 74], elbowL: [128, 72], wristL: [102, 66], kneeL: [166, 140], ankleL: [164, 164],
});

const detail = (title: string, goodCue: string, badCue: string, highlightNote: string): DetailViewSpec => ({
  kind: 'posture_compare',
  variant: 'std',
  title,
  goodCue,
  badCue,
  highlightNote,
});

export const EQUIPMENT_ANIMATIONS: Record<string, ExerciseAnimationSpec> = {
  // === BARRE DE TRACTION (11) ===
  neutral_grip_pullup: buildSpec({
    id: 'neutral_grip_pullup', props: ['pullup_bar'], primary: ['lats', 'biceps'], secondary: ['upper_back'],
    front: 'chinup_narrow', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_LOW, PULL_MID, PULL_HIGH, PULL_MID],
    labels: ['Suspension', 'Tirage', 'Menton haut', 'Descente 3s'],
    arrow: { from: [232, 98], to: [232, 44] },
    detail: detail('Prise neutre parallèle', 'Coudes droit vers les côtes, épaules basses.', 'Épaules haussées ou balancement.', 'Prise la plus douce pour les épaules et coudes.'),
  }),
  wide_grip_pullup: buildSpec({
    id: 'wide_grip_pullup', props: ['pullup_bar'], primary: ['lats', 'upper_back'], secondary: ['shoulders', 'biceps'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_WIDE_LOW, PULL_MID, PULL_WIDE_HIGH, PULL_MID],
    labels: ['Prise large', 'Tirage', 'Clavicule barre', 'Descente 3s'],
    arrow: { from: [240, 98], to: [240, 44] },
    detail: detail('Prise large en V', 'Monte la poitrine sans casser la nuque.', 'Casser le cou pour passer le menton.', 'Serre les omoplates vers les poches arrière.'),
  }),
  commando_pullup: buildSpec({
    id: 'commando_pullup', props: ['pullup_bar'], primary: ['lats', 'biceps'], secondary: ['obliques'],
    front: 'chinup_narrow', third: 'three_quarter', fault: 'hip_drop', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [PULL_LOW, PULL_MID, PULL_HIGH, PULL_MID],
    labels: ['Départ alterné', 'Tirage latéral', 'Épaule barre', 'Retour'],
    detail: detail('Alternance droite / gauche', 'Tête passe alternativement de chaque côté.', 'Tirer toujours du même côté.', 'Garde les obliques gainés sans vriller.'),
  }),
  archer_pullup: buildSpec({
    id: 'archer_pullup', props: ['pullup_bar'], primary: ['lats', 'biceps'], secondary: ['upper_back', 'obliques'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_WIDE_LOW, PULL_MID, PULL_WIDE_HIGH, PULL_MID],
    labels: ['Prise large', 'Transfert 1 bras', 'Main porteuse', 'Retour centre'],
    detail: detail('1 bras tire, 1 bras tendu', 'Buste glisse vers la main porteuse.', 'Plier les deux bras symétriquement.', 'Prépare directement la traction 1 bras.'),
  }),
  negative_pullup: buildSpec({
    id: 'negative_pullup', props: ['pullup_bar'], primary: ['lats', 'biceps'], secondary: ['upper_back'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_HIGH, PULL_MID, PULL_LOW, PULL_LOW],
    labels: ['Menton haut', 'Freinage', 'Extension', 'Pause basse'],
    breaths: ['inhale', 'exhale', 'exhale', 'steady'],
    breathLabels: ['Prêt en haut', 'Expire · freine 5s', 'Bras tendus', 'Repose pieds'],
    arrow: { from: [232, 42], to: [232, 98] },
    detail: detail('Excentrique lent 5s', 'Freine surtout la moitié basse.', 'Chuter librement dès le milieu.', 'La méthode la plus rapide vers ta 1re traction.'),
  }),
  scapular_pullup: buildSpec({
    id: 'scapular_pullup', props: ['pullup_bar'], primary: ['upper_back', 'lats'], secondary: ['shoulders'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR',
    poses: [PULL_LOW, PULL_LOW, p([170, 74], [170, 86], [186, 94], [194, 64], [196, 34], [170, 134], [174, 158], [176, 178], { shoulderL: [154, 94], elbowL: [146, 64], wristL: [144, 34], kneeL: [166, 158], ankleL: [164, 178] }), PULL_LOW],
    labels: ['Passive', 'Dépression', 'Squeeze 2s', 'Relâchement'],
    detail: detail('Bras strictement tendus', 'Seules les omoplates montent et descendent.', 'Fléchir les coudes.', 'Débloque une vraie traction propre.'),
  }),
  australian_pullup: buildSpec({
    id: 'australian_pullup', props: ['floor', 'table_over'], primary: ['lats', 'upper_back'], secondary: ['biceps', 'core'],
    front: 'table_row', third: 'three_quarter', fault: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [RING_ROW_LOW, RING_ROW_MID, RING_ROW_HIGH, RING_ROW_MID],
    labels: ['Suspendu', 'Tirage', 'Poitrine barre', 'Descente 3s'],
    guideLine: ['ankleR', 'hip', 'shoulderR'],
    detail: detail('Corps aligné en planche', 'Amène le sternum vers la barre.', 'Coup de bassin pour tricher.', 'Plie les genoux pour ajuster la difficulté.'),
  }),
  muscle_up_bar: buildSpec({
    id: 'muscle_up_bar', props: ['pullup_bar'], primary: ['lats', 'chest', 'triceps'], secondary: ['shoulders', 'core'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_WIDE_LOW, PULL_MID, p([170, 14], [170, 30], [186, 40], [202, 54], [196, 34], [170, 82], [174, 112], [176, 138], { shoulderL: [154, 40], elbowL: [138, 54], wristL: [144, 34], kneeL: [166, 112], ankleL: [164, 138] }), PULL_HIGH],
    labels: ['Suspension', 'Tirage haut', 'Transition', 'Poussée haute'],
    detail: detail('Transition symétrique', 'Tire haut puis bascule les deux poignets ensemble.', 'Monter un coude avant l’autre.', 'Échauffe poignets et épaules avant.'),
  }),
  hanging_knee_raise: buildSpec({
    id: 'hanging_knee_raise', props: ['pullup_bar'], primary: ['core', 'hips'], secondary: ['shoulders'],
    front: 'chinup_narrow', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'hip',
    poses: [HANG_LOW, HANG_KNEE, HANG_KNEE, HANG_LOW],
    labels: ['Suspendu', 'Montée genoux', 'Bassin enroulé', 'Descente 3s'],
    detail: detail('Enroule le bassin', 'Rapproche le pubis du sternum sans élan.', 'Balancer d’avant en arrière.', 'Arrêt complet en bas à chaque rep.'),
  }),
  hanging_leg_raise: buildSpec({
    id: 'hanging_leg_raise', props: ['pullup_bar'], primary: ['core', 'hips'], secondary: ['lats'],
    front: 'chinup_narrow', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'hip',
    poses: [HANG_LOW, HANG_KNEE, HANG_LEG, HANG_KNEE],
    labels: ['Suspendu', 'Montée', 'Jambes 90°+', 'Descente 3s'],
    detail: detail('Jambes tendues strictes', 'Contrôle la descente sans balancer.', 'Plier les genoux par élan.', 'Un des rois du gainage abdominal.'),
  }),
  dead_hang: buildSpec({
    id: 'dead_hang', props: ['pullup_bar'], primary: ['shoulders', 'lats'], secondary: ['upper_back'],
    iso: true, front: 'pullup_wide', third: 'three_quarter', fault: 'head_craning', faultJoint: 'head',
    poses: [HANG_LOW, HANG_LOW, HANG_LOW, HANG_LOW],
    detail: detail('Décompression vertébrale', 'Respire calmement, colonne longue.', 'Crisper la nuque ou lâcher sec.', 'Excellent pour le grip et la santé d’épaule.'),
  }),

  // === DIPS, BARRES PARALLÈLES & ANNEAUX (9) ===
  parallel_bar_dips: buildSpec({
    id: 'parallel_bar_dips', props: ['floor', 'dip_bars'], primary: ['triceps', 'chest'], secondary: ['shoulders', 'core'],
    front: 'dips', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [DIPS_TOP, DIPS_MID, DIPS_LOW, DIPS_MID],
    labels: ['Verrouillé', 'Descente 3s', 'Angle 90°', 'Poussée'],
    arrow: { from: [230, 62], to: [230, 108] },
    detail: detail('Dips barres parallèles', 'Stoppe à 90° aux coudes, épaules basses.', 'Descendre trop bas épaules haussées.', 'Croise les chevilles derrière si besoin.'),
  }),
  chest_lean_dips: buildSpec({
    id: 'chest_lean_dips', props: ['floor', 'dip_bars'], primary: ['chest', 'triceps'], secondary: ['shoulders'],
    front: 'dips', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [p([186, 46], [178, 64], [172, 74], [170, 86], [170, 98], [158, 114], [148, 138], [136, 152]), DIPS_MID, DIPS_LOW, DIPS_MID],
    labels: ['Buste penché', 'Descente 3s', 'Étirement pec', 'Poussée'],
    detail: detail('Inclinaison 25–30°', 'Garde le buste penché pour cibler les pecs.', 'Se redresser brusquement en bas.', 'Mouvement massif pour le bas des pectoraux.'),
  }),
  straight_bar_dips: buildSpec({
    id: 'straight_bar_dips', props: ['floor', 'dip_bars'], primary: ['chest', 'triceps'], secondary: ['core', 'shoulders'],
    front: 'dips', third: 'three_quarter', fault: 'wrist_collapse', faultJoint: 'wristR', angleJoint: 'elbow',
    poses: [DIPS_TOP, DIPS_MID, DIPS_LOW, DIPS_MID],
    labels: ['Appui haut', 'Descente', 'Poitrine barre', 'Extension'],
    detail: detail('Poitrine au-dessus de la barre', 'Orteils légèrement devant (hollow).', 'Poignets cassés en arrière.', 'Étincelle clé pour maîtriser le muscle-up.'),
  }),
  parallel_bar_lsit: buildSpec({
    id: 'parallel_bar_lsit', props: ['floor', 'dip_bars'], primary: ['core', 'hips'], secondary: ['triceps', 'shoulders'],
    iso: true, front: 'l_sit', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'hip',
    poses: [
      p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 112], [208, 112], [244, 112]),
      p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 110], [208, 110], [244, 110]),
      p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 110], [208, 110], [244, 110]),
      p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 112], [208, 112], [244, 112]),
    ],
    detail: detail('Angle 90° strict en L', 'Épaules repoussées loin des oreilles.', 'Genoux pliés / épaules rentrées.', 'Progression royale sur barres parallèles.'),
  }),
  parallel_bar_knee_raise: buildSpec({
    id: 'parallel_bar_knee_raise', props: ['floor', 'dip_bars'], primary: ['core', 'hips'], secondary: ['shoulders', 'triceps'],
    front: 'l_sit', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'hip',
    poses: [DIPS_TOP, p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 112], [204, 112], [198, 138]), p([170, 44], [170, 62], [170, 72], [170, 86], [170, 98], [168, 108], [210, 98], [200, 128]), DIPS_TOP],
    labels: ['Bras tendus', 'Montée', 'Enroule bassin', 'Descente'],
    detail: detail('Bras verrouillés, zéro élan', 'Enroule le bassin vers le nombril.', 'Balancer les jambes d’avant en arrière.', 'Idéal avant le L-Sit aux barres.'),
  }),
  ring_dips: buildSpec({
    id: 'ring_dips', props: ['floor', 'rings'], primary: ['chest', 'triceps'], secondary: ['shoulders', 'core'],
    front: 'dips', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [RING_DIPS_TOP, DIPS_MID, RING_DIPS_LOW, DIPS_MID],
    labels: ['RTO haut', 'Stabilisation', 'Angle 90°', 'Poussée'],
    detail: detail('Anneaux collés aux flancs', 'Sangles stables tout au long de la rep.', 'Anneaux qui tremblent dehors.', 'Maîtrise 3×12 aux barres avant les anneaux.'),
  }),
  ring_row: buildSpec({
    id: 'ring_row', props: ['floor', 'rings'], primary: ['lats', 'upper_back'], secondary: ['biceps', 'core'],
    front: 'table_row', third: 'three_quarter', fault: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [RING_ROW_LOW, RING_ROW_MID, RING_ROW_HIGH, RING_ROW_MID],
    labels: ['Incliné tendu', 'Tirage', 'Omoplates', 'Retour 3s'],
    guideLine: ['ankleR', 'hip', 'shoulderR'],
    detail: detail('Ligne droite talons–épaules', 'Ajuste la difficulté en avançant les pieds.', 'Hanches tombantes vers le sol.', 'Excellent à la maison sur anneaux ou TRX.'),
  }),
  ring_pushup: buildSpec({
    id: 'ring_pushup', props: ['floor', 'rings'], primary: ['chest', 'triceps'], secondary: ['shoulders', 'core'],
    front: 'pushup_std', third: 'top', fault: 'sagging_hips', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [PUSH_TOP, PUSH_MID, PUSH_LOW, PUSH_MID],
    labels: ['Stable haut', 'Descente 3s', 'Amplitude max', 'Squeeze haut'],
    guideLine: ['ankleR', 'hip', 'shoulderR'],
    detail: detail('Instabilité des anneaux', 'Serre les anneaux vers l’intérieur en haut.', 'Creuser le bas du dos.', 'Recrutement pectoral supérieur aux pompes sol.'),
  }),
  ring_face_pull: buildSpec({
    id: 'ring_face_pull', props: ['floor', 'rings'], primary: ['shoulders', 'upper_back'], secondary: ['biceps'],
    front: 'band_pull', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR',
    poses: [RING_ROW_LOW, RING_ROW_MID, RING_ROW_HIGH, RING_ROW_MID],
    labels: ['Bras tendus', 'Tirage front', 'Pouces arrière', 'Retour'],
    detail: detail('Coudes hauts à l’horizontale', 'Vise la hauteur des tempes.', 'Tirer vers le ventre.', 'Top posture et santé des épaules.'),
  }),

  // === HALTÈRES (14) ===
  db_bench_press: buildSpec({
    id: 'db_bench_press', props: ['floor', 'bench', 'dumbbells'], primary: ['chest', 'triceps'], secondary: ['shoulders'],
    front: 'pushup_std', third: 'top', fault: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow',
    poses: [BENCH_TOP, BENCH_MID, BENCH_LOW, BENCH_MID],
    labels: ['Haut stable', 'Descente 3s', 'Poitrine', 'Poussée'],
    detail: detail('Coudes à 45° sur banc', 'Omoplates serrées contre le banc.', 'Écarter les coudes à 90° en T.', 'Meilleure amplitude qu’à la barre.'),
  }),
  db_incline_press: buildSpec({
    id: 'db_incline_press', props: ['floor', 'bench', 'dumbbells'], primary: ['chest', 'shoulders'], secondary: ['triceps'],
    front: 'pushup_std', third: 'three_quarter', fault: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow',
    poses: [BENCH_TOP, BENCH_MID, BENCH_LOW, BENCH_MID],
    labels: ['Banc ~30°', 'Descente 3s', 'Haut pecs', 'Poussée'],
    detail: detail('Angle ~30° optimal', 'Pousse verticalement au-dessus des épaules.', 'Banc trop droit (60°+).', 'Cible idéalement le haut des pectoraux.'),
  }),
  db_floor_press: buildSpec({
    id: 'db_floor_press', props: ['floor', 'dumbbells'], primary: ['chest', 'triceps'], secondary: ['shoulders'],
    front: 'pushup_std', third: 'top', fault: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow',
    poses: [
      p([94, 150], [110, 156], [124, 156], [124, 128], [124, 102], [186, 158], [220, 130], [234, 164]),
      p([94, 150], [110, 156], [124, 156], [124, 146], [124, 120], [186, 158], [220, 130], [234, 164]),
      p([94, 150], [110, 156], [124, 156], [124, 160], [124, 134], [186, 158], [220, 130], [234, 164]),
      p([94, 150], [110, 156], [124, 156], [124, 146], [124, 120], [186, 158], [220, 130], [234, 164]),
    ],
    labels: ['Haut', 'Descente', 'Pause sol 1s', 'Poussée'],
    detail: detail('Sans banc · doux épaules', 'Arrête 1s bras posés sans rebond.', 'Claquer les coudes au sol.', 'Excellente variante maison sans banc.'),
  }),
  db_overhead_press: buildSpec({
    id: 'db_overhead_press', props: ['floor', 'dumbbells'], primary: ['shoulders', 'triceps'], secondary: ['core'],
    front: 'wall_angel', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [OHP_LOW, OHP_MID, OHP_HIGH, OHP_MID],
    labels: ['Rack épaules', 'Poussée', 'Bras hauts', 'Descente 3s'],
    detail: detail('Colonne droite gainée', 'Serre fessiers et abdos pour ne pas cambrer.', 'Cambrure lombaire sous charge.', 'Pousse verticalement près des oreilles.'),
  }),
  db_lateral_raise: buildSpec({
    id: 'db_lateral_raise', props: ['floor', 'dumbbells'], primary: ['shoulders'], secondary: ['upper_back'],
    front: 'jumping_jack', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR',
    poses: [CURL_LOW, p([170, 44], [170, 62], [170, 72], [202, 86], [230, 90], [168, 114], [172, 140], [172, 164]), p([170, 44], [170, 62], [170, 72], [208, 72], [242, 72], [168, 114], [172, 140], [172, 164]), CURL_LOW],
    labels: ['Bras bas', 'Montée', 'Hauteur épaule', 'Descente 3s'],
    detail: detail('Léger et strict', 'Stoppe à hauteur des épaules, zéro élan.', 'Balancer le dos avec trop lourd.', 'Pense à éloigner les haltères des murs.'),
  }),
  db_one_arm_row: buildSpec({
    id: 'db_one_arm_row', props: ['floor', 'dumbbells'], primary: ['lats', 'upper_back'], secondary: ['biceps', 'obliques'],
    front: 'towel_row', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [ROW_START, ROW_MID, ROW_HIGH, ROW_MID],
    labels: ['Bras tendu', 'Tirage hanche', 'Squeeze 1s', 'Descente 3s'],
    detail: detail('Arc vers la poche arrière', 'Garde les épaules parallèles au sol.', 'Tourner le buste pour soulever.', 'Top unilatéral pour équilibrer le dos.'),
  }),
  db_bent_over_row: buildSpec({
    id: 'db_bent_over_row', props: ['floor', 'dumbbells'], primary: ['lats', 'upper_back'], secondary: ['lower_back', 'biceps'],
    front: 'towel_row', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [ROW_START, ROW_MID, ROW_HIGH, ROW_MID],
    labels: ['Dos plat 45°', 'Tirage', 'Squeeze dos', 'Retour lent'],
    guideLine: ['hip', 'shoulderR', 'head'],
    detail: detail('Angle buste fixe', 'Tire les haltères vers le bas des côtes.', 'Dos rond ou se relever.', 'Renforce toute la chaîne postérieure.'),
  }),
  db_bicep_curl: buildSpec({
    id: 'db_bicep_curl', props: ['floor', 'dumbbells'], primary: ['biceps'], secondary: ['shoulders'],
    front: 'mobility_stand', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [CURL_LOW, CURL_MID, CURL_HIGH, CURL_MID],
    labels: ['Bras tendus', 'Flexion', 'Contraction', 'Descente 3s'],
    detail: detail('Coudes collés fixes', 'Zéro élan du bas du dos.', 'Balancer les hanches.', 'La descente lente double l’efficacité.'),
  }),
  db_hammer_curl: buildSpec({
    id: 'db_hammer_curl', props: ['floor', 'dumbbells'], primary: ['biceps', 'shoulders'], secondary: ['upper_back'],
    front: 'mobility_stand', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [CURL_LOW, CURL_MID, CURL_HIGH, CURL_MID],
    labels: ['Prise neutre', 'Montée', 'Pause 1s', 'Descente 3s'],
    detail: detail('Pouces vers le haut', 'Sollicite biceps et avant-bras.', 'Avancer les coudes.', 'Doux pour les poignets sensibles.'),
  }),
  db_overhead_tricep: buildSpec({
    id: 'db_overhead_tricep', props: ['floor', 'dumbbells'], primary: ['triceps'], secondary: ['core'],
    front: 'wall_angel', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [OHP_HIGH, p([170, 44], [170, 62], [170, 72], [168, 44], [150, 56], [168, 114], [172, 140], [172, 164]), p([170, 44], [170, 62], [170, 72], [168, 42], [148, 72], [168, 114], [172, 140], [172, 164]), OHP_HIGH],
    labels: ['Bras hauts', 'Flexion', 'Étirement 1s', 'Extension'],
    detail: detail('Coudes proches tempes', 'Rentre les côtes sans cambrer.', 'Coudes très écartés.', 'Excellente longue portion triceps.'),
  }),
  db_goblet_squat: buildSpec({
    id: 'db_goblet_squat', props: ['floor', 'dumbbells'], primary: ['quads', 'glutes'], secondary: ['core'],
    front: 'squat', third: 'three_quarter', fault: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee',
    poses: [SQ_TOP, SQ_MID, SQ_LOW, SQ_MID],
    labels: ['Haltère sternum', 'Descente 3s', 'Profond', 'Poussée'],
    detail: detail('Haltère collé au torse', 'Genoux alignés sur les orteils.', 'Genoux qui rentrent dedans.', 'Apprend la posture squat parfaite.'),
  }),
  db_rdl: buildSpec({
    id: 'db_rdl', props: ['floor', 'dumbbells'], primary: ['hamstrings', 'glutes'], secondary: ['lower_back'],
    front: 'squat', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'hip',
    poses: [HINGE_TOP, HINGE_MID, HINGE_LOW, HINGE_MID],
    labels: ['Debout', 'Hanches reculent', 'Mi-tibia plat', 'Fessiers haut'],
    guideLine: ['hip', 'shoulderR', 'head'],
    detail: detail('Charnière de hanches pure', 'Haltères rasent les cuisses.', 'Dos arrondi en descendant.', 'Roi des ischio-jambiers et fessiers.'),
  }),
  db_bulgarian_squat: buildSpec({
    id: 'db_bulgarian_squat', props: ['floor', 'chair_left', 'dumbbells'], primary: ['quads', 'glutes'], secondary: ['core'],
    front: 'bulgarian', third: 'three_quarter', fault: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee',
    poses: [BULG_TOP, BULG_TOP, BULG_LOW, BULG_TOP],
    labels: ['Appui avant', 'Descente 3s', 'Parallèle', 'Poussée'],
    detail: detail('80 % poids jambe avant', 'Genou avant stable dans l’axe.', 'Pousser avec la chaise.', 'Construit des cuisses et fessiers massifs.'),
  }),
  db_farmers_walk: buildSpec({
    id: 'db_farmers_walk', props: ['floor', 'dumbbells'], primary: ['core', 'shoulders'], secondary: ['upper_back', 'glutes'],
    iso: true, front: 'mobility_stand', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR',
    poses: [CURL_LOW, CURL_LOW, p([170, 44], [170, 62], [170, 72], [172, 102], [176, 128], [168, 114], [182, 140], [186, 164], { kneeL: [160, 140], ankleL: [154, 164] }), CURL_LOW],
    detail: detail('Posture royale en marchant', 'Épaules basses, buste vertical.', 'Pencher latéralement.', 'Grip d’acier et gainage fonctionnel.'),
  }),

  // === ÉLASTIQUES (6) ===
  band_assisted_pullup: buildSpec({
    id: 'band_assisted_pullup', props: ['pullup_bar', 'band_hands'], primary: ['lats', 'biceps'], secondary: ['upper_back'],
    front: 'pullup_wide', third: 'three_quarter', fault: 'shrugged_shoulders', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [PULL_LOW, PULL_MID, PULL_HIGH, PULL_MID],
    labels: ['Élastique bas', 'Tirage', 'Menton haut', 'Descente 3s'],
    detail: detail('Aide constante contrôlée', 'Contrôle toute la redescente.', 'Se laisser éjecter par l’élastique.', 'Parfait pour passer ses premières tractions.'),
  }),
  band_face_pull: buildSpec({
    id: 'band_face_pull', props: ['floor', 'band_hands'], primary: ['shoulders', 'upper_back'], secondary: ['core'],
    front: 'band_pull', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip',
    poses: [STAND_BAND, STAND_BAND_OPEN, STAND_BAND_OPEN, STAND_BAND],
    labels: ['Bras tendus', 'Tirage tempes', 'Squeeze 2s', 'Retour'],
    detail: detail('Coudes hauts face au visage', 'Pouces vers l’arrière en haut.', 'Cambrer le bas du dos.', 'Bouclier anti-douleur pour les épaules.'),
  }),
  band_seated_row: buildSpec({
    id: 'band_seated_row', props: ['floor', 'towel_feet'], primary: ['lats', 'upper_back'], secondary: ['biceps'],
    front: 'towel_row', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR',
    poses: [
      p([108, 66], [110, 84], [114, 94], [148, 114], [182, 126], [114, 158], [174, 156], [234, 158]),
      p([100, 68], [104, 86], [108, 96], [116, 122], [156, 124], [114, 158], [174, 156], [234, 158]),
      p([96, 68], [100, 86], [104, 96], [88, 124], [134, 124], [114, 158], [174, 156], [234, 158]),
      p([100, 68], [104, 86], [108, 96], [116, 122], [156, 124], [114, 158], [174, 156], [234, 158]),
    ],
    labels: ['Dos droit', 'Tirage', 'Squeeze 1s', 'Retour lent'],
    detail: detail('Colonne neutre assise', 'Tire les coudes vers les hanches.', 'Arrondir le bas du dos.', 'Simple, efficace et doux articulations.'),
  }),
  band_pushup: buildSpec({
    id: 'band_pushup', props: ['floor', 'band_hands'], primary: ['chest', 'triceps'], secondary: ['shoulders', 'core'],
    front: 'pushup_std', third: 'top', fault: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow',
    poses: [PUSH_TOP, PUSH_MID, PUSH_LOW, PUSH_MID],
    labels: ['Tension haute', 'Descente 3s', 'Point bas', 'Poussée'],
    guideLine: ['ankleR', 'hip', 'shoulderR'],
    detail: detail('Résistance progressive', 'Plus dur en haut : pousse fort !', 'Élastique glissant vers le cou.', 'Parfait pour passer un palier aux pompes.'),
  }),
  band_tricep_pushdown: buildSpec({
    id: 'band_tricep_pushdown', props: ['floor', 'band_hands'], primary: ['triceps'], secondary: ['shoulders'],
    front: 'mobility_stand', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'elbow',
    poses: [
      p([170, 44], [170, 62], [170, 72], [174, 100], [198, 92], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [174, 102], [196, 114], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [174, 102], [182, 134], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [174, 100], [198, 92], [168, 114], [172, 140], [172, 164]),
    ],
    labels: ['Coudes 90°', 'Poussée bas', 'Verrou triceps', 'Retour'],
    detail: detail('Coudes soudés aux côtes', 'Seuls les avant-bras bougent.', 'Avancer les coudes.', 'Isolation triceps ultra-sûre.'),
  }),
  band_pallof_press: buildSpec({
    id: 'band_pallof_press', props: ['floor', 'band_hands'], primary: ['obliques', 'core'], secondary: ['glutes', 'shoulders'],
    front: 'band_pull', third: 'three_quarter', fault: 'hip_drop', faultJoint: 'hip',
    poses: [
      p([170, 44], [170, 62], [170, 72], [174, 92], [182, 88], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [192, 86], [212, 84], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [202, 84], [228, 82], [168, 114], [172, 140], [172, 164]),
      p([170, 44], [170, 62], [170, 72], [174, 92], [182, 88], [168, 114], [172, 140], [172, 164]),
    ],
    labels: ['Sternum', 'Extension', 'Résiste 2s', 'Retour'],
    detail: detail('Anti-rotation pure', 'Épaules et hanches restent carrées.', 'Laisser le buste tourner.', 'Le gainage fonctionnel par excellence.'),
  }),

  // === KETTLEBELL & BARRE (6) ===
  kb_swing: buildSpec({
    id: 'kb_swing', props: ['floor', 'kettlebell'], primary: ['glutes', 'hamstrings'], secondary: ['lower_back', 'core'],
    front: 'squat', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'hip',
    poses: [HINGE_LOW, HINGE_MID, p([170, 44], [170, 62], [170, 72], [204, 78], [234, 80], [168, 112], [172, 138], [170, 164]), HINGE_MID],
    labels: ['Charge hanches', 'Claquement', 'Flotte poitrine', 'Retour hinge'],
    detail: detail('Propulsion par les hanches', 'Dos plat et bras souples (corde).', 'Tirer la boule avec les épaules.', 'Cardio et explosivité fessière imbattables.'),
  }),
  kb_goblet_squat: buildSpec({
    id: 'kb_goblet_squat', props: ['floor', 'kettlebell'], primary: ['quads', 'glutes'], secondary: ['core'],
    front: 'squat', third: 'three_quarter', fault: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee',
    poses: [SQ_TOP, SQ_MID, SQ_LOW, SQ_MID],
    labels: ['Rack sternum', 'Descente 3s', 'Profond', 'Poussée'],
    detail: detail('Coudes dedans les genoux', 'Buste fier, talons collés.', 'Laisser la kettlebell tomber.', 'Parfait pour ancrer la profondeur squat.'),
  }),
  kb_clean_press: buildSpec({
    id: 'kb_clean_press', props: ['floor', 'kettlebell'], primary: ['shoulders', 'glutes', 'triceps'], secondary: ['core'],
    front: 'wall_angel', third: 'three_quarter', fault: 'overarch_lower_back', faultJoint: 'hip', angleJoint: 'elbow',
    poses: [HINGE_MID, OHP_LOW, OHP_HIGH, OHP_LOW],
    labels: ['Hinge prêt', 'Rack propre', 'Press haut', 'Retour rack'],
    detail: detail('Clean souple sans choc', 'Presse verticalement au-dessus de l’épaule.', 'Boule qui claque l’avant-bras.', 'Exercice complet puissance + gainage.'),
  }),
  bb_back_squat: buildSpec({
    id: 'bb_back_squat', props: ['floor', 'barbell'], primary: ['quads', 'glutes'], secondary: ['lower_back', 'core'],
    front: 'squat', third: 'three_quarter', fault: 'knee_valgus', faultJoint: 'kneeR', angleJoint: 'knee',
    poses: [SQ_TOP, SQ_MID, SQ_LOW, SQ_MID],
    labels: ['Barre trapèzes', 'Descente 3s', 'Parallèle', 'Poussée'],
    detail: detail('Charge centrée sur le pied', 'Gaine le ventre avant chaque rep.', 'Genoux valgus ou dos rond.', 'Roi du développement des membres inférieurs.'),
  }),
  bb_deadlift: buildSpec({
    id: 'bb_deadlift', props: ['floor', 'barbell'], primary: ['hamstrings', 'glutes', 'lower_back'], secondary: ['upper_back'],
    front: 'squat', third: 'three_quarter', fault: 'rounded_back', faultJoint: 'shoulderR', angleJoint: 'hip',
    poses: [HINGE_LOW, HINGE_MID, HINGE_TOP, HINGE_MID],
    labels: ['Départ sol', 'Pousse jambes', 'Verrouillage', 'Descente plat'],
    guideLine: ['hip', 'shoulderR', 'head'],
    detail: detail('Barre collée aux tibias', 'Dos parfaitement plat du sol en haut.', 'Dos arrondi au décollage.', 'La base absolue de la force globale.'),
  }),
  bb_bench_press: buildSpec({
    id: 'bb_bench_press', props: ['floor', 'bench', 'barbell'], primary: ['chest', 'triceps'], secondary: ['shoulders'],
    front: 'pushup_std', third: 'top', fault: 'elbows_flared_90', faultJoint: 'elbowR', angleJoint: 'elbow',
    poses: [BENCH_TOP, BENCH_MID, BENCH_LOW, BENCH_MID],
    labels: ['Bras tendus', 'Descente 3s', 'Sternum', 'Poussée'],
    detail: detail('Omoplates serrées & pieds ancrés', 'Descente douce au bas des pectoraux.', 'Rebond sur la poitrine.', 'Référence classique de force de poussée.'),
  }),
};
