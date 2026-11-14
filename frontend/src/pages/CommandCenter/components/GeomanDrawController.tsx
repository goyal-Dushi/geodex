import '@geoman-io/leaflet-geoman-free';
import L from 'leaflet';
import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import type { LatLonTuple } from '@/common/types/api.types';
import { autoClosePolygon } from '@/common/utils/polygonValidation';

interface GeomanDrawControllerProps {
  enabled: boolean;
  onPolygonDrawn: (coordinates: LatLonTuple[]) => void;
}

/**
 * Enables `@geoman-io/leaflet-geoman-free` polygon drawing when `activeMapMode === 'draw_geofence'`.
 * On `pm:create`, extracts `[lat, lon][]`, ensures ring closure (`first === last`), removes
 * the temporary Geoman layer, and passes coordinates to `QuickCreateGeofenceModal`.
 */
export function GeomanDrawController({
  enabled,
  onPolygonDrawn,
}: GeomanDrawControllerProps) {
  const map = useMap();

  useEffect(() => {
    const pmMap = map as L.Map & {
      pm?: {
        enableDraw: (shape: string, opts?: Record<string, unknown>) => void;
        disableDraw: () => void;
      };
    };

    if (!pmMap.pm) return;

    if (enabled) {
      pmMap.pm.enableDraw('Polygon', {
        snappable: true,
        snapDistance: 15,
        templineStyle: { color: '#6366F1', weight: 2 },
        hintlineStyle: { color: '#6366F1', dashArray: [5, 5] },
        pathOptions: { color: '#6366F1', fillColor: '#6366F1', fillOpacity: 0.2 },
      });
    } else {
      pmMap.pm.disableDraw();
    }

    const handleCreate = (event: { layer: L.Layer }) => {
      const layer = event.layer;
      if (layer instanceof L.Polygon) {
        const rawLatLngs = layer.getLatLngs();
        const ring = Array.isArray(rawLatLngs[0])
          ? (rawLatLngs[0] as L.LatLng[])
          : (rawLatLngs as L.LatLng[]);

        const coords: LatLonTuple[] = ring.map((pt) => [
          Number(pt.lat.toFixed(6)),
          Number(pt.lng.toFixed(6)),
        ]);

        map.removeLayer(layer);
        pmMap.pm?.disableDraw();
        onPolygonDrawn(autoClosePolygon(coords));
      }
    };

    map.on('pm:create', handleCreate as unknown as L.LeafletEventHandlerFn);
    return () => {
      map.off('pm:create', handleCreate as unknown as L.LeafletEventHandlerFn);
      pmMap.pm?.disableDraw();
    };
  }, [map, enabled, onPolygonDrawn]);

  return null;
}
