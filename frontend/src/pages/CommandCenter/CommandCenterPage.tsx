import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { BasemapStyle } from '@/common/components/MapTileLayer';
import { useFleetData } from '@/common/hooks/useFleetData';
import type { LatLonTuple, MapMode, WsAlertMessage } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { updateVehicleLocation } from '@/common/utils/apiServices';
import { CommandMapCanvas } from '@/pages/CommandCenter/components/CommandMapCanvas';
import { LiveTelemetryDock } from '@/pages/CommandCenter/components/LiveTelemetryDock';
import { MapModeToolbar } from '@/pages/CommandCenter/components/MapModeToolbar';
import { QuickCreateGeofenceModal } from '@/pages/CommandCenter/components/QuickCreateGeofenceModal';
import { SimulationStudioPanel } from '@/pages/CommandCenter/components/SimulationStudioPanel';
import { useVehicleSimulator } from '@/pages/CommandCenter/hooks/useVehicleSimulator';
import { findIntersectingRestrictedZones } from '@/pages/CommandCenter/utils/routeInterpolation';
import { useAppStore } from '@/store/useAppStore';

/**
 * Live Command Center & Simulation Studio (`/`).
 * Full-bleed Leaflet viewport surrounded by floating collapsible HUD overlays for
 * interactive polygon drawing, route simulation, GPS teleportation, and live WS alerts.
 */
export function CommandCenterPage() {
  useFleetData(true);

  const geofences = useAppStore((s) => s.geofences);
  const vehicles = useAppStore((s) => s.vehicles);
  const liveAlerts = useAppStore((s) => s.liveAlerts);
  const wsConnected = useAppStore((s) => s.wsConnected);
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const setSimulationRoute = useAppStore((s) => s.setSimulationRoute);
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);
  const updateVehicleTelemetry = useAppStore((s) => s.updateVehicleTelemetry);

  const [selectedScope, setSelectedScope] = useState<string>('all');
  const [activeMapMode, setActiveMapMode] = useState<MapMode>('pan');
  const [pickStep, setPickStep] = useState<'start' | 'end'>('start');
  const [basemap, setBasemap] = useState<BasemapStyle>('dark');
  const [showGeofences, setShowGeofences] = useState(true);
  const [simMinimized, setSimMinimized] = useState(false);
  const [dockMinimized, setDockMinimized] = useState(false);
  const [drawnCoords, setDrawnCoords] = useState<LatLonTuple[] | null>(null);

  const simulator = useVehicleSimulator(selectedScope);
  const activeVehicleId = selectedScope !== 'all' ? selectedScope : vehicles[0]?.id ?? null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMapMode('pan');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handlePickRoutePoint = useCallback(
    (coords: LatLonTuple) => {
      if (!activeVehicleId) {
        toast.error('Register or select a vehicle first.');
        setActiveMapMode('pan');
        return;
      }
      const existing = simulationRoutes[activeVehicleId] ?? { start: null, end: null };
      if (pickStep === 'start') {
        setSimulationRoute(activeVehicleId, { start: coords, end: existing.end });
        setPickStep('end');
        toast.info('Start point set. Click map for End point.');
      } else {
        setSimulationRoute(activeVehicleId, { start: existing.start, end: coords });
        setPickStep('start');
        setActiveMapMode('pan');
        toast.success('Route endpoints updated.');
      }
    },
    [activeVehicleId, pickStep, simulationRoutes, setSimulationRoute],
  );

  const handleTeleportPoint = useCallback(
    async (coords: LatLonTuple) => {
      if (!activeVehicleId) {
        toast.error('Select a vehicle to push GPS telemetry.');
        return;
      }
      try {
        const res = await updateVehicleLocation({
          vehicle_id: activeVehicleId,
          latitude: coords[0],
          longitude: coords[1],
          recorded_at: new Date().toISOString(),
        });
        updateVehicleTelemetry(
          activeVehicleId,
          res.data.latitude,
          res.data.longitude,
          res.data.recorded_at,
          res.data.current_geofences ?? [],
        );
        toast.success('Manual GPS telemetry pushed.');
      } catch (err) {
        toast.error(extractApiError(err, 'Failed to push manual GPS coordinate.'));
      } finally {
        setActiveMapMode('pan');
      }
    },
    [activeVehicleId, updateVehicleTelemetry],
  );

  const handleInspectAlert = useCallback(
    (alert: WsAlertMessage) => {
      setFocusedMapTarget({
        coordinates: [alert.coordinates.latitude, alert.coordinates.longitude],
        zoom: 15,
        label: alert.geofence.name,
      });
    },
    [setFocusedMapTarget],
  );

  const currentRoute = activeVehicleId ? simulationRoutes[activeVehicleId] : null;
  const intersecting =
    currentRoute?.start && currentRoute?.end
      ? findIntersectingRestrictedZones(currentRoute.start, currentRoute.end, simulator.restrictedZones)
      : [];
  const autoDeflectedBy =
    currentRoute?.start && currentRoute?.end
      ? findIntersectingRestrictedZones(currentRoute.start, currentRoute.end, simulator.activeDeflectors)
      : [];

  return (
    <div className="relative h-full w-full overflow-hidden">
      <CommandMapCanvas
        activeMapMode={activeMapMode}
        basemap={basemap}
        showGeofences={showGeofences}
        selectedVehicleId={selectedScope !== 'all' ? selectedScope : null}
        geofences={geofences}
        vehicles={vehicles}
        activeDeflectors={simulator.activeDeflectors}
        restrictedZones={simulator.restrictedZones}
        onSelectVehicle={(id) => setSelectedScope(id)}
        onPickRoutePoint={handlePickRoutePoint}
        onTeleportPoint={handleTeleportPoint}
        onPolygonDrawn={(coords) => {
          setDrawnCoords(coords);
          setActiveMapMode('pan');
        }}
      />

      <SimulationStudioPanel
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
        isRunning={simulator.isRunning}
        currentStep={simulator.currentStep}
        totalSteps={simulator.totalSteps}
        speed={simulator.speed}
        onChangeSpeed={simulator.setSpeed}
        onStart={simulator.start}
        onPause={simulator.pause}
        onReset={simulator.reset}
        intersectingBlockers={intersecting}
        autoDeflectedBy={autoDeflectedBy}
      />

      <MapModeToolbar
        activeMapMode={activeMapMode}
        pickStep={pickStep}
        basemap={basemap}
        showGeofences={showGeofences}
        onChangeMode={(mode) => {
          setPickStep('start');
          setActiveMapMode(mode);
        }}
        onToggleBasemap={() => setBasemap((b) => (b === 'dark' ? 'satellite' : 'dark'))}
        onToggleGeofences={() => setShowGeofences((v) => !v)}
      />

      <LiveTelemetryDock
        minimized={dockMinimized}
        onToggleMinimize={() => setDockMinimized((v) => !v)}
        liveAlerts={liveAlerts}
        wsConnected={wsConnected}
        onInspectAlert={handleInspectAlert}
      />

      <QuickCreateGeofenceModal coordinates={drawnCoords} onClose={() => setDrawnCoords(null)} />
    </div>
  );
}
