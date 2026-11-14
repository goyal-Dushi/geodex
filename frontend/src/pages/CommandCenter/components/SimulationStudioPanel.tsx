import { Minimize2, ShieldAlert } from 'lucide-react';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { EmptyState } from '@/common/components/EmptyState';
import type { Geofence, LatLonTuple, MapMode, Vehicle } from '@/common/types/api.types';
import { SimulationMinimizedBar } from '@/pages/CommandCenter/components/SimulationMinimizedBar';
import { SimulationPlaybackControls } from '@/pages/CommandCenter/components/SimulationPlaybackControls';
import { SimulationRouteControls } from '@/pages/CommandCenter/components/SimulationRouteControls';
import type { PlaybackSpeed } from '@/pages/CommandCenter/hooks/useVehicleSimulator';
import { useAppStore } from '@/store/useAppStore';

interface SimulationStudioPanelProps {
  minimized: boolean;
  onToggleMinimize: () => void;
  selectedScope: string;
  onChangeScope: (scope: string) => void;
  vehicles: Vehicle[];
  activeMapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  isRunning: boolean;
  currentStep: number;
  totalSteps: number;
  speed: PlaybackSpeed;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  intersectingBlockers: Geofence[];
  autoDeflectedBy: Geofence[];
}

/**
 * Collapsible top-left floating Simulation Studio HUD for configuring per-vehicle
 * start/end routes, stepping 20-tick GPS telemetry, and inspecting active geofences.
 */
export function SimulationStudioPanel({
  minimized,
  onToggleMinimize,
  selectedScope,
  onChangeScope,
  vehicles,
  activeMapMode,
  onChangeMapMode,
  isRunning,
  currentStep,
  totalSteps,
  speed,
  onChangeSpeed,
  onStart,
  onPause,
  onReset,
  intersectingBlockers,
  autoDeflectedBy,
}: SimulationStudioPanelProps) {
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const setSimulationRoute = useAppStore((s) => s.setSimulationRoute);

  const selectedVehicle =
    selectedScope !== 'all' ? vehicles.find((v) => v.id === selectedScope) ?? null : null;
  const activeRoute = selectedVehicle ? simulationRoutes[selectedVehicle.id] : null;

  if (minimized) {
    return (
      <div className="pointer-events-none absolute top-4 left-4 z-[900]">
        <SimulationMinimizedBar
          isRunning={isRunning}
          currentStep={currentStep}
          totalSteps={totalSteps}
          vehicleLabel={selectedVehicle ? selectedVehicle.vehicle_number : 'All Vehicles'}
          onExpand={onToggleMinimize}
          onTogglePlay={isRunning ? onPause : onStart}
        />
      </div>
    );
  }

  const updateCoord = (endpoint: 'start' | 'end', axis: 0 | 1, raw: string) => {
    if (!selectedVehicle) return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return;
    const current = activeRoute?.[endpoint] ?? [0, 0];
    const nextPoint: LatLonTuple = axis === 0 ? [parsed, current[1]] : [current[0], parsed];
    setSimulationRoute(selectedVehicle.id, {
      start: endpoint === 'start' ? nextPoint : activeRoute?.start ?? null,
      end: endpoint === 'end' ? nextPoint : activeRoute?.end ?? null,
    });
  };

  return (
    <aside
      aria-label="Simulation Studio"
      className="pointer-events-auto absolute top-4 left-4 z-[900] max-h-[calc(100vh-7rem)] w-80 overflow-y-auto rounded-lg border border-surface-stroke bg-surface-card/90 p-3.5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-surface-stroke pb-2.5">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-primary">
            Simulation Studio
          </h2>
          <p className="text-[11px] text-text-muted">Live 20-tick route telemetry runner</p>
        </div>
        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label="Minimize simulation studio"
          className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {vehicles.length === 0 ? (
        <div className="pt-3">
          <EmptyState
            compact
            title="No data available"
            description="Register a vehicle to configure and run live route simulations."
          />
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="sim-vehicle-select" className="block text-[11px] font-medium text-text-secondary">
              Target Scope
            </label>
            <select
              id="sim-vehicle-select"
              value={selectedScope}
              onChange={(e) => onChangeScope(e.target.value)}
              className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
            >
              <option value="all">All Configured Vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicle_number} — {v.driver_name}
                </option>
              ))}
            </select>
          </div>

          {selectedVehicle && (
            <SimulationRouteControls
              route={activeRoute}
              activeMapMode={activeMapMode}
              onChangeMapMode={onChangeMapMode}
              onUpdateCoord={updateCoord}
            />
          )}

          {autoDeflectedBy.length > 0 && (
            <div className="flex items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-accent-emerald">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Auto-deflecting around {autoDeflectedBy.map((g) => g.name).join(', ')}.</span>
            </div>
          )}

          {intersectingBlockers.length > 0 && autoDeflectedBy.length === 0 && (
            <div className="flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 p-2 text-[11px] text-[#FCA5A5]">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EF4444]" aria-hidden="true" />
              <span>
                Direct path crosses restricted zone: {intersectingBlockers.map((g) => g.name).join(', ')}.
              </span>
            </div>
          )}

          <SimulationPlaybackControls
            isRunning={isRunning}
            currentStep={currentStep}
            totalSteps={totalSteps}
            speed={speed}
            onChangeSpeed={onChangeSpeed}
            onStart={onStart}
            onPause={onPause}
            onReset={onReset}
          />

          {selectedVehicle && (selectedVehicle.active_geofences?.length ?? 0) > 0 && (
            <div className="flex flex-wrap gap-1 border-t border-surface-stroke pt-2">
              {selectedVehicle.active_geofences?.map((gf) => (
                <CategoryBadge key={gf.geofence_id} category={gf.category} label={gf.geofence_name} compact />
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
