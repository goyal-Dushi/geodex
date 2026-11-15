import { Download, Filter, RotateCcw } from 'lucide-react';
import type { Geofence, Vehicle } from '@/common/types/api.types';

interface ViolationsFilterBarProps {
  geofences: Geofence[];
  vehicles: Vehicle[];
  vehicleId: string;
  geofenceId: string;
  startDate: string;
  endDate: string;
  hasRecords: boolean;
  isLoading?: boolean;
  onChangeVehicle: (id: string) => void;
  onChangeGeofence: (id: string) => void;
  onChangeStartDate: (d: string) => void;
  onChangeEndDate: (d: string) => void;
  onApplyFilters: () => void;
  onClear: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

/**
 * Filter & export toolbar for Violation Event History, supporting vehicle, geofence,
 * UTC date-range selection, manual "Apply Filters" trigger, and client CSV/JSON downloads.
 */
export function ViolationsFilterBar({
  geofences,
  vehicles,
  vehicleId,
  geofenceId,
  startDate,
  endDate,
  hasRecords,
  isLoading = false,
  onChangeVehicle,
  onChangeGeofence,
  onChangeStartDate,
  onChangeEndDate,
  onApplyFilters,
  onClear,
  onExportCsv,
  onExportJson,
}: ViolationsFilterBarProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onApplyFilters();
      }}
      className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-surface-stroke bg-surface-card p-3.5"
    >
      <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="viol-vehicle" className="block text-[11px] text-text-secondary">
            Vehicle
          </label>
          <select
            id="viol-vehicle"
            value={vehicleId}
            onChange={(e) => onChangeVehicle(e.target.value)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vehicle_number} ({v.driver_name})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="viol-geofence" className="block text-[11px] text-text-secondary">
            Geofence
          </label>
          <select
            id="viol-geofence"
            value={geofenceId}
            onChange={(e) => onChangeGeofence(e.target.value)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="">All Geofences</option>
            {geofences.map((gf) => (
              <option key={gf.id} value={gf.id}>
                {gf.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="viol-start" className="block text-[11px] text-text-secondary">
            From Date
          </label>
          <input
            id="viol-start"
            type="date"
            value={startDate}
            onChange={(e) => onChangeStartDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          />
        </div>

        <div>
          <label htmlFor="viol-end" className="block text-[11px] text-text-secondary">
            To Date
          </label>
          <input
            id="viol-end"
            type="date"
            value={endDate}
            onChange={(e) => onChangeEndDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
          Apply Filters
        </button>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1 rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-secondary hover:text-text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </button>
        <button
          type="button"
          disabled={!hasRecords}
          onClick={onExportCsv}
          className="inline-flex items-center gap-1 rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary hover:bg-surface-hover disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button
          type="button"
          disabled={!hasRecords}
          onClick={onExportJson}
          className="inline-flex items-center gap-1 rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary hover:bg-surface-hover disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>
    </form>
  );
}
