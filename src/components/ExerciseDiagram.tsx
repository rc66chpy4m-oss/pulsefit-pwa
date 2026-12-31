import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pause, Play, Wind, X } from 'lucide-react';
import { getExerciseAnimation } from '../data/exerciseAnimations';
import {
  ArticulatedPose,
  BreathCue,
  DetailViewSpec,
  MuscleZone,
  SceneProp,
  Vec2,
} from '../types';

export type DiagramViewMode = 'overview' | 'detail';

interface ExerciseDiagramProps {
  exerciseId: string;
  className?: string;
  compact?: boolean;
  isPlaying?: boolean;
  speed?: 0.5 | 1;
  viewMode?: DiagramViewMode;
  activePhaseIndex?: number;
  onPhaseChange?: (index: number) => void;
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

function interpolatePose(a: ArticulatedPose, b: ArticulatedPose, t: number): ArticulatedPose {
  const e = easeInOutSine(Math.max(0, Math.min(1, t)));
  const out = {} as ArticulatedPose;
  for (const k of JOINT_KEYS) {
    out[k] = [lerp(a[k][0], b[k][0], e), lerp(a[k][1], b[k][1], e)];
  }
  return out;
}

function midpoint(a: Vec2, b: Vec2): Vec2 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

function renderProps(propsList: SceneProp[], pose: ArticulatedPose): React.ReactNode {
  return (
    <g>
      {propsList.includes('floor') && (
        <>
          <line x1="18" y1="166" x2="322" y2="166" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <line x1="36" y1="173" x2="304" y2="173" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" strokeDasharray="6 8" />
        </>
      )}
      {propsList.includes('wall_right') && (
        <g>
          <rect x="262" y="20" width="12" height="146" rx="3" fill="#334155" />
          <line x1="262" y1="20" x2="262" y2="166" stroke="#64748b" strokeWidth="2" />
        </g>
      )}
      {propsList.includes('wall_left') && (
        <g>
          <rect x="86" y="20" width="12" height="146" rx="3" fill="#334155" />
          <line x1="98" y1="20" x2="98" y2="166" stroke="#64748b" strokeWidth="2" />
        </g>
      )}
      {propsList.includes('wall_back') && (
        <rect x="116" y="18" width="108" height="148" rx="8" fill="#1e293b" opacity="0.65" stroke="#334155" strokeWidth="2" />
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
      {propsList.includes('doorframe') && (
        <g>
          <rect x="198" y="18" width="14" height="148" rx="3" fill="#475569" />
          <line x1="198" y1="18" x2="256" y2="18" stroke="#475569" strokeWidth="6" />
        </g>
      )}
      {propsList.includes('towel_feet') && (
        <path
          d={`M${pose.wristR[0]},${pose.wristR[1]} L${pose.ankleR[0]},${pose.ankleR[1] - 4}`}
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
  intensity: number
): React.ReactNode {
  const alpha = Math.max(0.14, Math.min(0.62, intensity * 0.58));
  const glowColor = '#22d3ee';
  const markers: Array<{ key: string; pos: Vec2; r: number }> = [];

  const torsoMid = midpoint(pose.shoulderR, pose.hip);
  const chestPos = midpoint(pose.neck, torsoMid);

  for (const m of muscles) {
    switch (m) {
      case 'chest':
        markers.push({ key: m, pos: chestPos, r: 16 });
        break;
      case 'shoulders':
        markers.push({ key: m, pos: pose.shoulderR, r: 13 });
        break;
      case 'triceps':
      case 'biceps':
        markers.push({ key: m, pos: midpoint(pose.shoulderR, pose.elbowR), r: 10 });
        break;
      case 'upper_back':
      case 'lats':
        markers.push({ key: m, pos: [torsoMid[0] - 2, torsoMid[1] - 6], r: 15 });
        break;
      case 'lower_back':
        markers.push({ key: m, pos: midpoint(torsoMid, pose.hip), r: 13 });
        break;
      case 'core':
      case 'obliques':
        markers.push({ key: m, pos: torsoMid, r: 15 });
        break;
      case 'glutes':
      case 'hips':
        markers.push({ key: m, pos: pose.hip, r: 15 });
        break;
      case 'quads':
      case 'hamstrings':
        markers.push({ key: m, pos: midpoint(pose.hip, pose.kneeR), r: 13 });
        break;
      case 'calves':
        markers.push({ key: m, pos: midpoint(pose.kneeR, pose.ankleR), r: 10 });
        break;
      case 'ankles':
        markers.push({ key: m, pos: pose.ankleR, r: 10 });
        break;
      case 'wrists':
        markers.push({ key: m, pos: pose.wristR, r: 9 });
        break;
    }
  }

  return (
    <g filter="url(#pf-muscle-blur)">
      {markers.map((mk) => (
        <circle
          key={mk.key}
          cx={mk.pos[0]}
          cy={mk.pos[1]}
          r={mk.r * (0.9 + intensity * 0.2)}
          fill={glowColor}
          opacity={alpha}
        />
      ))}
    </g>
  );
}

function renderAthleticSilhouette(
  pose: ArticulatedPose,
  breatheScale: number,
  activeMuscles: MuscleZone[],
  intensity: number
): React.ReactNode {
  return (
    <g>
      {/* Back (left) limbs slightly dimmed for clean 3D depth */}
      <g stroke="#334155" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={pose.hip[0]} y1={pose.hip[1]} x2={pose.kneeL[0]} y2={pose.kneeL[1]} strokeWidth="11" />
        <line x1={pose.kneeL[0]} y1={pose.kneeL[1]} x2={pose.ankleL[0]} y2={pose.ankleL[1]} strokeWidth="9" />
        <line x1={pose.shoulderL[0]} y1={pose.shoulderL[1]} x2={pose.elbowL[0]} y2={pose.elbowL[1]} strokeWidth="9" />
        <line x1={pose.elbowL[0]} y1={pose.elbowL[1]} x2={pose.wristL[0]} y2={pose.wristL[1]} strokeWidth="7.5" />
      </g>

      {/* Active muscle heatmap glow */}
      {renderMuscleGlow(activeMuscles, pose, intensity)}

      {/* Torso athletic capsule */}
      <line
        x1={pose.neck[0]}
        y1={pose.neck[1]}
        x2={pose.hip[0]}
        y2={pose.hip[1]}
        stroke="#0ea5e9"
        strokeWidth={18 + breatheScale * 2.5}
        strokeLinecap="round"
        opacity="0.28"
      />
      <line
        x1={pose.neck[0]}
        y1={pose.neck[1]}
        x2={pose.hip[0]}
        y2={pose.hip[1]}
        stroke="#e2e8f0"
        strokeWidth={13 + breatheScale * 1.6}
        strokeLinecap="round"
      />

      {/* Front (right) leg */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={pose.hip[0]} y1={pose.hip[1]} x2={pose.kneeR[0]} y2={pose.kneeR[1]} stroke="#22d3ee" strokeWidth="12" />
        <line x1={pose.kneeR[0]} y1={pose.kneeR[1]} x2={pose.ankleR[0]} y2={pose.ankleR[1]} stroke="#38bdf8" strokeWidth="9.5" />
        <circle cx={pose.kneeR[0]} cy={pose.kneeR[1]} r="3.2" fill="#0f111a" stroke="#e2e8f0" strokeWidth="1.5" />
      </g>

      {/* Front (right) arm */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1={pose.shoulderR[0]} y1={pose.shoulderR[1]} x2={pose.elbowR[0]} y2={pose.elbowR[1]} stroke="#22d3ee" strokeWidth="9.5" />
        <line x1={pose.elbowR[0]} y1={pose.elbowR[1]} x2={pose.wristR[0]} y2={pose.wristR[1]} stroke="#7dd3fc" strokeWidth="8" />
        <circle cx={pose.wristR[0]} cy={pose.wristR[1]} r="3.2" fill="#34d399" />
      </g>

      {/* Key joint indicators */}
      <circle cx={pose.shoulderR[0]} cy={pose.shoulderR[1]} r="4" fill="#e2e8f0" />
      <circle cx={pose.hip[0]} cy={pose.hip[1]} r="4" fill="#38bdf8" />

      {/* Head */}
      <circle
        cx={pose.head[0]}
        cy={pose.head[1]}
        r="11.5"
        fill="#0f111a"
        stroke="#e2e8f0"
        strokeWidth="3.5"
      />
      <circle
        cx={pose.head[0] + 4}
        cy={pose.head[1] - 1}
        r="2"
        fill="#22d3ee"
      />
    </g>
  );
}

function renderDetailView(detail: DetailViewSpec): React.ReactNode {
  const goodBox = (
    <g>
      <rect x="14" y="34" width="146" height="122" rx="14" fill="#064e3b" fillOpacity="0.22" stroke="#34d399" strokeOpacity="0.55" strokeWidth="1.8" />
      <circle cx="30" cy="50" r="8" fill="#34d399" />
      <path d="M26 50 L29 53 L34 47" stroke="#0f111a" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="44" y="54" fill="#6ee7b7" fontSize="11" fontWeight="700">Bonne posture</text>
    </g>
  );
  const badBox = (
    <g>
      <rect x="180" y="34" width="146" height="122" rx="14" fill="#7f1d1d" fillOpacity="0.2" stroke="#fb7185" strokeOpacity="0.5" strokeWidth="1.8" />
      <circle cx="196" cy="50" r="8" fill="#fb7185" />
      <path d="M193 47 L199 53 M199 47 L193 53" stroke="#0f111a" strokeWidth="2" strokeLinecap="round" />
      <text x="210" y="54" fill="#fda4af" fontSize="11" fontWeight="700">À éviter</text>
    </g>
  );

  if (detail.kind === 'top_pushup') {
    const isDiamond = detail.variant === 'diamond';
    const isArcher = detail.variant === 'archer';
    const isPike = detail.variant === 'pike';
    const isWyt = detail.variant === 'wyt_top';
    const isSnow = detail.variant === 'snow_angel_top';

    if (isWyt) {
      return (
        <g>
          {goodBox}
          {badBox}
          {/* Good W Y T top view */}
          <g stroke="#34d399" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M40 94 L52 114 L62 100 L72 114 L84 94" />
            <path d="M98 84 L112 104 L126 84 M112 104 L112 126" />
          </g>
          <text x="87" y="144" textAnchor="middle" fill="#a7f3d0" fontSize="10">W → Y → T · épaules basses</text>
          {/* Bad shrugged shoulders */}
          <g stroke="#fb7185" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M220 92 L253 84 L286 92 M253 84 L253 124" />
          </g>
          <circle cx="253" cy="76" r="8" fill="#0f111a" stroke="#fb7185" strokeWidth="3" />
          <text x="253" y="144" textAnchor="middle" fill="#fecdd3" fontSize="10">Épaules haussées</text>
        </g>
      );
    }

    if (isSnow) {
      return (
        <g>
          {goodBox}
          {badBox}
          <path d="M50 78 A44 44 0 0 0 124 78" stroke="#34d399" strokeWidth="2.5" strokeDasharray="4 4" fill="none" />
          <line x1="87" y1="74" x2="87" y2="128" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
          <circle cx="87" cy="74" r="9" fill="#0f111a" stroke="#34d399" strokeWidth="3" />
          <line x1="87" y1="90" x2="48" y2="112" stroke="#34d399" strokeWidth="6" strokeLinecap="round" />
          <line x1="87" y1="90" x2="126" y2="112" stroke="#34d399" strokeWidth="6" strokeLinecap="round" />
          <text x="87" y="146" textAnchor="middle" fill="#a7f3d0" fontSize="10">Arc lent • paumes ciel</text>
          <line x1="253" y1="74" x2="253" y2="128" stroke="#e2e8f0" strokeWidth="10" strokeLinecap="round" />
          <line x1="253" y1="90" x2="220" y2="82" stroke="#fb7185" strokeWidth="6" strokeLinecap="round" />
          <line x1="253" y1="90" x2="286" y2="82" stroke="#fb7185" strokeWidth="6" strokeLinecap="round" />
          <text x="253" y="146" textAnchor="middle" fill="#fecdd3" fontSize="10">Élan rapide • cou haut</text>
        </g>
      );
    }

    return (
      <g>
        {goodBox}
        {badBox}
        {/* Good top-down pushup: 45° elbow arrow */}
        <line x1="87" y1="78" x2="87" y2="128" stroke="#e2e8f0" strokeWidth="12" strokeLinecap="round" />
        <circle cx="87" cy="70" r="8.5" fill="#0f111a" stroke="#34d399" strokeWidth="3" />
        {isDiamond ? (
          <>
            <polyline points="87,88 64,104 82,102" stroke="#34d399" strokeWidth="6" strokeLinecap="round" fill="none" />
            <polyline points="87,88 110,104 92,102" stroke="#34d399" strokeWidth="6" strokeLinecap="round" fill="none" />
            <text x="87" y="146" textAnchor="middle" fill="#a7f3d0" fontSize="10">Mains sous sternum</text>
          </>
        ) : isArcher ? (
          <>
            <polyline points="87,88 62,104 48,96" stroke="#34d399" strokeWidth="6" strokeLinecap="round" fill="none" />
            <line x1="87" y1="88" x2="136" y2="90" stroke="#22d3ee" strokeWidth="6" strokeLinecap="round" />
            <text x="87" y="146" textAnchor="middle" fill="#a7f3d0" fontSize="10">1 plié · 1 tendu</text>
          </>
        ) : isPike ? (
          <>
            <polygon points="87,70 58,98 116,98" fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="4 3" />
            <circle cx="58" cy="98" r="5" fill="#34d399" />
            <circle cx="116" cy="98" r="5" fill="#34d399" />
            <text x="87" y="146" textAnchor="middle" fill="#a7f3d0" fontSize="10">Triangle tête devant</text>
          </>
        ) : (
          <>
            <polyline points="87,88 58,108 48,96" stroke="#34d399" strokeWidth="6" strokeLinecap="round" fill="none" />
            <polyline points="87,88 116,108 126,96" stroke="#34d399" strokeWidth="6" strokeLinecap="round" fill="none" />
            <text x="87" y="146" textAnchor="middle" fill="#a7f3d0" fontSize="10">Coudes à 45° (flèche)</text>
          </>
        )}
        {/* Bad top-down pushup: 90° T shape */}
        <line x1="253" y1="78" x2="253" y2="128" stroke="#e2e8f0" strokeWidth="12" strokeLinecap="round" />
        <circle cx="253" cy="70" r="8.5" fill="#0f111a" stroke="#fb7185" strokeWidth="3" />
        <line x1="208" y1="88" x2="298" y2="88" stroke="#fb7185" strokeWidth="6" strokeLinecap="round" />
        <text x="253" y="146" textAnchor="middle" fill="#fecdd3" fontSize="10">Coudes en T (90°)</text>
      </g>
    );
  }

  if (detail.kind === 'front_legs') {
    const isSingle = detail.variant === 'single_bridge_level';
    return (
      <g>
        {goodBox}
        {badBox}
        {isSingle ? (
          <>
            <line x1="48" y1="102" x2="126" y2="102" stroke="#34d399" strokeWidth="5" strokeLinecap="round" />
            <circle cx="62" cy="102" r="5" fill="#22d3ee" />
            <circle cx="112" cy="102" r="5" fill="#22d3ee" />
            <text x="87" y="144" textAnchor="middle" fill="#a7f3d0" fontSize="10">Hanches à plat</text>
            <line x1="214" y1="90" x2="292" y2="116" stroke="#fb7185" strokeWidth="5" strokeLinecap="round" />
            <text x="253" y="144" textAnchor="middle" fill="#fecdd3" fontSize="10">Bassin qui bascule</text>
          </>
        ) : (
          <>
            {/* Good knee alignment */}
            <line x1="58" y1="78" x2="116" y2="78" stroke="#e2e8f0" strokeWidth="9" strokeLinecap="round" />
            <polyline points="64,82 54,108 58,132" stroke="#34d399" strokeWidth="7" strokeLinecap="round" fill="none" />
            <polyline points="110,82 120,108 116,132" stroke="#34d399" strokeWidth="7" strokeLinecap="round" fill="none" />
            <text x="87" y="148" textAnchor="middle" fill="#a7f3d0" fontSize="10">Axe genoux = orteils</text>
            {/* Bad knee valgus */}
            <line x1="224" y1="78" x2="282" y2="78" stroke="#e2e8f0" strokeWidth="9" strokeLinecap="round" />
            <polyline points="230,82 246,108 224,132" stroke="#fb7185" strokeWidth="7" strokeLinecap="round" fill="none" />
            <polyline points="276,82 260,108 282,132" stroke="#fb7185" strokeWidth="7" strokeLinecap="round" fill="none" />
            <text x="253" y="148" textAnchor="middle" fill="#fecdd3" fontSize="10">Genoux qui rentrent</text>
          </>
        )}
      </g>
    );
  }

  if (detail.kind === 'grip_front') {
    const isChin = detail.variant === 'chinup_supinated';
    return (
      <g>
        {goodBox}
        {badBox}
        <line x1="34" y1="78" x2="140" y2="78" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        <circle cx={isChin ? 68 : 54} cy="78" r="7" fill="#34d399" />
        <circle cx={isChin ? 106 : 120} cy="78" r="7" fill="#34d399" />
        <line x1={isChin ? 68 : 54} y1="85" x2="72" y2="122" stroke="#22d3ee" strokeWidth="5.5" strokeLinecap="round" />
        <line x1={isChin ? 106 : 120} y1="85" x2="102" y2="122" stroke="#22d3ee" strokeWidth="5.5" strokeLinecap="round" />
        <text x="87" y="144" textAnchor="middle" fill="#a7f3d0" fontSize="10">
          {isChin ? 'Paumes face · largeur épaules' : 'Prise stable · épaules basses'}
        </text>
        <line x1="200" y1="78" x2="306" y2="78" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
        <circle cx="238" cy="78" r="7" fill="#fb7185" />
        <circle cx="268" cy="78" r="7" fill="#fb7185" />
        <path d="M232 102 Q253 128 274 102" stroke="#fb7185" strokeWidth="4" fill="none" strokeDasharray="4 3" />
        <text x="253" y="144" textAnchor="middle" fill="#fecdd3" fontSize="10">Élan / épaules haussées</text>
      </g>
    );
  }

  // Default: posture_compare (straight spine vs arched/rounded spine)
  return (
    <g>
      {goodBox}
      {badBox}
      {/* Good straight line */}
      <line x1="40" y1="112" x2="132" y2="92" stroke="#34d399" strokeWidth="8" strokeLinecap="round" />
      <line x1="36" y1="112" x2="138" y2="88" stroke="#a7f3d0" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="136" cy="86" r="8" fill="#0f111a" stroke="#34d399" strokeWidth="3" />
      <text x="87" y="144" textAnchor="middle" fill="#a7f3d0" fontSize="10">Colonne neutre alignée</text>
      {/* Bad sagging/arched spine */}
      <path d="M208 98 Q253 132 298 92" stroke="#fb7185" strokeWidth="8" strokeLinecap="round" fill="none" />
      <circle cx="302" cy="86" r="8" fill="#0f111a" stroke="#fb7185" strokeWidth="3" />
      <text x="253" y="144" textAnchor="middle" fill="#fecdd3" fontSize="10">Dos creusé / arrondi</text>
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
  viewMode: controlledViewMode,
  activePhaseIndex: controlledPhaseIdx,
  onPhaseChange,
  onTogglePlay,
}) => {
  const anim = useMemo(() => getExerciseAnimation(exerciseId), [exerciseId]);
  const [localPlaying, setLocalPlaying] = useState(true);
  const [localPhaseIdx, setLocalPhaseIdx] = useState(0);
  const [interpT, setInterpT] = useState(0);
  const [breatheWave, setBreatheWave] = useState(0);

  const isPlaying = controlledPlaying ?? localPlaying;
  const viewMode: DiagramViewMode = controlledViewMode ?? 'overview';
  const currentPhaseIdx =
    controlledPhaseIdx !== undefined ? controlledPhaseIdx : localPhaseIdx;

  // Reset internal phase when exercise changes
  useEffect(() => {
    setLocalPhaseIdx(0);
    setInterpT(0);
    onPhaseChange?.(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exerciseId]);

  const phaseRef = useRef(currentPhaseIdx);
  const elapsedRef = useRef(0);
  const lastTsRef = useRef<number | null>(null);
  const breathElapsedRef = useRef(0);

  useEffect(() => {
    phaseRef.current = currentPhaseIdx;
    if (!isPlaying) {
      setInterpT(0);
      elapsedRef.current = 0;
      lastTsRef.current = null;
    }
  }, [currentPhaseIdx, isPlaying]);

  useEffect(() => {
    if (!isPlaying || viewMode !== 'overview') {
      lastTsRef.current = null;
      return;
    }

    let rafId = 0;
    const phases = anim.phases;
    const count = phases.length;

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
      const dt = rawDt * speed;

      breathElapsedRef.current += rawDt;
      setBreatheWave(Math.sin(breathElapsedRef.current / 650) * 0.5 + 0.5);

      const curIdx = phaseRef.current % count;
      const dur = Math.max(350, phases[curIdx].durationMs);
      elapsedRef.current += dt;

      if (elapsedRef.current >= dur) {
        elapsedRef.current = elapsedRef.current - dur;
        const nextIdx = (curIdx + 1) % count;
        phaseRef.current = nextIdx;
        setLocalPhaseIdx(nextIdx);
        onPhaseChange?.(nextIdx);
        setInterpT(0);
      } else {
        setInterpT(elapsedRef.current / dur);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastTsRef.current = null;
    };
  }, [anim, isPlaying, speed, viewMode, onPhaseChange]);

  const safePhaseIdx = currentPhaseIdx % anim.phases.length;
  const nextPhaseIdx = (safePhaseIdx + 1) % anim.phases.length;
  const phase = anim.phases[safePhaseIdx];
  const nextPhase = anim.phases[nextPhaseIdx];

  const livePose = useMemo(
    () => (isPlaying ? interpolatePose(phase.pose, nextPhase.pose, interpT) : phase.pose),
    [isPlaying, phase.pose, nextPhase.pose, interpT]
  );

  const liveEffort = isPlaying
    ? lerp(phase.effortIntensity, nextPhase.effortIntensity, easeInOutSine(interpT))
    : phase.effortIntensity;

  const breathStyle = BREATH_STYLES[phase.breath];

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
      className={`relative overflow-hidden rounded-2xl border border-slate-700/70 bg-gradient-to-b from-[#0b101d] to-[#0f1422] ${
        compact ? 'cursor-pointer active:scale-[0.99]' : ''
      } ${className}`}
    >
      {/* Top overlay badges */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2 z-10 flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm ${breathStyle.bg} ${breathStyle.text} ${breathStyle.border}`}
        >
          <Wind className="h-3 w-3" />
          {viewMode === 'detail' ? anim.detailView.title : phase.breathLabel}
        </span>
        {viewMode === 'overview' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] font-bold text-slate-300 backdrop-blur-sm">
            {compact ? (
              isPlaying ? (
                <Pause className="h-2.5 w-2.5 text-cyan-400" />
              ) : (
                <Play className="h-2.5 w-2.5 text-amber-300" />
              )
            ) : null}
            {safePhaseIdx + 1}/{anim.phases.length} · {phase.shortLabel}
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 340 190"
        preserveAspectRatio="xMidYMid meet"
        className={`block w-full ${compact ? 'h-36 sm:h-40' : 'h-56 sm:h-64'}`}
        role="img"
        aria-label={`Animation biomécanique — ${phase.shortLabel}`}
      >
        <defs>
          <filter id="pf-muscle-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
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

        {viewMode === 'overview' ? (
          <>
            {renderProps(anim.props, livePose)}

            {/* Alignment guide line */}
            {phase.guideLine && (
              <polyline
                points={phase.guideLine
                  .filter((k): k is keyof ArticulatedPose => Boolean(k))
                  .map((k) => `${livePose[k][0]},${livePose[k][1]}`)
                  .join(' ')}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.8"
                strokeDasharray="5 4"
                opacity="0.72"
              />
            )}

            {/* Athletic silhouette + muscle glow */}
            {renderAthleticSilhouette(
              livePose,
              anim.isIsometric ? breatheWave : 0.15,
              anim.activeMuscles,
              liveEffort
            )}

            {/* Dynamic trajectory arrow */}
            {phase.arrow && (
              <line
                x1={phase.arrow.from[0]}
                y1={phase.arrow.from[1]}
                x2={phase.arrow.to[0]}
                y2={phase.arrow.to[1]}
                stroke="#34d399"
                strokeWidth="2.5"
                strokeLinecap="round"
                markerEnd="url(#pf-traj-arrow)"
                opacity="0.9"
              />
            )}
          </>
        ) : (
          renderDetailView(anim.detailView)
        )}
      </svg>

      {/* Bottom micro caption in detail mode */}
      {viewMode === 'detail' && !compact && (
        <div className="space-y-1.5 border-t border-slate-800/80 bg-[#0b0f1b]/95 px-3 py-2.5 text-[11px]">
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
