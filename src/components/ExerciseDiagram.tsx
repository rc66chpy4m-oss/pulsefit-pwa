import React from 'react';
import { DiagramKey } from '../types';

interface ExerciseDiagramProps {
  diagramKey: DiagramKey;
  className?: string;
}

const ARROW_DEF = (
  <defs>
    <marker id="pf-arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399" />
    </marker>
    <marker id="pf-arrow-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
    </marker>
  </defs>
);

const JOINT = (cx: number, cy: number, color = '#22d3ee', r = 3.5) => (
  <circle cx={cx} cy={cy} r={r} fill={color} />
);

const GHOST = '#475569';
const ACTIVE = '#22d3ee';
const ACCENT = '#34d399';
const FLOOR = '#334155';
const PROP = '#64748b';

function renderPose(key: DiagramKey): React.ReactNode {
  switch (key) {
    case 'pushup':
      return (
        <>
          <line x1="20" y1="145" x2="300" y2="145" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Ghost top position */}
          <g stroke={GHOST} strokeWidth="5" strokeLinecap="round" strokeDasharray="5 4" fill="none" opacity="0.55">
            <line x1="78" y1="139" x2="196" y2="96" />
            <line x1="196" y1="96" x2="210" y2="142" />
            <circle cx="222" cy="84" r="10" />
          </g>
          {/* Active bottom position */}
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="78" y1="140" x2="198" y2="124" />
            <polyline points="196,124 186,133 210,142" />
          </g>
          <circle cx="222" cy="118" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          {JOINT(196, 124, ACCENT, 4)}
          {JOINT(142, 132, '#38bdf8', 3.5)}
          {/* Arrow down/up */}
          <line x1="252" y1="84" x2="252" y2="126" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Coudes à 45° • Corps gainé</text>
        </>
      );

    case 'pushup_incline':
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Chair/bench */}
          <rect x="208" y="96" width="58" height="10" rx="3" fill={PROP} />
          <line x1="216" y1="106" x2="216" y2="148" stroke={PROP} strokeWidth="5" strokeLinecap="round" />
          <line x1="258" y1="106" x2="258" y2="148" stroke={PROP} strokeWidth="5" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="82" y1="143" x2="198" y2="82" />
            <line x1="198" y1="82" x2="220" y2="96" />
          </g>
          <circle cx="218" cy="68" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="170" y1="52" x2="195" y2="80" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="155" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Mains sur support stable</text>
        </>
      );

    case 'pushup_knee':
      return (
        <>
          <line x1="20" y1="145" x2="300" y2="145" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="90" y1="141" x2="120" y2="141" />
            <line x1="120" y1="141" x2="196" y2="106" />
            <polyline points="196,106 184,124 214,142" />
          </g>
          <circle cx="218" cy="96" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          {JOINT(120, 141, ACCENT, 4)}
          <line x1="248" y1="88" x2="248" y2="126" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Ligne genoux → hanches → épaules</text>
        </>
      );

    case 'pushup_wall':
      return (
        <>
          <line x1="20" y1="150" x2="240" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <line x1="240" y1="30" x2="240" y2="150" stroke={PROP} strokeWidth="6" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="148" y1="146" x2="188" y2="72" />
            <polyline points="188,72 212,84 238,76" />
          </g>
          <circle cx="198" cy="54" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="176" y1="68" x2="210" y2="68" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="135" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Poussée douce contre le mur</text>
        </>
      );

    case 'pushup_pike':
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="92,144 148,54 202,110 218,144" />
          </g>
          <circle cx="206" cy="126" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="238" y1="92" x2="238" y2="132" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">V inversé • Tête devant les mains</text>
        </>
      );

    case 'pushup_archer':
      return (
        <>
          <line x1="20" y1="145" x2="300" y2="145" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="160" y1="62" x2="160" y2="122" />
            <line x1="160" y1="80" x2="236" y2="90" />
            <polyline points="160,80 120,76 108,108" />
            <line x1="160" y1="122" x2="145" y2="144" />
            <line x1="160" y1="122" x2="175" y2="144" />
          </g>
          <circle cx="152" cy="54" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="140" y1="36" x2="108" y2="36" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">1 bras plie, l’autre reste tendu</text>
        </>
      );

    case 'dips':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <rect x="76" y="88" width="52" height="10" rx="3" fill={PROP} />
          <line x1="84" y1="98" x2="84" y2="150" stroke={PROP} strokeWidth="5" />
          <line x1="120" y1="98" x2="120" y2="150" stroke={PROP} strokeWidth="5" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="124,88 134,114 148,118 202,118 222,146" />
          </g>
          <circle cx="148" cy="64" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="148" y1="74" x2="148" y2="116" stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" />
          <line x1="250" y1="86" x2="250" y2="126" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="175" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Dos proche chaise • Coudes à 90°</text>
        </>
      );

    case 'superman':
      return (
        <>
          <line x1="20" y1="138" x2="300" y2="138" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M74 102 Q155 148 232 104" />
          </g>
          <circle cx="244" cy="96" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="242" y1="98" x2="274" y2="88" stroke={ACTIVE} strokeWidth="5" strokeLinecap="round" />
          <line x1="68" y1="84" x2="68" y2="108" stroke={ACCENT} strokeWidth="2.5" markerStart="url(#pf-arrow)" />
          <line x1="274" y1="70" x2="274" y2="94" stroke={ACCENT} strokeWidth="2.5" markerStart="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Léger décollement • Nuque longue</text>
        </>
      );

    case 'wyt':
      return (
        <>
          <line x1="20" y1="145" x2="300" y2="145" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Top-down minimalist W Y T icons */}
          {[
            { cx: 76, label: 'W', path: 'M52,70 L64,96 L76,78 L88,96 L100,70' },
            { cx: 160, label: 'Y', path: 'M136,58 L160,88 L184,58 M160,88 L160,118' },
            { cx: 244, label: 'T', path: 'M214,84 L274,84 M244,84 L244,118' },
          ].map((item) => (
            <g key={item.label}>
              <path d={item.path} stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              <circle cx={item.cx} cy="64" r="7" fill="#0f111a" stroke={ACCENT} strokeWidth="3" />
              <text x={item.cx} y="135" textAnchor="middle" fill="#e2e8f0" fontSize="14" fontWeight="700">{item.label}</text>
            </g>
          ))}
          <text x="160" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Vue du dessus • Serre les omoplates</text>
        </>
      );

    case 'wall_angel':
      return (
        <>
          <line x1="160" y1="30" x2="160" y2="154" stroke={PROP} strokeWidth="4" strokeDasharray="6 4" opacity="0.5" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="160" y1="68" x2="160" y2="122" />
            <polyline points="116,58 116,86 160,86 204,86 204,58" />
            <line x1="160" y1="122" x2="144" y2="152" />
            <line x1="160" y1="122" x2="176" y2="152" />
          </g>
          <circle cx="160" cy="52" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="94" y1="90" x2="94" y2="48" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <line x1="226" y1="90" x2="226" y2="48" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">Dos & lombaires collés au mur</text>
        </>
      );

    case 'towel_pull':
      return (
        <>
          <line x1="20" y1="145" x2="300" y2="145" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Seated isometric pull */}
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="112" y1="140" x2="224" y2="140" />
            <line x1="112" y1="140" x2="100" y2="82" />
            <polyline points="104,90 132,102 152,98" />
          </g>
          <line x1="152" y1="98" x2="224" y2="132" stroke={ACCENT} strokeWidth="3.5" strokeDasharray="4 2" />
          <circle cx="96" cy="64" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="138" y1="74" x2="96" y2="74" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Dos droit • Tire les coudes en arrière</text>
        </>
      );

    case 'table_row':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Table */}
          <rect x="82" y="64" width="150" height="10" rx="3" fill={PROP} />
          <line x1="94" y1="74" x2="94" y2="150" stroke={PROP} strokeWidth="5" />
          <line x1="220" y1="74" x2="220" y2="150" stroke={PROP} strokeWidth="5" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="128" y1="112" x2="238" y2="145" />
            <polyline points="134,110 144,90 156,74" />
          </g>
          <circle cx="116" cy="100" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="168" y1="118" x2="168" y2="82" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Tire la poitrine vers le bord</text>
        </>
      );

    case 'pullup':
      return (
        <>
          <line x1="95" y1="36" x2="225" y2="36" stroke={PROP} strokeWidth="7" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="128,38 122,68 144,82" />
            <polyline points="192,38 198,68 176,82" />
            <line x1="160" y1="76" x2="160" y2="122" />
            <line x1="160" y1="122" x2="150" y2="156" />
            <line x1="160" y1="122" x2="170" y2="156" />
          </g>
          <circle cx="160" cy="60" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="234" y1="102" x2="234" y2="54" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="22" textAnchor="middle" fill="#94a3b8" fontSize="11">Menton au-dessus • Descente lente</text>
        </>
      );

    case 'squat':
    case 'squat_jump':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          {/* Ghost standing */}
          <g stroke={GHOST} strokeWidth="5" strokeDasharray="5 4" strokeLinecap="round" fill="none" opacity="0.45">
            <line x1="112" y1="60" x2="112" y2="104" />
            <line x1="112" y1="104" x2="112" y2="148" />
            <circle cx="112" cy="46" r="10" />
          </g>
          {/* Active squat */}
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="168,146 184,114 142,114 162,72" />
            <line x1="162" y1="78" x2="206" y2="82" />
          </g>
          <circle cx="170" cy="56" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          {key === 'squat_jump' ? (
            <line x1="238" y1="126" x2="238" y2="46" stroke={ACCENT} strokeWidth="3" markerEnd="url(#pf-arrow)" />
          ) : (
            <line x1="234" y1="74" x2="234" y2="122" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          )}
          <text x="160" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">
            {key === 'squat_jump' ? 'Impulsion explosive • Réception douce' : 'Talons au sol • Cuisses parallèles'}
          </text>
        </>
      );

    case 'lunge':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="104,144 128,144 144,110 188,110 194,146" />
            <line x1="144" y1="110" x2="146" y2="66" />
          </g>
          <circle cx="148" cy="50" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="226" y1="78" x2="226" y2="122" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Deux angles à 90° • Buste droit</text>
        </>
      );

    case 'bulgarian_squat':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <rect x="64" y="106" width="44" height="10" rx="3" fill={PROP} />
          <line x1="72" y1="116" x2="72" y2="150" stroke={PROP} strokeWidth="5" />
          <line x1="100" y1="116" x2="100" y2="150" stroke={PROP} strokeWidth="5" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="100,106 130,132 146,104 196,104 202,146" />
            <line x1="146" y1="104" x2="158" y2="62" />
          </g>
          <circle cx="164" cy="48" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="175" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Poids sur la jambe avant</text>
        </>
      );

    case 'glute_bridge':
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="86,144 176,94 212,144" />
          </g>
          <circle cx="72" cy="136" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="158" y1="138" x2="158" y2="104" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Serre les fessiers 2s en haut</text>
        </>
      );

    case 'wall_sit':
      return (
        <>
          <line x1="104" y1="32" x2="104" y2="150" stroke={PROP} strokeWidth="6" strokeLinecap="round" />
          <line x1="104" y1="150" x2="260" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="116,66 116,108 168,108 168,146" />
          </g>
          <circle cx="122" cy="48" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="190" y="54" fill={ACCENT} fontSize="12" fontWeight="700">90°</text>
          <text x="175" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Dos plaqué • Respiration calme</text>
        </>
      );

    case 'calf_raise':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="156" y1="58" x2="156" y2="98" />
            <polyline points="156,98 156,136 172,146" />
          </g>
          <circle cx="156" cy="42" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="196" y1="142" x2="196" y2="108" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">Monte haut • Descente 3s</text>
        </>
      );

    case 'pistol_squat':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <line x1="224" y1="36" x2="224" y2="150" stroke={PROP} strokeWidth="5" opacity="0.7" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="150,146 168,120 132,126 146,84" />
            <line x1="132" y1="126" x2="206" y2="122" />
            <line x1="146" y1="90" x2="222" y2="86" />
          </g>
          <circle cx="152" cy="68" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="150" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Assistance légère • Talon ancré</text>
        </>
      );

    case 'plank':
      return (
        <>
          <line x1="20" y1="144" x2="300" y2="144" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="76" y1="138" x2="206" y2="110" />
            <polyline points="206,110 202,138 228,138" />
          </g>
          <circle cx="222" cy="96" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="74" y1="126" x2="208" y2="96" stroke={ACCENT} strokeWidth="2" strokeDasharray="5 4" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Alignement parfait • Fessiers serrés</text>
        </>
      );

    case 'side_plank':
      return (
        <>
          <line x1="20" y1="146" x2="300" y2="146" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="88" y1="140" x2="206" y2="92" />
            <line x1="206" y1="92" x2="210" y2="142" />
            <line x1="206" y1="92" x2="206" y2="52" />
          </g>
          <circle cx="224" cy="80" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="150" y1="140" x2="150" y2="118" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="26" textAnchor="middle" fill="#94a3b8" fontSize="11">Hanches hautes • Obliques gainés</text>
        </>
      );

    case 'dead_bug':
      return (
        <>
          <line x1="20" y1="140" x2="300" y2="140" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="100" y1="132" x2="190" y2="132" />
            <polyline points="190,132 192,92 228,92" />
            <line x1="112" y1="132" x2="112" y2="82" />
            <line x1="190" y1="132" x2="254" y2="124" />
          </g>
          <circle cx="84" cy="126" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="146" y1="112" x2="146" y2="132" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Bas du dos collé au sol</text>
        </>
      );

    case 'hollow_body':
      return (
        <>
          <line x1="20" y1="142" x2="300" y2="142" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <path d="M72 96 Q160 158 248 98" stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" fill="none" />
          <circle cx="96" cy="108" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Forme de banane • Lombaires plaquées</text>
        </>
      );

    case 'leg_raise':
      return (
        <>
          <line x1="20" y1="144" x2="300" y2="144" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={GHOST} strokeWidth="5" strokeDasharray="5 4" fill="none" opacity="0.5">
            <line x1="176" y1="134" x2="246" y2="120" />
          </g>
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" fill="none">
            <line x1="94" y1="136" x2="176" y2="136" />
            <line x1="176" y1="136" x2="184" y2="66" />
          </g>
          <circle cx="78" cy="130" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <path d="M236 112 A60 60 0 0 0 198 68" stroke={ACCENT} strokeWidth="2.5" fill="none" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Descente lente sans cambrer</text>
        </>
      );

    case 'bird_dog':
      return (
        <>
          <line x1="20" y1="144" x2="300" y2="144" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="116" y1="98" x2="196" y2="98" />
            <line x1="126" y1="98" x2="126" y2="140" />
            <line x1="190" y1="98" x2="190" y2="140" />
            <line x1="196" y1="98" x2="256" y2="92" />
            <line x1="116" y1="98" x2="58" y2="94" />
          </g>
          <circle cx="206" cy="84" r="9" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="56" y1="78" x2="256" y2="78" stroke={ACCENT} strokeWidth="2" strokeDasharray="5 4" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Bras & jambe opposés alignés</text>
        </>
      );

    case 'mountain_climber':
      return (
        <>
          <line x1="20" y1="144" x2="300" y2="144" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="126" y1="118" x2="206" y2="92" />
            <line x1="206" y1="92" x2="206" y2="140" />
            <polyline points="126,118 164,126 154,140" />
            <line x1="126" y1="118" x2="72" y2="140" />
          </g>
          <circle cx="222" cy="80" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="138" y1="132" x2="178" y2="122" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Bassin bas • Épaules au-dessus des mains</text>
        </>
      );

    case 'l_sit':
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="142" y1="74" x2="142" y2="112" />
            <line x1="142" y1="86" x2="142" y2="144" />
            <polyline points="142,112 182,112 188,128" />
          </g>
          <circle cx="142" cy="58" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Bras verrouillés • Genoux groupés</text>
        </>
      );

    case 'burpee_silent':
    case 'jumping_jack':
      return (
        <>
          <line x1="20" y1="150" x2="300" y2="150" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <line x1="160" y1="64" x2="160" y2="108" />
            <line x1="160" y1="78" x2="116" y2="46" />
            <line x1="160" y1="78" x2="204" y2="46" />
            <line x1="160" y1="108" x2="128" y2="146" />
            <line x1="160" y1="108" x2="192" y2="146" />
          </g>
          <circle cx="160" cy="48" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">
            {key === 'burpee_silent' ? 'Pas en arrière • Zéro saut' : 'Mouvement fluide et rythmé'}
          </text>
        </>
      );

    case 'cat_cow':
      return (
        <>
          <line x1="20" y1="146" x2="300" y2="146" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M108 102 Q156 62 204 102" />
            <line x1="114" y1="104" x2="114" y2="142" />
            <line x1="198" y1="104" x2="198" y2="142" />
          </g>
          <circle cx="218" cy="108" r="9" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <line x1="156" y1="116" x2="156" y2="76" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" markerStart="url(#pf-arrow)" />
          <text x="160" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Inspire dos creux • Expire dos rond</text>
        </>
      );

    case 'stretch_world':
    case 'hip_flexor_stretch':
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="92,144 134,144 148,110 198,110 206,144" />
            <line x1="148" y1="110" x2="156" y2="62" />
            {key === 'stretch_world' ? (
              <line x1="156" y1="68" x2="192" y2="38" />
            ) : (
              <line x1="156" y1="68" x2="156" y2="36" />
            )}
          </g>
          <circle cx="158" cy="52" r="9" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">Ouverture bassin & colonne</text>
        </>
      );

    case 'ankle_mobility':
      return (
        <>
          <line x1="20" y1="148" x2="230" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <line x1="230" y1="36" x2="230" y2="148" stroke={PROP} strokeWidth="6" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <polyline points="118,144 152,144 176,108 214,108 202,144" />
          </g>
          <line x1="184" y1="90" x2="222" y2="90" stroke={ACCENT} strokeWidth="2.5" markerEnd="url(#pf-arrow)" />
          <text x="130" y="28" textAnchor="middle" fill="#94a3b8" fontSize="11">Genou au mur • Talon collé</text>
        </>
      );

    case 'chest_stretch':
    case 'open_book':
    case 'hamstring_stretch':
    case 'wrist_prep':
    case 'child_pose':
    case 'joint_circles':
    default:
      return (
        <>
          <line x1="20" y1="148" x2="300" y2="148" stroke={FLOOR} strokeWidth="3" strokeLinecap="round" />
          <g stroke={ACTIVE} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {key === 'child_pose' ? (
              <>
                <polyline points="84,142 126,120 176,136 246,142" />
                <circle cx="192" cy="130" r="9" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
              </>
            ) : key === 'hamstring_stretch' ? (
              <>
                <line x1="106" y1="142" x2="228" y2="142" />
                <line x1="106" y1="142" x2="148" y2="86" />
                <circle cx="160" cy="70" r="9" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
              </>
            ) : (
              <>
                <line x1="160" y1="62" x2="160" y2="112" />
                <circle cx="160" cy="46" r="10" fill="#0f111a" stroke={ACTIVE} strokeWidth="4" />
                <circle cx="160" cy="84" r="38" stroke={ACCENT} strokeWidth="2.5" strokeDasharray="6 5" fill="none" />
                <line x1="160" y1="112" x2="142" y2="146" />
                <line x1="160" y1="112" x2="178" y2="146" />
              </>
            )}
          </g>
          <text x="160" y="24" textAnchor="middle" fill="#94a3b8" fontSize="11">
            {key === 'child_pose'
              ? 'Expire longuement • Relâche le dos'
              : key === 'hamstring_stretch'
              ? 'Dos droit • Bascule depuis les hanches'
              : 'Mouvement ample • Respiration fluide'}
          </text>
        </>
      );
  }
}

export const ExerciseDiagram: React.FC<ExerciseDiagramProps> = ({ diagramKey, className = '' }) => {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-700/60 bg-[#0b0e17] p-2 ${className}`}
    >
      <svg
        viewBox="0 0 320 170"
        className="h-auto w-full"
        role="img"
        aria-label="Schéma de posture de l'exercice"
      >
        {ARROW_DEF}
        {renderPose(diagramKey)}
      </svg>
    </div>
  );
};
