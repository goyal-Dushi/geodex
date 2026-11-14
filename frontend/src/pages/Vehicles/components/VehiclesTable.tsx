import { History, MapPin, Navigation } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { EmptyState } from '@/common/components/EmptyState';
import type { Vehicle, VehicleSimulationRoute } from '@/common/types/api.types';
import { formatCoords, formatRelativeTime } from '@/common/utils/formatters';

interface VehiclesTableProps {
  vehicles: Vehicle[];
  selectedId: string | null;
  simulationRoutes: Record<string, VehicleSimulationRoute>;
  isLoading: boolean;
  onSelectVehicle: (vehicleId: string) => void;
}

/**
 * Semantic fleet roster table showing vehicle plates, drivers, active geofence badges,
 * route readiness, last reported coordinates, and quick actions.
 */
export function VehiclesTable({
  vehicles,
  selectedId,
  simulationRoutes,
  isLoading,
  onSelectVehicle,
}: VehiclesTableProps) {
  const navigate = useNavigate();

  if (isLoading && vehicles.length === 0) {
    return (
      <div className="rounded-lg border border-surface-stroke bg-surface-card p-6 text-xs text-text-muted">
        Loading vehicle fleet...
      </div>
    );
  }

  if (vehicles.length === 0) {
    return (
      <EmptyState
        title="No data available"
        description="No vehicles found on the backend or matching your filters."
      />
    );
  }

  return (
    <div
      role="region"
      aria-label="Registered vehicles"
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-surface-stroke bg-surface-card"
    >
      <table className="w-full border-collapse text-left text-xs">
        <caption className="visually-hidden">Fleet vehicles and live GPS positions</caption>
        <thead className="border-b border-surface-stroke bg-surface-subtle text-[11px] uppercase tracking-wider text-text-muted">
          <tr>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Vehicle / Driver</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Type &amp; Status</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Last GPS Fix</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Active Zones</th>
            <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-stroke/60">
          {vehicles.map((v) => {
            const route = simulationRoutes[v.id];
            const routeConfigured = Boolean(route?.start && route?.end);
            const selected = v.id === selectedId;

            return (
              <tr
                key={v.id}
                className={`transition-colors ${
                  selected ? 'bg-primary/10' : 'hover:bg-surface-hover/50'
                }`}
              >
                <td className="px-3.5 py-3">
                  <p className="font-mono font-semibold text-text-primary">{v.vehicle_number}</p>
                  <p className="text-[11px] text-text-secondary">
                    {v.driver_name} • {v.phone}
                  </p>
                </td>
                <td className="px-3.5 py-3">
                  <span className="capitalize text-text-primary">{v.vehicle_type}</span>
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                      v.status === 'active'
                        ? 'bg-emerald-500/15 text-accent-emerald'
                        : 'bg-surface-subtle text-text-muted'
                    }`}
                  >
                    {v.status}
                  </span>
                </td>
                <td className="px-3.5 py-3 font-mono text-[11px] text-text-secondary">
                  {v.last_latitude !== null && v.last_longitude !== null ? (
                    <div>
                      <p>{formatCoords(v.last_latitude, v.last_longitude)}</p>
                      <p className="text-text-muted">{formatRelativeTime(v.last_updated_at)}</p>
                    </div>
                  ) : (
                    <span className="text-text-muted">No GPS fix yet</span>
                  )}
                </td>
                <td className="px-3.5 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(v.active_geofences?.length ?? 0) === 0 ? (
                      <span className="text-[11px] text-text-muted">Outside zones</span>
                    ) : (
                      v.active_geofences?.map((gf) => (
                        <CategoryBadge
                          key={gf.geofence_id}
                          category={gf.category}
                          label={gf.geofence_name}
                          compact
                        />
                      ))
                    )}
                  </div>
                </td>
                <td className="px-3.5 py-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectVehicle(v.id)}
                      className="inline-flex items-center gap-1 rounded border border-surface-stroke bg-bg-primary px-2 py-1 text-[11px] font-medium text-text-primary hover:border-primary/50"
                    >
                      <Navigation className="h-3 w-3 text-accent-lavender" aria-hidden="true" />
                      {routeConfigured ? 'GPS & Route' : 'Configure'}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/violations?vehicle_id=${v.id}`)}
                      aria-label={`View violations for ${v.vehicle_number}`}
                      className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    >
                      <History className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectVehicle(v.id)}
                      aria-label={`Locate ${v.vehicle_number}`}
                      className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-accent-emerald"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
