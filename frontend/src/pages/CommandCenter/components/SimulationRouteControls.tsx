import { Crosshair, Route } from 'lucide-react';
import type { LatLonTuple, MapMode, VehicleSimulationRoute } from '@/common/types/api.types';

interface SimulationRouteControlsProps {
  route: VehicleSimulationRoute | null | undefined;
  activeMapMode: MapMode;
  isRouting?: boolean;
  isRoadRouted?: boolean;
  onChangeMapMode: (mode: MapMode) => void;
  onUpdateCoord: (endpoint: 'start' | 'end', axis: 0 | 1, raw: string) => void;
}

/**
 * Start/end coordinate editors and map click-mode buttons for a selected vehicle route.
 */
export function SimulationRouteControls({
  route,
  activeMapMode,
  isRouting = false,
  isRoadRouted = false,
  onChangeMapMode,
  onUpdateCoord,
}: SimulationRouteControlsProps) {
  const endpointRows: { key: 'start' | 'end'; coords: LatLonTuple | null }[] = [
    { key: 'start', coords: route?.start ?? null },
    { key: 'end', coords: route?.end ?? null },
  ];
  const hasEndpoints = Boolean(route?.start && route?.end);

  return (
    <div className="space-y-2 rounded-md border border-surface-stroke/80 bg-surface-subtle p-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-medium text-text-secondary">Route Coordinates</span>
          {hasEndpoints && (
            <span className="rounded bg-bg-primary px-1.5 py-0.5 font-mono text-[10px] text-text-muted">
              {isRouting ? 'Routing...' : isRoadRouted ? 'Road-snapped' : 'Direct'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChangeMapMode(activeMapMode === 'pick_route' ? 'pan' : 'pick_route')}
          className="inline-flex items-center gap-1 rounded bg-primary/15 px-2 py-1 text-[11px] font-medium text-accent-lavender hover:bg-primary/25"
        >
          <Route className="h-3 w-3" aria-hidden="true" />
          Pick on Map
        </button>
      </div>

      {endpointRows.map(({ key, coords }) => (
        <div key={key} className="grid grid-cols-2 gap-1.5">
          <input
            type="number"
            step="0.0001"
            aria-label={`${key} latitude`}
            placeholder={`${key} lat`}
            value={coords?.[0] ?? ''}
            onChange={(e) => onUpdateCoord(key, 0, e.target.value)}
            className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-[11px] text-text-primary"
          />
          <input
            type="number"
            step="0.0001"
            aria-label={`${key} longitude`}
            placeholder={`${key} lon`}
            value={coords?.[1] ?? ''}
            onChange={(e) => onUpdateCoord(key, 1, e.target.value)}
            className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-[11px] text-text-primary"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          onChangeMapMode(activeMapMode === 'manual_teleport' ? 'pan' : 'manual_teleport')
        }
        className="flex w-full items-center justify-center gap-1.5 rounded border border-surface-stroke bg-bg-primary px-2 py-1.5 text-[11px] font-medium text-text-secondary hover:border-primary/50 hover:text-text-primary"
      >
        <Crosshair className="h-3 w-3" aria-hidden="true" />
        Manual Teleport Click Mode
      </button>
    </div>
  );
}
