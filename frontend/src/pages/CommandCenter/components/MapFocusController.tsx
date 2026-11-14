import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import type { Geofence, Vehicle } from '@/common/types/api.types';
import { getPolygonBounds } from '@/common/utils/spatialMath';
import { useAppStore } from '@/store/useAppStore';

interface MapFocusControllerProps {
  geofences: Geofence[];
  vehicles: Vehicle[];
}

/**
 * Watches `useAppStore.focusedMapTarget` (triggered from `LiveTelemetryDock`, `LiveAlertDrawer`,
 * `ViolationsPage`, or `GeofencesPage`) and smoothly flies the Leaflet camera via `map.flyTo()`.
 * On initial load, centers the viewport around existing geofences or vehicles if present.
 */
export function MapFocusController({ geofences, vehicles }: MapFocusControllerProps) {
  const map = useMap();
  const focusedMapTarget = useAppStore((s) => s.focusedMapTarget);
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);
  const hasCenteredRef = useRef(false);

  useEffect(() => {
    if (!focusedMapTarget) return;
    map.flyTo(focusedMapTarget.coordinates, focusedMapTarget.zoom ?? 16, {
      animate: true,
      duration: 1.2,
    });
    setFocusedMapTarget(null);
  }, [focusedMapTarget, map, setFocusedMapTarget]);

  useEffect(() => {
    if (hasCenteredRef.current || focusedMapTarget) return;

    const firstGeoWithCoords = geofences.find((g) => g.coordinates.length >= 3);
    if (firstGeoWithCoords) {
      const bounds = getPolygonBounds(firstGeoWithCoords.coordinates);
      if (bounds) {
        map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14 });
        hasCenteredRef.current = true;
        return;
      }
    }

    const firstVeh = vehicles.find(
      (v) => v.last_latitude !== null && v.last_longitude !== null,
    );
    if (firstVeh && firstVeh.last_latitude !== null && firstVeh.last_longitude !== null) {
      map.setView([firstVeh.last_latitude, firstVeh.last_longitude], 13);
      hasCenteredRef.current = true;
    }
  }, [geofences, vehicles, focusedMapTarget, map]);

  return null;
}
