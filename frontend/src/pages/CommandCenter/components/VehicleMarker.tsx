import { useMemo } from 'react';
import L from 'leaflet';
import { Marker, Popup, Tooltip } from 'react-leaflet';
import type { Vehicle } from '@/common/types/api.types';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { formatCoords, formatRelativeTime } from '@/common/utils/formatters';

interface VehicleMarkerProps {
  vehicle: Vehicle;
  isSelected: boolean;
  onSelect: (vehicleId: string) => void;
}

function createVehicleIcon(isRestricted: boolean, isSelected: boolean): L.DivIcon {
  const ringColor = isRestricted ? '#EF4444' : isSelected ? '#6366F1' : '#4edea3';
  const fillBg = isRestricted ? 'rgba(147, 0, 10, 0.9)' : '#141b2b';

  return L.divIcon({
    className: 'geodex-vehicle-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${fillBg};border:2px solid ${ringColor};display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(0,0,0,0.6);">
      <span style="width:8px;height:8px;border-radius:9999px;background:${ringColor};"></span>
    </div>`,
  });
}

/**
 * Renders a live vehicle marker on the Command Center Leaflet map with status ring,
 * hover label, and detailed popup showing driver, GPS coordinates, and occupied geofences.
 */
export function VehicleMarker({ vehicle, isSelected, onSelect }: VehicleMarkerProps) {
  const activeZones = vehicle.active_geofences ?? [];
  const inRestricted = activeZones.some((z) => z.category === 'restricted_zone');
  const icon = useMemo(
    () => createVehicleIcon(inRestricted, isSelected),
    [inRestricted, isSelected],
  );

  if (vehicle.last_latitude === null || vehicle.last_longitude === null) {
    return null;
  }

  return (
    <Marker
      position={[vehicle.last_latitude, vehicle.last_longitude]}
      icon={icon}
      eventHandlers={{ click: () => onSelect(vehicle.id) }}
    >
      <Tooltip direction="right" offset={[12, 0]} permanent={isSelected || inRestricted}>
        <span className="font-mono text-[11px] font-semibold">
          {vehicle.vehicle_number}
          {inRestricted ? ' • RESTRICTED' : ''}
        </span>
      </Tooltip>

      <Popup>
        <div className="min-w-[200px] space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-bold text-text-primary">
              {vehicle.vehicle_number}
            </span>
            <span className="rounded-sm bg-surface-container px-1.5 py-0.5 font-mono text-[10px] uppercase text-secondary">
              {vehicle.vehicle_type}
            </span>
          </div>
          <p className="text-[11px] text-text-secondary">
            Driver: <strong className="text-on-surface">{vehicle.driver_name}</strong>
          </p>
          <p className="font-mono text-[10px] text-text-muted">
            {formatCoords(vehicle.last_latitude, vehicle.last_longitude)} •{' '}
            {formatRelativeTime(vehicle.last_updated_at)}
          </p>
          {activeZones.length > 0 && (
            <div className="flex flex-wrap gap-1 border-t border-surface-stroke pt-1.5">
              {activeZones.map((zone) => (
                <CategoryBadge
                  key={zone.geofence_id}
                  category={zone.category}
                  label={zone.geofence_name}
                  compact
                />
              ))}
            </div>
          )}
        </div>
      </Popup>
    </Marker>
  );
}
