import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, Wind, X } from 'lucide-react';
import { getExerciseAnimation } from '../data/exerciseAnimations';
import {
  ArticulatedPose,
  BreathCue,
  CameraAngle,
  ExerciseAnimationSpec,
  FaultAnimType,
  MuscleZone,
  SceneProp,
  Vec2,
} from '../types';

interface ExerciseDiagramProps {
  exerciseId: string;
  className?: string;
  compact?: boolean;
  isPlaying?: boolean;
  speed?: 0.5 | 1 | 1.5;
  angle?: CameraAngle;
  showGuides?: boolean;
  cycleProgress?: number; // 0..1 optional controlled clock
  onProgressChange?: (progress: number, phaseIndex: number) => void;
  onTogglePlay?: () => void;
}

const JOINT_KEYS: Array<keyof ArticulatedPose> = [
  'head',
  'neck',
  'shoulderL',
  'shoulderR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'hip',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function midpoint(a: Vec2, b: Vec2): Vec2 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function interpolatePose(a: ArticulatedPose, b: ArticulatedPose, t: number): ArticulatedPose {
  const e = easeInOutSine(clamp(t, 0, 1));
  const out = {} as ArticulatedPose;
  for (const k of JOINT_KEYS) {
    out[k] = [lerp(a[k][0], b[k][0], e), lerp(a[k][1], b[k][1], e)];
  }
  return out;
}

/**
 * Calcule l'angle géométrique (en degrés) formé en B entre les segments BA et BC.
 */
function calcAngleDeg(a: Vec2, b: Vec2, c: Vec2): number {
  const v1x = a[0] - b[0];
  const v1y = a[1] - b[1];
  const v2x = c[0] - b[0];
  const v2y = c[1] - b[1];
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-3 || m2 < 1e-3) return 0;
  const cos = clamp((v1x * v2x + v1y * v2y) / (m1 * m2), -1, 1);
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

/**
 * Retourne un facteur d'effort 0..1 lisse pour piloter les vues Face / Dessus / 3/4 / Comparatif
 * sur la même horloge unique cycleProgress (0..1).
 */
function sampleEffort(anim: ExerciseAnimationSpec, progress: number): {
  phaseIndex: number;
  localT: number;
  pose: ArticulatedPose;
  effort: number;
  repCurve: number; // 0 = départ, 1 = point clé
} {
  const totalMs = anim.phases.reduce((sum, ph) => sum + Math.max(300, ph.durationMs), 0);
  let targetMs = clamp(progress, 0, 0.9999) * totalMs;
  let idx = 0;
  let acc = 0;
  for (let i = 0; i < anim.phases.length; i++) {
    const d = Math.max(300, anim.phases[i].durationMs);
    if (targetMs < acc + d || i === anim.phases.length - 1) {
      idx = i;
      break;
    }
    acc += d;
  }
  const curDur = Math.max(300, anim.phases[idx].durationMs);
  const localT = clamp((targetMs - acc) / curDur, 0, 1);
  const nextIdx = (idx + 1) % anim.phases.length;
  const pose = interpolatePose(anim.phases[idx].pose, anim.phases[nextIdx].pose, localT);
  const effort = lerp(
    anim.phases[idx].effortIntensity,
    anim.phases[nextIdx].effortIntensity,
    easeInOutSine(localT)
  );
  // Courbe répétition symétrique fluide : 0 -> 1 au milieu -> 0 à la fin
  const repCurve = Math.sin(clamp(progress, 0, 1) * Math.PI);
  return { phaseIndex: idx, localT, pose, effort, repCurve };
}

/**
 * Déforme la pose en direct pour animer l'erreur biomécanique principale.
 */
function applyFaultToPose(pose: ArticulatedPose, fault: FaultAnimType, wave: number): ArticulatedPose {
  const f: ArticulatedPose = { ...pose };
  const amt = 0.55 + 0.45 * wave;
  switch (fault) {
    case 'sagging_hips':
      f.hip = [pose.hip[0], pose.hip[1] + 22 * amt];
      break;
    case 'overarch_lower_back':
      f.hip = [pose.hip[0], pose.hip[1] + 18 * amt];
      f.neck = [pose.neck[0], pose.neck[1] - 6 * amt];
      break;
    case 'elbows_flared_90':
      f.elbowR = [pose.elbowR[0] + 18 * amt, pose.elbowR[1] - 12 * amt];
      f.elbowL = [pose.elbowL[0] - 18 * amt, pose.elbowL[1] - 12 * amt];
      break;
    case 'knee_valgus':
      f.kneeR = [pose.kneeR[0] - 16 * amt, pose.kneeR[1] + 4 * amt];
      f.kneeL = [pose.kneeL[0] + 16 * amt, pose.kneeL[1] + 4 * amt];
      break;
    case 'shrugged_shoulders':
      f.shoulderR = [pose.shoulderR[0], pose.shoulderR[1] - 14 * amt];
      f.shoulderL = [pose.shoulderL[0], pose.shoulderL[1] - 14 * amt];
      f.neck = [pose.neck[0], pose.neck[1] - 6 * amt];
      break;
    case 'rounded_back':
      f.shoulderR = [pose.shoulderR[0] + 16 * amt, pose.shoulderR[1] + 8 * amt];
      f.head = [pose.head[0] + 20 * amt, pose.head[1] + 14 * amt];
      break;
    case 'head_craning':
      f.head = [pose.head[0] + 12 * amt, pose.head[1] - 16 * amt];
      break;
    case 'hip_drop':
      f.hip = [pose.hip[0], pose.hip[1] + 20 * amt];
      f.kneeL = [pose.kneeL[0], pose.kneeL[1] + 10 * amt];
      break;
    case 'heel_lift':
      f.ankleR = [pose.ankleR[0] + 10 * amt, pose.ankleR[1] - 14 * amt];
      f.kneeR = [pose.kneeR[0] + 14 * amt, pose.kneeR[1]];
      break;
    case 'wrist_collapse':
      f.wristR = [pose.wristR[0] + 12 * amt, pose.wristR[1] - 6 * amt];
      f.elbowR = [pose.elbowR[0] + 8 * amt, pose.elbowR[1]];
      break;
  }
  return f;
}

