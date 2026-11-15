import { memo } from 'react';
import { Crosshair, Hand, Layers, Pentagon, Route } from 'lucide-react';
import type { MapMode } from '@/common/types/api.types';

interface MapModeToolbarProps {
  activeMapMode: MapMode;
  pickStep: 'start' | 'end';
  showGeofences: boolean;
  onChangeMode: (mode: MapMode) => void;
  onToggleGeofences: () => void;
}

const MODE_LABELS: Record<MapMode, string> = {
  pan: 'Select & Pan',
  pick_route: 'Click map to set Start & End coordinates',
  draw_geofence: 'Click vertices to trace a zone; click first vertex to finish',
  manual_teleport: 'Click anywhere on the map to push live GPS coordinates',
};

/**
 * Floating top-right map mode selector and layer toolbar for the Command Center.
 * Displays an explicit instructional banner whenever an interactive cursor mode
 * (`pick_route`, `draw_geofence`, or `manual_teleport`) is active.
 */
export const MapModeToolbar = memo(function MapModeToolbar({
  activeMapMode,
  pickStep,
  showGeofences,
  onChangeMode,
  onToggleGeofences,
}: MapModeToolbarProps) {
  const buttons: { id: MapMode; label: string; icon: typeof Hand }[] = [
    { id: 'pan', label: 'Pan', icon: Hand },
    { id: 'pick_route', label: 'Pick Route', icon: Route },
    { id: 'draw_geofence', label: 'Draw Zone', icon: Pentagon },
    { id: 'manual_teleport', label: 'Teleport', icon: Crosshair },
  ];

  const activeHint =
    activeMapMode === 'pick_route'
      ? `Click map for ${pickStep === 'start' ? 'START' : 'END'} point`
      : MODE_LABELS[activeMapMode];

  return (
    <div className="pointer-events-none absolute top-4 right-4 z-[400] flex flex-col items-end gap-2">
      <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-surface-stroke bg-surface-card/95 p-1 shadow-xl backdrop-blur-md">
        {buttons.map((btn) => {
          const Icon = btn.icon;
          const active = activeMapMode === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => onChangeMode(btn.id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-primary/20 text-accent-lavender'
                  : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{btn.label}</span>
            </button>
          );
        })}

        <div className="mx-1 h-4 w-px bg-surface-stroke" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleGeofences}
          title={showGeofences ? 'Hide geofence boundaries' : 'Show geofence boundaries'}
          className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
            showGeofences
              ? 'bg-primary/15 text-accent-lavender'
              : 'text-text-muted hover:bg-surface-hover hover:text-text-primary'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Zones</span>
        </button>
      </div>

      {activeMapMode !== 'pan' && (
        <div
          role="status"
          className="pointer-events-auto rounded-md border border-primary/40 bg-surface-card/95 px-3 py-1.5 text-xs font-medium text-accent-lavender shadow-lg backdrop-blur-md"
        >
          {activeHint}
        </div>
      )}
    </div>
  );
});
