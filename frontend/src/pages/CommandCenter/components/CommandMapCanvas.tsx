import { memo } from 'react';
import { MapContainer, ZoomControl } from 'react-leaflet';
import type { Geofence, LatLonTuple, MapMode, Vehicle } from '@/common/types/api.types';
import { GeofenceMapLayer } from '@/common/components/GeofenceMapLayer';
import { MapEdgePanController } from '@/common/components/MapEdgePanController';
import { MapKeyboardZoomController } from '@/common/components/MapKeyboardZoomController';
import { MapTileLayer } from '@/common/components/MapTileLayer';
import { GeomanDrawController } from '@/pages/CommandCenter/components/GeomanDrawController';
import { MapFocusController } from '@/pages/CommandCenter/components/MapFocusController';
import { MapModeController } from '@/pages/CommandCenter/components/MapModeController';
import { RouteOverlay } from '@/pages/CommandCenter/components/RouteOverlay';
import { VehicleMarker } from '@/pages/CommandCenter/components/VehicleMarker';
import { selectVisibleSimulationRoutes } from '@/pages/CommandCenter/utils/routeInterpolation';
import { useAppStore } from '@/store/useAppStore';

interface CommandMapCanvasProps {
  activeMapMode: MapMode;
  showGeofences: boolean;
  selectedVehicleId: string | null;
  geofences: Geofence[];
  vehicles: Vehicle[];
  activeDeflectors: Geofence[];
  restrictedZones: Geofence[];
  onSelectVehicle: (vehicleId: string) => void;
  onPickRoutePoint: (coords: LatLonTuple) => void;
  onTeleportPoint: (coords: LatLonTuple) => void;
  onPolygonDrawn: (coords: LatLonTuple[]) => void;
}

const DEFAULT_CENTER: LatLonTuple = [28.567, 77.321];

/**
 * Full-bleed interactive React-Leaflet map viewport for the Command Center.
 * Composes tile layers, geofence polygons, vehicle markers, route overlays,
 * camera focus controller, click-mode handler, Geoman polygon drawer,
 * edge auto-panning while drawing, and keyboard zoom shortcuts.
 */
export const CommandMapCanvas = memo(function CommandMapCanvas({
  activeMapMode,
  showGeofences,
  selectedVehicleId,
  geofences,
  vehicles,
  activeDeflectors,
  restrictedZones,
  onSelectVehicle,
  onPickRoutePoint,
  onTeleportPoint,
  onPolygonDrawn,
}: CommandMapCanvasProps) {
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const visibleRoutes = selectVisibleSimulationRoutes(selectedVehicleId, simulationRoutes);

  return (
    <MapContainer
      center={DEFAULT_CENTER}
      zoom={13}
      zoomControl={false}
      className="h-full w-full z-0"
    >
      <MapTileLayer />
      <ZoomControl position="bottomright" />
      <MapKeyboardZoomController />
      <MapEdgePanController
        enabled={activeMapMode === 'draw_geofence' || activeMapMode === 'pick_route'}
      />
      <MapFocusController geofences={geofences} vehicles={vehicles} />
      <MapModeController
        activeMapMode={activeMapMode}
        onPickRoutePoint={onPickRoutePoint}
        onTeleportPoint={onTeleportPoint}
      />
      <GeomanDrawController
        enabled={activeMapMode === 'draw_geofence'}
        onPolygonDrawn={onPolygonDrawn}
      />

      {showGeofences && (
        <GeofenceMapLayer
          geofences={geofences}
          interactive={activeMapMode === 'pan'}
        />
      )}

      {visibleRoutes.map(([vehicleId, route]) => (
        <RouteOverlay
          key={vehicleId}
          start={route.start}
          end={route.end}
          activeDeflectors={activeDeflectors}
          restrictedZones={restrictedZones}
        />
      ))}

      {vehicles.map((vehicle) => (
        <VehicleMarker
          key={vehicle.id}
          vehicle={vehicle}
          isSelected={vehicle.id === selectedVehicleId}
          onSelect={onSelectVehicle}
        />
      ))}
    </MapContainer>
  );
});