function renderProps(propsList: SceneProp[], pose: ArticulatedPose, subtle = false): React.ReactNode {
  const op = subtle ? 0.65 : 1;
  return (
    <g opacity={op}>
      {propsList.includes('floor') && (
        <>
          <line x1="16" y1="166" x2="324" y2="166" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <line x1="36" y1="173" x2="304" y2="173" stroke="#1e293b" strokeWidth="1.8" strokeDasharray="6 8" />
        </>
      )}
      {propsList.includes('wall_right') && (
        <g>
          <rect x="262" y="18" width="12" height="148" rx="3" fill="#334155" />
          <line x1="262" y1="18" x2="262" y2="166" stroke="#64748b" strokeWidth="2" />
        </g>
      )}
      {propsList.includes('wall_left') && (
        <g>
          <rect x="86" y="18" width="12" height="148" rx="3" fill="#334155" />
          <line x1="98" y1="18" x2="98" y2="166" stroke="#64748b" strokeWidth="2" />
        </g>
      )}
      {propsList.includes('wall_back') && (
        <rect x="112" y="16" width="116" height="150" rx="8" fill="#1e293b" opacity="0.6" stroke="#334155" strokeWidth="2" />
      )}
      {propsList.includes('ledge_right') && (
        <g>
          <rect x="226" y="102" width="76" height="12" rx="4" fill="#475569" />
          <rect x="234" y="114" width="60" height="52" rx="2" fill="#1e293b" stroke="#475569" strokeWidth="2" />
        </g>
      )}
      {propsList.includes('chair_left') && (
        <g>
          <rect x="52" y="104" width="62" height="11" rx="3" fill="#475569" />
          <rect x="52" y="54" width="10" height="56" rx="3" fill="#475569" />
          <line x1="60" y1="115" x2="60" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
          <line x1="106" y1="115" x2="106" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {propsList.includes('chair_right') && (
        <g>
          <rect x="226" y="104" width="62" height="11" rx="3" fill="#475569" />
          <rect x="278" y="54" width="10" height="56" rx="3" fill="#475569" />
          <line x1="234" y1="115" x2="234" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
          <line x1="280" y1="115" x2="280" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {propsList.includes('table_over') && (
        <g>
          <rect x="78" y="58" width="154" height="11" rx="4" fill="#475569" />
          <line x1="90" y1="69" x2="90" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
          <line x1="220" y1="69" x2="220" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {propsList.includes('pullup_bar') && (
        <g>
          <line x1="88" y1="30" x2="252" y2="30" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />
          <line x1="92" y1="30" x2="92" y2="10" stroke="#475569" strokeWidth="4" />
          <line x1="248" y1="30" x2="248" y2="10" stroke="#475569" strokeWidth="4" />
        </g>
      )}
      {propsList.includes('dip_bars') && (
        <g>
          <line x1="126" y1="98" x2="126" y2="166" stroke="#64748b" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="214" y1="98" x2="214" y2="166" stroke="#64748b" strokeWidth="5.5" strokeLinecap="round" />
          <line x1="112" y1="98" x2="228" y2="98" stroke="#94a3b8" strokeWidth="7" strokeLinecap="round" />
          <line x1="108" y1="166" x2="232" y2="166" stroke="#475569" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {propsList.includes('rings') && (
        <g>
          <line x1={pose.wristL[0]} y1="8" x2={pose.wristL[0]} y2={pose.wristL[1] - 7} stroke="#64748b" strokeWidth="3" />
          <line x1={pose.wristR[0]} y1="8" x2={pose.wristR[0]} y2={pose.wristR[1] - 7} stroke="#64748b" strokeWidth="3" />
          <circle cx={pose.wristL[0]} cy={pose.wristL[1]} r="9" fill="none" stroke="#94a3b8" strokeWidth="3.5" />
          <circle cx={pose.wristR[0]} cy={pose.wristR[1]} r="9" fill="none" stroke="#34d399" strokeWidth="3.5" />
        </g>
      )}
      {propsList.includes('bench') && (
        <g>
          <rect x="78" y="114" width="166" height="12" rx="4" fill="#475569" />
          <line x1="96" y1="126" x2="96" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
          <line x1="226" y1="126" x2="226" y2="166" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {propsList.includes('dumbbells') && (
        <g>
          {/* Back hand dumbbell */}
          <rect x={pose.wristL[0] - 8} y={pose.wristL[1] - 5} width="16" height="10" rx="3" fill="#475569" stroke="#94a3b8" strokeWidth="1.2" />
          {/* Front hand dumbbell */}
          <rect x={pose.wristR[0] - 9} y={pose.wristR[1] - 6} width="18" height="12" rx="3" fill="#334155" stroke="#34d399" strokeWidth="1.6" />
          <circle cx={pose.wristR[0] - 5} cy={pose.wristR[1]} r="3" fill="#64748b" />
          <circle cx={pose.wristR[0] + 5} cy={pose.wristR[1]} r="3" fill="#64748b" />
        </g>
      )}
      {propsList.includes('kettlebell') && (
        <g>
          <circle cx={pose.wristR[0]} cy={pose.wristR[1] + 9} r="8.5" fill="#1e293b" stroke="#34d399" strokeWidth="2.2" />
          <path
            d={`M${pose.wristR[0] - 5},${pose.wristR[1] + 2} A5 5 0 0 1 ${pose.wristR[0] + 5},${pose.wristR[1] + 2}`}
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2.5"
          />
        </g>
      )}
      {propsList.includes('barbell') && (
        <g>
          <line x1={pose.wristR[0] - 18} y1={pose.wristR[1]} x2={pose.wristR[0] + 18} y2={pose.wristR[1]} stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
          <circle cx={pose.wristR[0]} cy={pose.wristR[1]} r="14" fill="#1e293b" fillOpacity="0.88" stroke="#34d399" strokeWidth="2.5" />
          <circle cx={pose.wristR[0]} cy={pose.wristR[1]} r="4" fill="#64748b" />
        </g>
      )}
      {propsList.includes('doorframe') && (
        <g>
          <rect x="198" y="18" width="14" height="148" rx="3" fill="#475569" />
          <line x1="198" y1="18" x2="256" y2="18" stroke="#475569" strokeWidth="6" />
        </g>
      )}
      {propsList.includes('towel_feet') && (
        <line
          x1={pose.wristR[0]}
          y1={pose.wristR[1]}
          x2={pose.ankleR[0]}
          y2={pose.ankleR[1] - 4}
          stroke="#34d399"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="6 3"
        />
      )}
      {propsList.includes('band_hands') && (
        <line
          x1={pose.wristL[0]}
          y1={pose.wristL[1]}
          x2={pose.wristR[0]}
          y2={pose.wristR[1]}
          stroke="#34d399"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function renderMuscleGlow(
  muscles: MuscleZone[],
  pose: ArticulatedPose,
  intensity: number,
  color = '#22d3ee',
  baseOpacity = 0.56
): React.ReactNode {
  const alpha = clamp(intensity * baseOpacity, 0.1, 0.65);
  const torsoMid = midpoint(pose.shoulderR, pose.hip);
  const chestPos = midpoint(pose.neck, torsoMid);

  const mapPos = (m: MuscleZone): [Vec2, number] => {
    switch (m) {
      case 'chest': return [chestPos, 15];
      case 'shoulders': return [pose.shoulderR, 12];
      case 'triceps':
      case 'biceps': return [midpoint(pose.shoulderR, pose.elbowR), 10];
      case 'upper_back':
      case 'lats': return [[torsoMid[0] - 2, torsoMid[1] - 6], 15];
      case 'lower_back': return [midpoint(torsoMid, pose.hip), 13];
      case 'core':
      case 'obliques': return [torsoMid, 14];
      case 'glutes':
      case 'hips': return [pose.hip, 14];
      case 'quads':
      case 'adductors':
      case 'hamstrings': return [midpoint(pose.hip, pose.kneeR), 13];
      case 'calves': return [midpoint(pose.kneeR, pose.ankleR), 10];
      case 'ankles': return [pose.ankleR, 9];
      case 'wrists': return [pose.wristR, 9];
      case 'forearms': return [midpoint(pose.elbowR, pose.wristR), 9];
    }
  };

  return (
    <g filter="url(#pf-muscle-blur)">
      {muscles.map((m) => {
        const [pos, r] = mapPos(m);
        return (
          <circle
            key={`${color}_${m}`}
            cx={pos[0]}
            cy={pos[1]}
            r={r * (0.88 + intensity * 0.22)}
            fill={color}
            opacity={alpha}
          />
        );
      })}
    </g>
  );
}

/**
 * Silhouette articulée détaillée (bassin, thorax, cou, regard, mains/pieds distingués, ombre sol dynamique).
 */
function renderDetailedFigure(
  pose: ArticulatedPose,
  opts: {
    breatheScale: number;
    primaryMuscles: MuscleZone[];
    secondaryMuscles: MuscleZone[];
    intensity: number;
    showGuides: boolean;
    mainColor?: string;
    faultMode?: boolean;
    faultJoint?: keyof ArticulatedPose;
    pulseWave?: number;
  }
): React.ReactNode {
  const main = opts.mainColor ?? '#22d3ee';
  const limbBack = opts.faultMode ? '#5c2b35' : '#334155';
  const limbFront = opts.faultMode ? '#fb7185' : main;
  const forearmFront = opts.faultMode ? '#fda4af' : '#7dd3fc';
  const torsoColor = opts.faultMode ? '#fecdd3' : '#e2e8f0';

  const torsoMid = midpoint(pose.neck, pose.hip);
  // Ombre au sol proportionnelle à la hauteur moyenne du corps
  const avgHeight = clamp((166 - pose.hip[1]) / 90, 0.2, 1.3);
  const shadowRx = clamp(42 * (1.2 - avgHeight * 0.35), 22, 58);

  return (
    <g>
      {/* Dynamic soft ground shadow */}
      <ellipse
        cx={(pose.hip[0] + pose.ankleR[0]) / 2}
        cy="167"
        rx={shadowRx}
        ry="4.5"
        fill="#020617"
        opacity={clamp(0.65 - avgHeight * 0.22, 0.25, 0.6)}
      />

      {/* Back limbs (left side) dimmed for 3D depth */}
      <g stroke={limbBack} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.82">
        <line x1={pose.hip[0]} y1={pose.hip[1]} x2={pose.kneeL[0]} y2={pose.kneeL[1]} strokeWidth="11" />
        <line x1={pose.kneeL[0]} y1={pose.kneeL[1]} x2={pose.ankleL[0]} y2={pose.ankleL[1]} strokeWidth="8.5" />
        <line x1={pose.ankleL[0] - 4} y1={pose.ankleL[1] + 2} x2={pose.ankleL[0] + 10} y2={pose.ankleL[1] + 2} strokeWidth="6" />
        <line x1={pose.shoulderL[0]} y1={pose.shoulderL[1]} x2={pose.elbowL[0]} y2={pose.elbowL[1]} strokeWidth="9" />
        <line x1={pose.elbowL[0]} y1={pose.elbowL[1]} x2={pose.wristL[0]} y2={pose.wristL[1]} strokeWidth="7" />
      </g>

      {/* Muscle heatmap layers */}
      {opts.showGuides && !opts.faultMode && (
        <>
          {renderMuscleGlow(opts.secondaryMuscles, pose, opts.intensity, '#3b82f6', 0.3)}
          {renderMuscleGlow(opts.primaryMuscles, pose, opts.intensity, '#22d3ee', 0.58)}
        </>
      )}

      {/* Split torso: ribcage + pelvis */}
      <line
        x1={pose.neck[0]}
        y1={pose.neck[1]}
        x2={torsoMid[0]}
        y2={torsoMid[1]}
        stroke={torsoColor}
        strokeWidth={15 + opts.breatheScale * 2.2}
        strokeLinecap="round"
      />
      <line
        x1={torsoMid[0]}
        y1={torsoMid[1]}
        x2={pose.hip[0]}
        y2={pose.hip[1]}
        stroke={opts.faultMode ? '#fb7185' : '#94a3b8'}
        strokeWidth="12.5"
        strokeLinecap="round"
      />
      {/* Pelvis hip cap */}
      <circle cx={pose.hip[0]} cy={pose.hip[1]} r="7" fill={opts.faultMode ? '#f43f5e' : '#38bdf8'} opacity="0.9" />

      {/* Neck */}
      <line
        x1={pose.head[0]}
        y1={pose.head[1]}
        x2={pose.neck[0]}
        y2={pose.neck[1]}
        stroke={torsoColor}
        strokeWidth="6.5"
        strokeLinecap="round"
      />

      {/* Front leg + heel/toe foot */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={pose.hip[0]} y1={pose.hip[1]} x2={pose.kneeR[0]} y2={pose.kneeR[1]} stroke={limbFront} strokeWidth="12" />
        <line x1={pose.kneeR[0]} y1={pose.kneeR[1]} x2={pose.ankleR[0]} y2={pose.ankleR[1]} stroke={forearmFront} strokeWidth="9.5" />
        <line x1={pose.ankleR[0] - 5} y1={pose.ankleR[1] + 2} x2={pose.ankleR[0] + 12} y2={pose.ankleR[1] + 2} stroke={torsoColor} strokeWidth="6.5" />
        <circle cx={pose.kneeR[0]} cy={pose.kneeR[1]} r="3.2" fill="#0f111a" stroke={torsoColor} strokeWidth="1.5" />
      </g>

      {/* Front arm + hand */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={pose.shoulderR[0]} y1={pose.shoulderR[1]} x2={pose.elbowR[0]} y2={pose.elbowR[1]} stroke={limbFront} strokeWidth="9.5" />
        <line x1={pose.elbowR[0]} y1={pose.elbowR[1]} x2={pose.wristR[0]} y2={pose.wristR[1]} stroke={forearmFront} strokeWidth="7.8" />
        <circle cx={pose.wristR[0]} cy={pose.wristR[1]} r="3.8" fill={opts.faultMode ? '#fb7185' : '#34d399'} />
        <circle cx={pose.shoulderR[0]} cy={pose.shoulderR[1]} r="4" fill={torsoColor} />
      </g>

      {/* Head with gaze indicator */}
      <circle cx={pose.head[0]} cy={pose.head[1]} r="11" fill="#0f111a" stroke={torsoColor} strokeWidth="3.2" />
      <circle cx={pose.head[0] + 4.5} cy={pose.head[1] - 1} r="2.2" fill={opts.faultMode ? '#fb7185' : '#22d3ee'} />

      {/* Pulsing red alert ring on fault joint in Bad posture */}
      {opts.faultMode && opts.faultJoint && (
        <g>
          <circle
            cx={pose[opts.faultJoint][0]}
            cy={pose[opts.faultJoint][1]}
            r={11 + (opts.pulseWave ?? 0) * 8}
            fill="#f43f5e"
            opacity={0.45 - (opts.pulseWave ?? 0) * 0.28}
          />
          <circle
            cx={pose[opts.faultJoint][0]}
            cy={pose[opts.faultJoint][1]}
            r="6"
            fill="none"
            stroke="#fb7185"
            strokeWidth="2.5"
          />
        </g>
      )}
    </g>
  );
}

/**
 * Angle arc pédagogique dynamique affiché au coude / genou / hanche.
 */
function renderAngleBadge(pose: ArticulatedPose, joint?: 'elbow' | 'knee' | 'hip'): React.ReactNode {
  if (!joint) return null;
  let a: Vec2;
  let b: Vec2;
  let c: Vec2;
  if (joint === 'elbow') {
    a = pose.shoulderR;
    b = pose.elbowR;
    c = pose.wristR;
  } else if (joint === 'knee') {
    a = pose.hip;
    b = pose.kneeR;
    c = pose.ankleR;
  } else {
    a = pose.shoulderR;
    b = pose.hip;
    c = pose.kneeR;
  }
  const deg = calcAngleDeg(a, b, c);
  if (deg <= 15 || deg >= 175) return null;
  return (
    <g>
      <circle cx={b[0]} cy={b[1]} r="14" fill="none" stroke="#34d399" strokeWidth="1.6" strokeDasharray="3 3" opacity="0.85" />
      <rect x={b[0] + 12} y={b[1] - 18} width="32" height="16" rx="5" fill="#0f172a" stroke="#34d399" strokeWidth="1" opacity="0.92" />
      <text x={b[0] + 28} y={b[1] - 6.5} textAnchor="middle" fill="#6ee7b7" fontSize="9.5" fontWeight="700">
        {deg}°
      </text>
    </g>
  );
}

/**
 * VUE FACE 100 % ANIMÉE dérivée en temps réel de repCurve (0..1).
 */
function renderFrontAnimated(anim: ExerciseAnimationSpec, repCurve: number, effort: number, showGuides: boolean): React.ReactNode {
  const v = anim.frontVariant;
  const cx = 170;
  const glowOp = clamp(effort * 0.5, 0.12, 0.55);

  // Pullups & Chin-ups front live animation
  if (v === 'pullup_wide' || v === 'chinup_narrow' || v === 'table_row') {
    const handSpan = v === 'pullup_wide' ? 54 : v === 'table_row' ? 40 : 28;
    const drop = lerp(92, 42, repCurve);
    const elbowOut = v === 'chinup_narrow' ? 14 : 24;
    return (
      <g>
        <line x1="82" y1="28" x2="258" y2="28" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />
        {showGuides && <circle cx={cx} cy={drop + 12} r="28" fill="#22d3ee" opacity={glowOp} filter="url(#pf-muscle-blur)" />}
        <polyline points={`${cx - handSpan},30 ${cx - handSpan - elbowOut * repCurve},${lerp(56, 76, repCurve)} ${cx - 18},${drop}`} stroke="#22d3ee" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <polyline points={`${cx + handSpan},30 ${cx + handSpan + elbowOut * repCurve},${lerp(56, 76, repCurve)} ${cx + 18},${drop}`} stroke="#22d3ee" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <line x1={cx} y1={drop - 4} x2={cx} y2={drop + 52} stroke="#e2e8f0" strokeWidth="18" strokeLinecap="round" />
        <line x1={cx - 8} y1={drop + 52} x2={cx - 10} y2={drop + 98} stroke="#38bdf8" strokeWidth="10" strokeLinecap="round" />
        <line x1={cx + 8} y1={drop + 52} x2={cx + 10} y2={drop + 98} stroke="#38bdf8" strokeWidth="10" strokeLinecap="round" />
        <circle cx={cx} cy={drop - 18} r="11" fill="#0f111a" stroke="#e2e8f0" strokeWidth="3.2" />
        <circle cx={cx - handSpan} cy="30" r="5" fill="#34d399" />
        <circle cx={cx + handSpan} cy="30" r="5" fill="#34d399" />
        {showGuides && <text x={cx} y="182" textAnchor="middle" fill="#94a3b8" fontSize="10">{v === 'chinup_narrow' ? 'Prise serrée supination' : 'Prise symétrique · épaules basses'}</text>}
      </g>
    );
  }

  // Pushup / Plank / Climber front live view
  if (
    v.startsWith('pushup') ||
    v === 'dips' ||
    v === 'plank' ||
    v === 'climber' ||
    v === 'l_sit'
  ) {
    const handSpan =
      v === 'pushup_diamond'
        ? 12
        : v === 'pushup_archer'
        ? 72
        : v === 'dips'
        ? 38
        : 44;
    const bodyY = lerp(84, 128, repCurve);
    const elbowFlare = v === 'pushup_diamond' ? 14 : v === 'pushup_archer' ? 30 : 22;
    const shiftX = v === 'pushup_archer' ? 18 * repCurve : 0;

    return (
      <g>
        <line x1="20" y1="166" x2="320" y2="166" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
        {showGuides && <ellipse cx={cx + shiftX} cy={bodyY + 4} rx="34" ry="18" fill="#22d3ee" opacity={glowOp} filter="url(#pf-muscle-blur)" />}
        {/* Arms */}
        <polyline
          points={`${cx - handSpan},162 ${cx - handSpan - (v === 'pushup_archer' ? 6 : elbowFlare * repCurve)},${lerp(124, 144, repCurve)} ${cx - 18 + shiftX},${bodyY}`}
          stroke="#22d3ee"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <polyline
          points={`${cx + handSpan},162 ${cx + handSpan + elbowFlare * repCurve},${lerp(124, 144, repCurve)} ${cx + 18 + shiftX},${bodyY}`}
          stroke="#22d3ee"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Shoulders / Chest bar */}
        <line x1={cx - 22 + shiftX} y1={bodyY} x2={cx + 22 + shiftX} y2={bodyY} stroke="#e2e8f0" strokeWidth="14" strokeLinecap="round" />
        <circle cx={cx + shiftX} cy={bodyY - 12} r="11" fill="#0f111a" stroke="#e2e8f0" strokeWidth="3.2" />
        <circle cx={cx - handSpan} cy="162" r="4.5" fill="#34d399" />
        <circle cx={cx + handSpan} cy="162" r="4.5" fill="#34d399" />
        {showGuides && (
          <>
            <line x1={cx - handSpan} y1="150" x2={cx + handSpan} y2="150" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 4" />
            <text x={cx} y="184" textAnchor="middle" fill="#94a3b8" fontSize="10">
              {v === 'pushup_diamond'
                ? 'Mains serrées sous sternum'
                : v === 'pushup_archer'
                ? 'Transfert latéral · 1 bras tendu'
                : 'Écartement symétrique · épaules basses'}
            </text>
          </>
        )}
      </g>
    );
  }

  // Default standing / squat / lunge / jump / mobility frontal live view
  const hipDrop =
    v === 'squat' || v === 'wall_sit' || v === 'lunge' || v === 'bulgarian' || v === 'pistol' || v === 'burpee'
      ? lerp(0, 38, repCurve)
      : v === 'calf'
      ? lerp(0, -14, repCurve)
      : 0;
  const footSpan =
    v === 'jumping_jack'
      ? lerp(10, 44, repCurve)
      : v === 'squat' || v === 'wall_sit'
      ? 30
      : v === 'pistol'
      ? 6
      : 20;
  const kneeOut = v === 'squat' || v === 'wall_sit' ? lerp(28, 36, repCurve) : footSpan;
  const armRaise =
    v === 'jumping_jack' || v === 'wall_angel' || v === 'mobility_stand' || v === 'wyt_prone' || v === 'snow_angel'
      ? repCurve
      : v === 'band_pull'
      ? 0.5 + repCurve * 0.5
      : 0;

  return (
    <g>
      <line x1="20" y1="166" x2="320" y2="166" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
      {showGuides && (
        <>
          <line x1={cx - footSpan} y1="166" x2={cx - footSpan} y2="90" stroke="#34d399" strokeWidth="1.3" strokeDasharray="3 4" opacity="0.5" />
          <line x1={cx + footSpan} y1="166" x2={cx + footSpan} y2="90" stroke="#34d399" strokeWidth="1.3" strokeDasharray="3 4" opacity="0.5" />
          <circle cx={cx} cy={126 + hipDrop * 0.6} r="30" fill="#22d3ee" opacity={glowOp} filter="url(#pf-muscle-blur)" />
        </>
      )}
      {/* Legs */}
      <polyline points={`${cx - 14},${108 + hipDrop} ${cx - kneeOut},${136 + hipDrop * 0.4} ${cx - footSpan},${164 + (v === 'calf' ? hipDrop * 0.6 : 0)}`} stroke="#22d3ee" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <polyline points={`${cx + 14},${108 + hipDrop} ${cx + kneeOut},${136 + hipDrop * 0.4} ${cx + footSpan},${164 + (v === 'calf' ? hipDrop * 0.6 : 0)}`} stroke="#22d3ee" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* Torso */}
      <line x1={cx} y1={68 + hipDrop} x2={cx} y2={112 + hipDrop} stroke="#e2e8f0" strokeWidth="22" strokeLinecap="round" />
      {/* Arms */}
      <polyline
        points={`${cx - 18},${72 + hipDrop} ${cx - 34 - armRaise * 24},${lerp(96, 56, armRaise) + hipDrop * 0.5} ${cx - 38 - armRaise * 32},${lerp(116, 26, armRaise) + hipDrop * 0.3}`}
        stroke="#7dd3fc"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <polyline
        points={`${cx + 18},${72 + hipDrop} ${cx + 34 + armRaise * 24},${lerp(96, 56, armRaise) + hipDrop * 0.5} ${cx + 38 + armRaise * 32},${lerp(116, 26, armRaise) + hipDrop * 0.3}`}
        stroke="#7dd3fc"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx={cx} cy={50 + hipDrop} r="11" fill="#0f111a" stroke="#e2e8f0" strokeWidth="3.2" />
      {showGuides && (
        <text x={cx} y="184" textAnchor="middle" fill="#94a3b8" fontSize="10">
          Symétrie gauche/droite · genoux dans l’axe des orteils
        </text>
      )}
    </g>
  );
}

/**
 * VUE DESSUS (plongeante) OU VUE 3/4 (en volume) — 100 % ANIMÉE sur la même horloge !
 */
function renderThirdAngleAnimated(
  anim: ExerciseAnimationSpec,
  pose: ArticulatedPose,
  repCurve: number,
  effort: number,
  showGuides: boolean
): React.ReactNode {
  const cx = 170;
  const glowOp = clamp(effort * 0.52, 0.14, 0.56);

  if (anim.thirdViewMode === 'top') {
    const v = anim.frontVariant;
    const isDiamond = v === 'pushup_diamond';
    const isArcher = v === 'pushup_archer';
    const isWyt = v === 'wyt_prone' || v === 'snow_angel';

    const elbowSpread = isDiamond ? 18 : isWyt ? 60 : 42;
    const elbowBack = lerp(18, 36, repCurve);
    const handX = isDiamond ? 10 : isArcher ? 76 : 48;
    const shiftX = isArcher ? 16 * repCurve : 0;

    return (
      <g>
        {/* Top-down mat grid */}
        <rect x="64" y="24" width="212" height="148" rx="14" fill="#131a2b" stroke="#1e293b" strokeWidth="2" />
        <line x1={cx} y1="24" x2={cx} y2="172" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 5" />
        {showGuides && <ellipse cx={cx + shiftX} cy="88" rx="34" ry="22" fill="#22d3ee" opacity={glowOp} filter="url(#pf-muscle-blur)" />}

        {/* Overhead legs */}
        <line x1={cx - 10} y1="112" x2={cx - 12} y2="160" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
        <line x1={cx + 10} y1="112" x2={cx + 12} y2="160" stroke="#334155" strokeWidth="11" strokeLinecap="round" />
        {/* Overhead torso */}
        <line x1={cx + shiftX} y1="68" x2={cx + shiftX} y2="116" stroke="#e2e8f0" strokeWidth="24" strokeLinecap="round" />
        {/* Overhead arms showing exact 45° arrow */}
        <polyline
          points={`${cx - 18 + shiftX},76 ${cx - elbowSpread + shiftX},${76 + elbowBack} ${cx - handX},${isWyt ? lerp(58, 102, repCurve) : 76}`}
          stroke="#22d3ee"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <polyline
          points={`${cx + 18 + shiftX},76 ${cx + elbowSpread + shiftX},${76 + elbowBack} ${cx + handX},${isWyt ? lerp(58, 102, repCurve) : 76}`}
          stroke="#22d3ee"
          strokeWidth="9.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx={cx - handX} cy={isWyt ? lerp(58, 102, repCurve) : 76} r="5" fill="#34d399" />
        <circle cx={cx + handX} cy={isWyt ? lerp(58, 102, repCurve) : 76} r="5" fill="#34d399" />
        <circle cx={cx + shiftX} cy="52" r="11" fill="#0f111a" stroke="#e2e8f0" strokeWidth="3" />
        {showGuides && (
          <>
            <path d={`M${cx - 32},98 L${cx},72 L${cx + 32},98`} fill="none" stroke="#34d399" strokeWidth="1.8" strokeDasharray="4 3" />
            <text x={cx} y="185" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="700">
              {isDiamond
                ? 'Vue dessus · mains serrées sous poitrine'
                : isWyt
                ? 'Vue dessus · omoplates serrées'
                : 'Vue dessus · flèche coudes à ~45°'}
            </text>
          </>
        )}
      </g>
    );
  }

  // Three-quarter animated view: perspective offset on the live pose
  const p3q = {} as ArticulatedPose;
  for (const k of JOINT_KEYS) {
    const isLeft = k.endsWith('L');
    p3q[k] = [
      pose[k][0] + (isLeft ? -14 : 6),
      pose[k][1] + (isLeft ? -6 : 2),
    ];
  }
  return (
    <g>
      {/* Perspective grid floor */}
      <polygon points="34,168 92,138 248,138 306,168" fill="#131a2b" stroke="#1e293b" strokeWidth="1.5" />
      <line x1="170" y1="138" x2="170" y2="168" stroke="#1e293b" strokeWidth="1.2" strokeDasharray="4 4" />
      {renderProps(anim.props, p3q, true)}
      {renderDetailedFigure(p3q, {
        breatheScale: anim.isIsometric ? repCurve * 0.6 : 0.1,
        primaryMuscles: anim.activeMuscles,
        secondaryMuscles: anim.secondaryMuscles ?? [],
        intensity: effort,
        showGuides,
      })}
      {showGuides && renderAngleBadge(p3q, anim.angleJoint)}
    </g>
  );
}

const BREATH_STYLES: Record<BreathCue, { bg: string; text: string; border: string }> = {
  inhale: { bg: 'bg-sky-500/20', text: 'text-sky-200', border: 'border-sky-400/40' },
  exhale: { bg: 'bg-emerald-500/20', text: 'text-emerald-200', border: 'border-emerald-400/40' },
  steady: { bg: 'bg-cyan-500/15', text: 'text-cyan-200', border: 'border-cyan-400/35' },
};

export const ExerciseDiagram: React.FC<ExerciseDiagramProps> = ({
  exerciseId,
  className = '',
  compact = false,
  isPlaying: controlledPlaying,
  speed = 1,
  angle = 'side',
  showGuides = true,
  cycleProgress: controlledProgress,
  onProgressChange,
  onTogglePlay,
}) => {
  const anim = useMemo(() => getExerciseAnimation(exerciseId), [exerciseId]);
  const [localPlaying, setLocalPlaying] = useState(true);
  const [localProgress, setLocalProgress] = useState(0);
  const [pulseWave, setPulseWave] = useState(0);

  const isPlaying = controlledPlaying ?? localPlaying;
  const progress = controlledProgress !== undefined ? controlledProgress : localProgress;

  const progressRef = useRef(progress);
  const lastTsRef = useRef<number | null>(null);
  const totalDurationMs = useMemo(
    () => anim.phases.reduce((sum, ph) => sum + Math.max(300, ph.durationMs), 0),
    [anim]
  );

  // Sync ref when controlledProgress changes externally (phase button clicked)
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Reset clock when switching exercise
  useEffect(() => {
    progressRef.current = 0;
    setLocalProgress(0);
    onProgressChange?.(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId]);

  useEffect(() => {
    if (!isPlaying) {
      lastTsRef.current = null;
      return;
    }

    let rafId = 0;
    const tick = (ts: number) => {
      if (document.visibilityState !== 'visible') {
        lastTsRef.current = null;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const rawDt = Math.min(80, ts - lastTsRef.current);
      lastTsRef.current = ts;

      const nextP = (progressRef.current + (rawDt * speed) / totalDurationMs) % 1;
      progressRef.current = nextP;
      setLocalProgress(nextP);
      setPulseWave(Math.sin(ts / 220) * 0.5 + 0.5);

      const sampled = sampleEffort(anim, nextP);
      onProgressChange?.(nextP, sampled.phaseIndex);

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastTsRef.current = null;
    };
  }, [anim, isPlaying, speed, totalDurationMs, onProgressChange]);

  const sampled = useMemo(() => sampleEffort(anim, progress), [anim, progress]);
  const phase = anim.phases[sampled.phaseIndex];
  const breathStyle = BREATH_STYLES[phase.breath];

  const badPose = useMemo(
    () => applyFaultToPose(sampled.pose, anim.faultType, pulseWave),
    [sampled.pose, anim.faultType, pulseWave]
  );

  const handleCompactTap = () => {
    if (!compact) return;
    if (onTogglePlay) onTogglePlay();
    else setLocalPlaying((v) => !v);
  };

  return (
    <div
      onClick={compact ? handleCompactTap : undefined}
      role={compact ? 'button' : undefined}
      tabIndex={compact ? 0 : undefined}
      aria-label={compact ? (isPlaying ? 'Mettre en pause l’animation' : 'Lire l’animation') : undefined}
      className={`relative overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-b from-[#0a0f1c] to-[#101627] ${
        compact ? 'cursor-pointer active:scale-[0.99]' : ''
      } ${className}`}
    >
      {/* Top overlay badges */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2 z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm ${breathStyle.bg} ${breathStyle.text} ${breathStyle.border}`}
        >
          <Wind className="h-3 w-3" />
          {phase.breathLabel}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-bold text-slate-300 backdrop-blur-sm">
          {compact ? (
            isPlaying ? (
              <Pause className="h-2.5 w-2.5 text-cyan-400" />
            ) : (
              <Play className="h-2.5 w-2.5 text-amber-300" />
            )
          ) : null}
          {sampled.phaseIndex + 1}/4 · {phase.shortLabel}
        </span>
      </div>

      {/* Main SVG viewport with guaranteed explicit height */}
      <svg
        viewBox="0 0 340 200"
        preserveAspectRatio="xMidYMid meet"
        className={`block w-full ${compact ? 'h-36 sm:h-40' : 'h-60 sm:h-72'}`}
        role="img"
        aria-label={`Animation multi-angle — ${phase.shortLabel}`}
      >
        <defs>
          <filter id="pf-muscle-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="5.5" />
          </filter>
          <marker
            id="pf-traj-arrow"
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
          </marker>
        </defs>

        {angle === 'side' && (
          <>
            {renderProps(anim.props, sampled.pose)}
            {showGuides && phase.guideLine && (
              <polyline
                points={phase.guideLine
                  .filter((k): k is keyof ArticulatedPose => Boolean(k))
                  .map((k) => `${sampled.pose[k][0]},${sampled.pose[k][1]}`)
                  .join(' ')}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                opacity="0.72"
              />
            )}
            {renderDetailedFigure(sampled.pose, {
              breatheScale: anim.isIsometric ? pulseWave : 0.12,
              primaryMuscles: anim.activeMuscles,
              secondaryMuscles: anim.secondaryMuscles ?? [],
              intensity: sampled.effort,
              showGuides,
            })}
            {showGuides && renderAngleBadge(sampled.pose, anim.angleJoint)}
            {showGuides && phase.arrow && (
              <line
                x1={phase.arrow.from[0]}
                y1={phase.arrow.from[1]}
                x2={phase.arrow.to[0]}
                y2={phase.arrow.to[1]}
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinecap="round"
                markerEnd="url(#pf-traj-arrow)"
              />
            )}
          </>
        )}

        {angle === 'front' && renderFrontAnimated(anim, sampled.repCurve, sampled.effort, showGuides)}

        {angle === 'top_or_3q' &&
          renderThirdAngleAnimated(anim, sampled.pose, sampled.repCurve, sampled.effort, showGuides)}

        {angle === 'good_vs_bad' && (
          <g>
            {/* Split divider */}
            <line x1="170" y1="26" x2="170" y2="188" stroke="#334155" strokeWidth="1.5" strokeDasharray="4 4" />

            {/* Left panel: GOOD live animated */}
            <g>
              <rect x="8" y="30" width="154" height="154" rx="12" fill="#064e3b" fillOpacity="0.16" stroke="#34d399" strokeOpacity="0.45" strokeWidth="1.5" />
              <g transform="translate(8, 56) scale(0.45)">
                {renderProps(anim.props, sampled.pose, true)}
                {showGuides && phase.guideLine && (
                  <polyline
                    points={phase.guideLine
                      .filter((k): k is keyof ArticulatedPose => Boolean(k))
                      .map((k) => `${sampled.pose[k][0]},${sampled.pose[k][1]}`)
                      .join(' ')}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="3"
                    strokeDasharray="6 4"
                  />
                )}
                {renderDetailedFigure(sampled.pose, {
                  breatheScale: 0.1,
                  primaryMuscles: anim.activeMuscles,
                  secondaryMuscles: [],
                  intensity: sampled.effort,
                  showGuides: false,
                  mainColor: '#34d399',
                })}
              </g>
              <circle cx="24" cy="46" r="7.5" fill="#34d399" />
              <path d="M20.5 46 L23 48.5 L27.5 43.5" stroke="#0f111a" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <text x="36" y="49.5" fill="#6ee7b7" fontSize="10.5" fontWeight="700">Juste</text>
            </g>

            {/* Right panel: ERROR live animated with pulsing danger joint */}
            <g>
              <rect x="178" y="30" width="154" height="154" rx="12" fill="#7f1d1d" fillOpacity="0.16" stroke="#fb7185" strokeOpacity="0.5" strokeWidth="1.5" />
              <g transform="translate(178, 56) scale(0.45)">
                {renderProps(anim.props, badPose, true)}
                {renderDetailedFigure(badPose, {
                  breatheScale: 0.1,
                  primaryMuscles: [],
                  secondaryMuscles: [],
                  intensity: 0,
                  showGuides: false,
                  faultMode: true,
                  faultJoint: anim.faultJoint,
                  pulseWave,
                })}
              </g>
              <circle cx="194" cy="46" r="7.5" fill="#fb7185" />
              <path d="M191 43 L197 49 M197 43 L191 49" stroke="#0f111a" strokeWidth="1.9" strokeLinecap="round" />
              <text x="206" y="49.5" fill="#fda4af" fontSize="10.5" fontWeight="700">Erreur</text>
            </g>
          </g>
        )}
      </svg>

      {/* Bottom live cycle progress bar */}
      <div className="relative h-1.5 w-full bg-slate-800/90">
        <div
          className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 transition-none"
          style={{ width: `${clamp(progress * 100, 0, 100)}%` }}
        />
        {[0.25, 0.5, 0.75].map((tick) => (
          <span
            key={tick}
            className="absolute top-0 h-full w-0.5 bg-[#0f111a]"
            style={{ left: `${tick * 100}%` }}
          />
        ))}
      </div>

      {/* Caption under split-screen comparison */}
      {angle === 'good_vs_bad' && !compact && (
        <div className="space-y-1 border-t border-slate-800/80 bg-[#0b0f1b]/95 px-3 py-2 text-[11px]">
          <div className="flex items-start gap-1.5 text-emerald-200">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{anim.detailView.goodCue}</span>
          </div>
          <div className="flex items-start gap-1.5 text-rose-200">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{anim.detailView.badCue}</span>
          </div>
        </div>
      )}
    </div>
  );
};
