import { useEffect } from 'react';
import { useMap, useMapEvents } from 'react-leaflet';
import type { LatLonTuple, MapMode } from '@/common/types/api.types';

interface MapModeControllerProps {
  activeMapMode: MapMode;
  onPickRoutePoint: (coords: LatLonTuple) => void;
  onTeleportPoint: (coords: LatLonTuple) => void;
}

const MODE_CURSORS: Record<MapMode, string> = {
  pan: 'grab',
  pick_route: 'crosshair',
  draw_geofence: 'crosshair',
  manual_teleport: 'cell',
};

/**
 * Synchronizes Leaflet map cursor styling and click handlers for `'pick_route'`
 * and `'manual_teleport'` interactive modes without interfering with `'draw_geofence'`.
 */
export function MapModeController({
  activeMapMode,
  onPickRoutePoint,
  onTeleportPoint,
}: MapModeControllerProps) {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    container.style.cursor = MODE_CURSORS[activeMapMode];
    return () => {
      container.style.cursor = '';
    };
  }, [map, activeMapMode]);

  useMapEvents({
    click: (e) => {
      const coords: LatLonTuple = [
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      ];

      if (activeMapMode === 'pick_route') {
        onPickRoutePoint(coords);
      } else if (activeMapMode === 'manual_teleport') {
        onTeleportPoint(coords);
      }
    },
  });

  return null;
}
