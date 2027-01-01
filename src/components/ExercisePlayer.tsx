import { forwardRef,useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play } from 'lucide-react';
import { getExerciseAnimation } from '../data/exerciseAnimations';
import { prefersReducedMotion } from '../lib/motion';
import { CameraAngle } from '../types';
import { IconButton } from '../ui/Button';
import { Chip, Segmented } from '../ui/Controls';
import { ExerciseDiagram } from './ExerciseDiagram';

export interface ExercisePlayerHandle {
  /** Pauses on the start of a phase */
  showPhase: (index: number) => void;
}

interface ExercisePlayerProps {
  exerciseId: string;
  onPhaseChange?: (index: number) => void;
}

type Speed = 0.5 | 1 | 1.5;

/** Tutorial player: stage, camera angles, play/pause, speed, guides and phases. */
export const ExercisePlayer = forwardRef<ExercisePlayerHandle, ExercisePlayerProps>(
  ({ exerciseId, onPhaseChange }, ref) => {
    const [playing, setPlaying] = useState(() => !prefersReducedMotion());
    const [speed, setSpeed] = useState<Speed>(1);
    const [angle, setAngle] = useState<CameraAngle>('side');
    const [guides, setGuides] = useState(true);
    const [progress, setProgress] = useState(0);
    const [phase, setPhase] = useState(0);
    const phaseRef = useRef(0);

    const anim = useMemo(() => getExerciseAnimation(exerciseId), [exerciseId]);
    const phaseStarts = useMemo(() => {
      const durations = anim.phases.map((p) => Math.max(300, p.durationMs));
      const total = durations.reduce((sum, d) => sum + d, 0);
      let elapsed = 0;
      return durations.map((d) => {
        const start = elapsed / total;
        elapsed += d;
        return start;
      });
    }, [anim]);

    const updatePhase = useCallback(
      (index: number) => {
        if (phaseRef.current === index) return;
        phaseRef.current = index;
        setPhase(index);
        onPhaseChange?.(index);
      },
      [onPhaseChange]
    );

    const showPhase = useCallback(
      (index: number) => {
        setPlaying(false);
        setProgress(phaseStarts[index] ?? 0);
        updatePhase(index);
      },
      [phaseStarts, updatePhase]
    );

    useImperativeHandle(ref, () => ({ showPhase }), [showPhase]);

    const handleProgress = useCallback(
      (value: number, index: number) => {
        setProgress(value);
        updatePhase(index);
      },
      [updatePhase]
    );

    return (
      <div className="space-y-3">
        <ExerciseDiagram
          exerciseId={exerciseId}
          isPlaying={playing}
          speed={speed}
          angle={angle}
          showGuides={guides}
          cycleProgress={progress}
          onProgressChange={handleProgress}
        />

        <Segmented<CameraAngle>
          label="Angle de vue"
          size="sm"
          value={angle}
          onChange={setAngle}
          options={[
            { value: 'side', label: 'Profil' },
            { value: 'front', label: 'Face' },
            { value: 'top_or_3q', label: anim.thirdViewMode === 'top' ? 'Dessus' : 'Vue 3/4' },
            { value: 'good_vs_bad', label: 'Bon/Erreur' },
          ]}
        />

        <div className="flex items-center gap-2.5">
          <IconButton
            icon={playing ? Pause : Play}
            label={playing ? 'Pause' : 'Lecture'}
            tone="accent"
            onClick={() => setPlaying((value) => !value)}
          />
          <Segmented<Speed>
            label="Vitesse"
            size="sm"
            className="flex-1"
            value={speed}
            onChange={setSpeed}
            options={[
              { value: 0.5, label: '0,5×' },
              { value: 1, label: '1×' },
              { value: 1.5, label: '1,5×' },
            ]}
          />
          <Chip selected={guides} icon={guides ? Eye : EyeOff} onClick={() => setGuides((value) => !value)}>
            Repères
          </Chip>
        </div>

        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Phases du mouvement">
          {anim.phases.map((p, index) => (
            <Chip key={p.id} selected={phase === index} onClick={() => showPhase(index)} className="tnum w-full">
              <span className="truncate">
                {index + 1}. {p.shortLabel}
              </span>
            </Chip>
          ))}
        </div>
      </div>
    );
  }
);
ExercisePlayer.displayName = 'ExercisePlayer';
