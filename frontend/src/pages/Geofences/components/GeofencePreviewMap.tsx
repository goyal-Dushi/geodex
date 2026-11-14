import { MapContainer } from 'react-leaflet';
import { GeofenceMapLayer } from '@/common/components/GeofenceMapLayer';
import { MapTileLayer } from '@/common/components/MapTileLayer';
import type { Geofence, GeofenceCategory, LatLonTuple } from '@/common/types/api.types';
import { PreviewMapInteractions } from '@/pages/Geofences/components/PreviewMapInteractions';

interface GeofencePreviewMapProps {
  geofences: Geofence[];
  selectedGeofenceId: string | null;
  editable: boolean;
  category: GeofenceCategory;
  coordinates: LatLonTuple[];
  onChangeCoordinates: (coords: LatLonTuple[]) => void;
  onSelectGeofence: (gf: Geofence) => void;
}

/**
 * Interactive dark-mode preview map displayed above the Geofences studio inspector.
 */
export function GeofencePreviewMap({
  geofences,
  selectedGeofenceId,
  editable,
  category,
  coordinates,
  onChangeCoordinates,
  onSelectGeofence,
}: GeofencePreviewMapProps) {
  return (
    <div className="relative h-64 w-full overflow-hidden rounded-lg border border-surface-stroke">
      <MapContainer center={[28.567, 77.321]} zoom={12} zoomControl={false} className="h-full w-full">
        <MapTileLayer style="dark" />
        <GeofenceMapLayer
          geofences={geofences}
          selectedGeofenceId={selectedGeofenceId}
          onSelectGeofence={onSelectGeofence}
        />
        <PreviewMapInteractions
          editable={editable}
          category={category}
          coordinates={coordinates}
          onChangeCoordinates={onChangeCoordinates}
        />
      </MapContainer>

      <div className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded bg-surface-card/90 px-2 py-1 text-[11px] text-text-secondary">
        {editable
          ? 'Click map to place vertices; drag nodes to adjust'
          : 'Inspecting saved boundary'}
      </div>
    </div>
  );
}
