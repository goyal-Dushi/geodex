import { Maximize2, Pause, Play } from 'lucide-react';

interface SimulationMinimizedBarProps {
  isRunning: boolean;
  currentStep: number;
  totalSteps: number;
  vehicleLabel: string;
  onExpand: () => void;
  onTogglePlay: () => void;
}

/**
 * Compact collapsed bar shown in the top-left of the Command Center map
 * when the Simulation Studio panel is minimized.
 */
export function SimulationMinimizedBar({
  isRunning,
  currentStep,
  totalSteps,
  vehicleLabel,
  onExpand,
  onTogglePlay,
}: SimulationMinimizedBarProps) {
  return (
    <div className="pointer-events-auto flex w-72 items-center justify-between gap-2 rounded-lg border border-surface-stroke bg-surface-card/90 px-3 py-2 shadow-xl backdrop-blur-md">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-text-primary">{vehicleLabel}</p>
        <p className="font-mono text-[11px] text-text-muted">
          Step {currentStep} / {totalSteps} • {isRunning ? 'SIMULATING' : 'IDLE'}
        </p>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isRunning ? 'Pause simulation' : 'Play simulation'}
          className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-on-primary transition-colors hover:bg-primary/90"
        >
          {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand simulation studio"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-surface-stroke text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
