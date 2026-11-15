import { MapContainer, ZoomControl } from 'react-leaflet';
import { GeofenceMapLayer } from '@/common/components/GeofenceMapLayer';
import { MapEdgePanController } from '@/common/components/MapEdgePanController';
import { MapKeyboardZoomController } from '@/common/components/MapKeyboardZoomController';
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
 * Supports vertex placing/editing, edge auto-panning, and keyboard/visual zoom controls.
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
        <MapTileLayer />
        <ZoomControl position="bottomright" />
        <MapKeyboardZoomController />
        <MapEdgePanController enabled={editable} />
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
            ? 'Press + Point to add vertices; drag node handles on the map to adjust'
            : 'Inspecting saved boundary'}
      </div>
    </div>
  );
}
