import { useState } from 'react';
import { MapPin, Navigation, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '@/common/components/EmptyState';
import type {
  LatLonTuple,
  Vehicle,
  VehicleLocationHistoryItem,
  VehicleSimulationRoute,
} from '@/common/types/api.types';
import { formatCoords, formatTimestamp } from '@/common/utils/formatters';
import { useAppStore } from '@/store/useAppStore';

interface VehicleLocationRouteDrawerProps {
  vehicle: Vehicle;
  route: VehicleSimulationRoute | undefined;
  recentLocations: VehicleLocationHistoryItem[];
  isLoadingBreadcrumbs: boolean;
  isSubmitting: boolean;
  onPushGps: (vehicleId: string, lat: number, lon: number) => Promise<void>;
  onUpdateRoute: (vehicleId: string, endpoint: 'start' | 'end', coords: LatLonTuple | null) => void;
  onClose: () => void;
}

/**
 * Slide-over / inline drawer for managing a single vehicle's manual GPS coordinate ping,
 * configuring start/end route endpoints, and viewing its recent GPS breadcrumbs.
 */
export function VehicleLocationRouteDrawer({
  vehicle,
  route,
  recentLocations,
  isLoadingBreadcrumbs,
  isSubmitting,
  onPushGps,
  onUpdateRoute,
  onClose,
}: VehicleLocationRouteDrawerProps) {
  const navigate = useNavigate();
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);
  const [latInput, setLatInput] = useState(String(vehicle.last_latitude ?? 28.567));
  const [lonInput, setLonInput] = useState(String(vehicle.last_longitude ?? 77.321));

  const handleSubmitGps = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(latInput);
    const lon = Number(lonInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    await onPushGps(vehicle.id, lat, lon);
  };

  const simulateInCommandCenter = () => {
    const center =
      vehicle.last_latitude !== null && vehicle.last_longitude !== null
        ? ([vehicle.last_latitude, vehicle.last_longitude] as LatLonTuple)
        : route?.start ?? ([28.567, 77.321] as LatLonTuple);
    setFocusedMapTarget({ coordinates: center, zoom: 14, label: vehicle.vehicle_number });
    navigate('/');
  };

  return (
    <aside
      aria-label={`Location and route settings for ${vehicle.vehicle_number}`}
      className="space-y-4 rounded-lg border border-surface-stroke bg-surface-card p-4"
    >
      <div className="flex items-start justify-between border-b border-surface-stroke pb-3">
        <div>
          <h2 className="font-mono text-sm font-semibold text-text-primary">
            {vehicle.vehicle_number}
          </h2>
          <p className="text-xs text-text-secondary">{vehicle.driver_name}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close vehicle drawer"
          className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={handleSubmitGps} className="space-y-2.5 rounded-md bg-surface-subtle p-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
          <MapPin className="h-3.5 w-3.5 text-accent-emerald" aria-hidden="true" />
          Push Manual GPS Coordinate
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            step="0.000001"
            aria-label="Manual latitude"
            value={latInput}
            onChange={(e) => setLatInput(e.target.value)}
            className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary"
          />
          <input
            type="number"
            step="0.000001"
            aria-label="Manual longitude"
            value={lonInput}
            onChange={(e) => setLonInput(e.target.value)}
            className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-primary py-1.5 text-xs font-semibold text-on-primary disabled:opacity-50"
        >
          {isSubmitting ? 'Updating...' : 'Update Live Location'}
        </button>
      </form>

      <div className="space-y-2 rounded-md bg-surface-subtle p-3">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
          <Navigation className="h-3.5 w-3.5 text-accent-lavender" aria-hidden="true" />
          Simulation Route Endpoints
        </span>
        {(['start', 'end'] as const).map((endpoint) => (
          <div key={endpoint} className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="0.0001"
              placeholder={`${endpoint} lat`}
              value={route?.[endpoint]?.[0] ?? ''}
              onChange={(e) => {
                const lat = Number(e.target.value);
                if (!Number.isFinite(lat)) return;
                const lon = route?.[endpoint]?.[1] ?? 77.321;
                onUpdateRoute(vehicle.id, endpoint, [lat, lon]);
              }}
              className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary"
            />
            <input
              type="number"
              step="0.0001"
              placeholder={`${endpoint} lon`}
              value={route?.[endpoint]?.[1] ?? ''}
              onChange={(e) => {
                const lon = Number(e.target.value);
                if (!Number.isFinite(lon)) return;
                const lat = route?.[endpoint]?.[0] ?? 28.567;
                onUpdateRoute(vehicle.id, endpoint, [lat, lon]);
              }}
              className="rounded border border-surface-stroke bg-bg-primary px-2 py-1 font-mono text-xs text-text-primary"
            />
          </div>
        ))}
        <button
          type="button"
          onClick={simulateInCommandCenter}
          className="w-full rounded-md border border-primary/40 bg-primary/15 py-1.5 text-xs font-medium text-accent-lavender hover:bg-primary/25"
        >
          Simulate in Command Center
        </button>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-text-secondary">Recent GPS Breadcrumbs</h3>
        {isLoadingBreadcrumbs ? (
          <p className="text-xs text-text-muted">Loading telemetry trail...</p>
        ) : recentLocations.length === 0 ? (
          <EmptyState compact title="No data available" description="No location breadcrumbs logged." />
        ) : (
          <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {recentLocations.map((loc) => (
              <li
                key={loc.id}
                className="flex items-center justify-between rounded border border-surface-stroke/60 bg-bg-primary px-2.5 py-1.5 font-mono text-[11px]"
              >
                <span className="text-text-primary">{formatCoords(loc.latitude, loc.longitude)}</span>
                <span className="text-text-muted">{formatTimestamp(loc.recorded_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
