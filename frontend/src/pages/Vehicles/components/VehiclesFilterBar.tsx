import { Download, Plus, Search } from 'lucide-react';
import type { VehicleStatusFilter, VehicleTypeFilter } from '@/pages/Vehicles/hooks/useVehiclesPage';

interface VehiclesFilterBarProps {
  searchQuery: string;
  typeFilter: VehicleTypeFilter;
  statusFilter: VehicleStatusFilter;
  isRegisterOpen: boolean;
  onChangeSearch: (v: string) => void;
  onChangeType: (v: VehicleTypeFilter) => void;
  onChangeStatus: (v: VehicleStatusFilter) => void;
  onToggleRegister: () => void;
  onExportCsv: () => void;
}

/**
 * Filter bar for the Vehicle Fleet Manager with search, vehicle type/status dropdowns,
 * CSV roster export, and inline `+ Register Vehicle` toggle button.
 */
export function VehiclesFilterBar({
  searchQuery,
  typeFilter,
  statusFilter,
  isRegisterOpen,
  onChangeSearch,
  onChangeType,
  onChangeStatus,
  onToggleRegister,
  onExportCsv,
}: VehiclesFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-surface-stroke bg-surface-card p-3.5">
      <div className="flex flex-wrap items-center gap-2 flex-1">
        <div className="relative min-w-[210px] flex-1 max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search vehicles"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search plate, driver, or phone..."
            className="w-full rounded-md border border-surface-stroke bg-bg-primary py-1.5 pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted"
          />
        </div>

        <select
          aria-label="Filter by vehicle type"
          value={typeFilter}
          onChange={(e) => onChangeType(e.target.value as VehicleTypeFilter)}
          className="rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
        >
          <option value="all">All Types</option>
          <option value="truck">Truck</option>
          <option value="van">Van</option>
          <option value="car">Car</option>
          <option value="motorcycle">Motorcycle</option>
        </select>

        <select
          aria-label="Filter by vehicle status"
          value={statusFilter}
          onChange={(e) => onChangeStatus(e.target.value as VehicleStatusFilter)}
          className="rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-md border border-surface-stroke bg-bg-primary px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </button>
        <button
          type="button"
          onClick={onToggleRegister}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary/90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {isRegisterOpen ? 'Close Form' : 'Register Vehicle'}
        </button>
      </div>
    </div>
  );
}
