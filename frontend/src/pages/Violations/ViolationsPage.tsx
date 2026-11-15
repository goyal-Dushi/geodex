import { ViolationsFilterBar } from '@/pages/Violations/components/ViolationsFilterBar';
import { ViolationsHistoryTable } from '@/pages/Violations/components/ViolationsHistoryTable';
import { ViolationsKpiGrid } from '@/pages/Violations/components/ViolationsKpiGrid';
import { useViolationsPage } from '@/pages/Violations/hooks/useViolationsPage';
import { exportViolationsAsCsv, exportViolationsAsJson } from '@/pages/Violations/utils/violationsExport';

/**
 * Violation Event History Page (`/violations`).
 * Displays paginated entry/exit audit logs synced with `?vehicle_id=` and `?geofence_id=`.
 */
export function ViolationsPage() {
  const page = useViolationsPage();

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header>
          <h1 className="text-lg font-semibold text-text-primary">Violation Event History</h1>
          <p className="text-xs text-text-secondary">
            Audit geofence perimeter entries, exits, and restricted-zone incursions over time.
          </p>
        </header>

        <ViolationsKpiGrid
          totalCount={page.kpis.totalCount}
          loadedEntries={page.kpis.loadedEntries}
          loadedExits={page.kpis.loadedExits}
          restrictedHits={page.kpis.restrictedHits}
        />

        <ViolationsFilterBar
          geofences={page.geofences}
          vehicles={page.vehicles}
          vehicleId={page.vehicleId}
          geofenceId={page.geofenceId}
          startDate={page.startDate}
          endDate={page.endDate}
          hasRecords={page.violations.length > 0}
          isLoading={page.isLoading}
          onChangeVehicle={page.setVehicleId}
          onChangeGeofence={page.setGeofenceId}
          onChangeStartDate={page.setStartDate}
          onChangeEndDate={page.setEndDate}
          onApplyFilters={page.applyFilters}
          onClear={page.clearFilters}
          onExportCsv={() => exportViolationsAsCsv(page.violations)}
          onExportJson={() => exportViolationsAsJson(page.violations)}
        />

        <ViolationsHistoryTable
          violations={page.violations}
          totalCount={page.totalCount}
          limit={page.limit}
          offset={page.offset}
          isLoading={page.isLoading}
          onPageChange={page.setOffset}
        />
      </div>
    </div>
  );
}
