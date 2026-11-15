import { Polygon, Popup, Tooltip } from 'react-leaflet';
import type { Geofence } from '@/common/types/api.types';
import { GEOFENCE_CATEGORY_META } from '@/common/utils/formatters';
import { calculatePolygonAreaKm2 } from '@/common/utils/spatialMath';

interface GeofenceMapLayerProps {
  geofences: Geofence[];
  selectedGeofenceId?: string | null;
  onSelectGeofence?: (geofence: Geofence) => void;
  showLabels?: boolean;
  /** Whether polygons intercept mouse clicks/hovers. Defaults to true; set false to click through during route picking. */
  interactive?: boolean;
}

/**
 * Shared React-Leaflet polygon renderer displaying geofence boundaries styled
 * according to `DESIGN.md` (`restricted_zone` dashed crimson, `delivery_zone` royal blue,
 * `toll_zone` amber gold, `customer_area` emerald green).
 */
export function GeofenceMapLayer({
  geofences,
  selectedGeofenceId,
  onSelectGeofence,
  showLabels = true,
  interactive = true,
}: GeofenceMapLayerProps) {
  return (
    <>
      {geofences.map((gf) => {
        if (!gf.coordinates || gf.coordinates.length < 3) return null;
        const meta = GEOFENCE_CATEGORY_META[gf.category] ?? GEOFENCE_CATEGORY_META.delivery_zone;
        const isSelected = gf.id === selectedGeofenceId;
        const areaKm2 = calculatePolygonAreaKm2(gf.coordinates);

        return (
          <Polygon
            key={gf.id}
            positions={gf.coordinates}
            pathOptions={{
              color: meta.stroke,
              fillColor: meta.stroke,
              fillOpacity: isSelected ? 0.32 : 0.2,
              weight: isSelected ? 3 : 2,
              dashArray: meta.dashArray,
              interactive,
            }}
            eventHandlers={
              interactive
                ? {
                    click: () => onSelectGeofence?.(gf),
                  }
                : undefined
            }
          >
            {showLabels && interactive && (
              <Tooltip sticky direction="top">
                <span className="font-sans text-xs font-semibold">{gf.name}</span>
              </Tooltip>
            )}
            {interactive && (
              <Popup>
                <div className="min-w-[170px] space-y-1 text-xs">
                  <p className="font-semibold text-text-primary">{gf.name}</p>
                  <p className="font-mono text-[10px] text-text-secondary">
                    {meta.label} • {areaKm2.toFixed(2)} km²
                  </p>
                  {gf.description && (
                    <p className="text-[11px] text-on-surface-variant">{gf.description}</p>
                  )}
                </div>
              </Popup>
            )}
          </Polygon>
        );
      })}
    </>
  );
}
