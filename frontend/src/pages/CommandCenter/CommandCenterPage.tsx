import { useCallback, useEffect, useState } from 'react';
import { useGeofencesQuery, useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import type { LatLonTuple, MapMode, WsAlertMessage } from '@/common/types/api.types';
import { resolveLiveCollection } from '@/common/utils/querySync';
import { CommandMapCanvas } from '@/pages/CommandCenter/components/CommandMapCanvas';
import { LiveTelemetryDock } from '@/pages/CommandCenter/components/LiveTelemetryDock';
import { MapModeToolbar } from '@/pages/CommandCenter/components/MapModeToolbar';
import { QuickCreateGeofenceModal } from '@/pages/CommandCenter/components/QuickCreateGeofenceModal';
import { SimulationStudioPanel } from '@/pages/CommandCenter/components/SimulationStudioPanel';
import { useCommandMapActions } from '@/pages/CommandCenter/hooks/useCommandMapActions';
import { useResolvedRoute } from '@/pages/CommandCenter/hooks/useResolvedRoute';
import { useVehicleSimulator } from '@/pages/CommandCenter/hooks/useVehicleSimulator';
import { useAppStore } from '@/store/useAppStore';

/**
 * Live Command Center & Simulation Studio (`/`).
 * Uses TanStack Query hooks for cached `/geofences` and `/vehicles` fetches.
 * Optimizes render performance via memoized selectors, callbacks, and decoupled alert streams.
 */
export function CommandCenterPage() {
  const { data: queryGeofences, isSuccess: isGeofencesLoaded } = useGeofencesQuery();
  const { data: queryVehicles, isSuccess: isVehiclesLoaded } = useVehiclesQuery();

  const storeGeofences = useAppStore((s) => s.geofences);
  const storeVehicles = useAppStore((s) => s.vehicles);
  const geofences = resolveLiveCollection(isGeofencesLoaded, storeGeofences, queryGeofences);
  const vehicles = resolveLiveCollection(isVehiclesLoaded, storeVehicles, queryVehicles);

  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);

  const [selectedScope, setSelectedScope] = useState<string>('all');
  const [activeMapMode, setActiveMapMode] = useState<MapMode>('pan');
  const [pickStep, setPickStep] = useState<'start' | 'end'>('start');
  const [showGeofences, setShowGeofences] = useState(true);
  const [simMinimized, setSimMinimized] = useState(false);
  const [dockMinimized, setDockMinimized] = useState(false);
  const [drawnCoords, setDrawnCoords] = useState<LatLonTuple[] | null>(null);

  const simulator = useVehicleSimulator(selectedScope);
  const activeVehicleId = selectedScope !== 'all' ? selectedScope : vehicles[0]?.id ?? null;

  const { handlePickRoutePoint, handleTeleportPoint } = useCommandMapActions({
    activeVehicleId,
    pickStep,
    setPickStep,
    setActiveMapMode,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMapMode('pan');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleInspectAlert = useCallback(
    (alert: WsAlertMessage) => {
      setFocusedMapTarget({
        coordinates: [alert.location.latitude, alert.location.longitude],
        zoom: 15,
        label: alert.geofence.geofence_name,
      });
    },
    [setFocusedMapTarget],
  );

  const handleToggleGeofences = useCallback(() => {
    setShowGeofences((v) => !v);
  }, []);

  const handlePolygonDrawn = useCallback((coords: LatLonTuple[]) => {
    setDrawnCoords(coords);
    setActiveMapMode('pan');
  }, []);

  const currentRoute = activeVehicleId ? simulationRoutes[activeVehicleId] : null;
  const { routeInfo, isRouting } = useResolvedRoute(
    currentRoute?.start ?? null,
    currentRoute?.end ?? null,
    simulator.activeDeflectors,
    simulator.restrictedZones,
  );
  const intersecting = routeInfo?.intersectingBlockers ?? [];
  const autoDeflectedBy = routeInfo?.deflectedBy ?? [];

  return (
    <div className="relative h-full w-full overflow-hidden">
      <CommandMapCanvas
        activeMapMode={activeMapMode}
        showGeofences={showGeofences}
        selectedVehicleId={selectedScope !== 'all' ? selectedScope : null}
        geofences={geofences}
        vehicles={vehicles}
        activeDeflectors={simulator.activeDeflectors}
        restrictedZones={simulator.restrictedZones}
        onSelectVehicle={setSelectedScope}
        onPickRoutePoint={handlePickRoutePoint}
        onTeleportPoint={handleTeleportPoint}
        onPolygonDrawn={handlePolygonDrawn}
      />

      <SimulationStudioPanel
        {...simulator}
        minimized={simMinimized}
        onToggleMinimize={() => setSimMinimized((v) => !v)}
        selectedScope={selectedScope}
        onChangeScope={setSelectedScope}
        vehicles={vehicles}
        activeMapMode={activeMapMode}
        onChangeMapMode={(mode) => {
          setPickStep('start');
          setActiveMapMode(mode);
        }}
        intersectingBlockers={intersecting}
        autoDeflectedBy={autoDeflectedBy}
        isRouting={isRouting}
        isRoadRouted={routeInfo?.isRoadRouted ?? false}
      />

      <MapModeToolbar
        activeMapMode={activeMapMode}
        pickStep={pickStep}
        showGeofences={showGeofences}
        onChangeMode={(mode) => {
          setPickStep('start');
          setActiveMapMode(mode);
        }}
        onToggleGeofences={handleToggleGeofences}
      />

      <LiveTelemetryDock
        minimized={dockMinimized}
        onToggleMinimize={() => setDockMinimized((v) => !v)}
        onInspectAlert={handleInspectAlert}
      />

      <QuickCreateGeofenceModal coordinates={drawnCoords} onClose={() => setDrawnCoords(null)} />
    </div>
  );
}
