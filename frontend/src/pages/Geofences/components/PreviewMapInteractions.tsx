import L from 'leaflet';
import { useEffect, useMemo } from 'react';
import { Marker, Polygon, useMap, useMapEvents } from 'react-leaflet';
import type { GeofenceCategory, LatLonTuple } from '@/common/types/api.types';
import { GEOFENCE_CATEGORY_META } from '@/common/utils/formatters';
import { getPolygonBounds } from '@/common/utils/spatialMath';

interface PreviewMapInteractionsProps {
  editable: boolean;
  category: GeofenceCategory;
  coordinates: LatLonTuple[];
  onChangeCoordinates: (coords: LatLonTuple[]) => void;
}

const vertexIcon = L.divIcon({
  className: 'geodex-vertex-handle',
  html: '<span style="display:block;width:10px;height:10px;border-radius:9999px;background:#c0c1ff;border:2px solid #090D16;"></span>',
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

/**
 * Leaflet child controller that renders the active draft or viewed polygon,
 * auto-fits bounds when viewing a persisted zone, and allows clicking to add
 * or dragging handles to adjust polygon vertices when `editable` is true.
 */
export function PreviewMapInteractions({
  editable,
  category,
  coordinates,
  onChangeCoordinates,
}: PreviewMapInteractionsProps) {
  const map = useMap();
  const color = GEOFENCE_CATEGORY_META[category].stroke;

  useMapEvents({
    click(e) {
      if (!editable) return;
      const point: LatLonTuple = [
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6)),
      ];
      onChangeCoordinates([...coordinates, point]);
    },
  });

  useEffect(() => {
    if (!editable && coordinates.length >= 3) {
      const bounds = getPolygonBounds(coordinates);
      if (bounds) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
    }
  }, [editable, coordinates, map]);

  const handlePositions = useMemo(() => {
    if (!editable || coordinates.length === 0) return [];
    const first = coordinates[0];
    const last = coordinates[coordinates.length - 1];
    const isClosed = coordinates.length > 3 && first[0] === last[0] && first[1] === last[1];
    return isClosed ? coordinates.slice(0, -1) : coordinates;
  }, [editable, coordinates]);

  const updateHandle = (idx: number, lat: number, lon: number) => {
    const nextPt: LatLonTuple = [Number(lat.toFixed(6)), Number(lon.toFixed(6))];
    const updated = handlePositions.map((pt, i) => (i === idx ? nextPt : pt));
    if (coordinates.length > handlePositions.length && updated.length >= 3) {
      updated.push([...updated[0]] as LatLonTuple);
    }
    onChangeCoordinates(updated);
  };

  return (
    <>
      {coordinates.length >= 3 && (
        <Polygon
          positions={coordinates}
          pathOptions={{ color, fillColor: color, fillOpacity: 0.24, weight: 2 }}
        />
      )}
      {handlePositions.map((pt, idx) => (
        <Marker
          key={`v-${idx}`}
          position={pt}
          icon={vertexIcon}
          draggable
          eventHandlers={{
            dragend(e) {
              const pos = (e.target as L.Marker).getLatLng();
              updateHandle(idx, pos.lat, pos.lng);
            },
          }}
        />
      ))}
    </>
  );
}
