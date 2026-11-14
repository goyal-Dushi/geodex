import { Pause, Play, RotateCcw } from 'lucide-react';
import type { PlaybackSpeed } from '@/pages/CommandCenter/hooks/useVehicleSimulator';

interface SimulationPlaybackControlsProps {
  isRunning: boolean;
  currentStep: number;
  totalSteps: number;
  speed: PlaybackSpeed;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
}

const SPEEDS: PlaybackSpeed[] = [1, 5, 10];

/**
 * Speed selector, Play/Pause/Reset actions, and 20-step progress bar for route simulation.
 */
export function SimulationPlaybackControls({
  isRunning,
  currentStep,
  totalSteps,
  speed,
  onChangeSpeed,
  onStart,
  onPause,
  onReset,
}: SimulationPlaybackControlsProps) {
  const progressPct = Math.round((currentStep / totalSteps) * 100);

  return (
    <div className="space-y-2 border-t border-surface-stroke pt-2.5">
      <div className="flex items-center justify-between text-[11px] text-text-secondary">
        <span>Playback Speed</span>
        <div className="flex gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeSpeed(s)}
              className={`rounded px-2 py-0.5 font-mono text-[11px] ${
                speed === s
                  ? 'bg-primary text-on-primary font-semibold'
                  : 'bg-surface-subtle text-text-muted hover:text-text-primary'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={isRunning ? onPause : onStart}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary/90"
        >
          {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isRunning ? 'Pause' : 'Play Route'}
        </button>
        <button
          type="button"
          onClick={onReset}
          aria-label="Reset route playback"
          className="rounded-md border border-surface-stroke bg-bg-primary p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div>
        <div className="flex justify-between font-mono text-[11px] text-text-muted">
          <span>
            Step {currentStep} / {totalSteps}
          </span>
          <span>{progressPct}%</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-stroke">
          <div className="h-full bg-primary transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>
    </div>
  );
}
