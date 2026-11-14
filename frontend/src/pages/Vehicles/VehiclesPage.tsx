import { RegisterVehiclePanel } from '@/pages/Vehicles/components/RegisterVehiclePanel';
import { VehicleLocationRouteDrawer } from '@/pages/Vehicles/components/VehicleLocationRouteDrawer';
import { VehiclesFilterBar } from '@/pages/Vehicles/components/VehiclesFilterBar';
import { VehiclesTable } from '@/pages/Vehicles/components/VehiclesTable';
import { useVehiclesPage } from '@/pages/Vehicles/hooks/useVehiclesPage';

/**
 * Vehicle Fleet & Route Configuration Page (`/vehicles`).
 * Combines fleet roster table, inline registration form, and live GPS/route configuration drawer.
 */
export function VehiclesPage() {
  const page = useVehiclesPage();

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header>
          <h1 className="text-lg font-semibold text-text-primary">
            Vehicle Fleet &amp; Route Configuration
          </h1>
          <p className="text-xs text-text-secondary">
            Register fleet units, inspect recent GPS breadcrumbs, and assign simulation routes.
          </p>
        </header>

        <VehiclesFilterBar
          searchQuery={page.searchQuery}
          typeFilter={page.typeFilter}
          statusFilter={page.statusFilter}
          isRegisterOpen={page.isRegisterOpen}
          onChangeSearch={page.setSearchQuery}
          onChangeType={page.setTypeFilter}
          onChangeStatus={page.setStatusFilter}
          onToggleRegister={() => page.setIsRegisterOpen((v) => !v)}
          onExportCsv={page.exportRosterCsv}
        />

        {page.isRegisterOpen && (
          <RegisterVehiclePanel
            duplicateError={page.duplicateError}
            isSubmitting={page.isSubmitting}
            onClearDuplicateError={() => page.setDuplicateError(null)}
            onSubmit={page.handleRegister}
            onCancel={() => page.setIsRegisterOpen(false)}
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className={page.selectedVehicle ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <VehiclesTable
              vehicles={page.filteredVehicles}
              selectedId={page.selectedVehicle?.id ?? null}
              simulationRoutes={page.simulationRoutes}
              isLoading={page.isLoading}
              onSelectVehicle={(id) =>
                page.setSelectedVehicleId((prev) => (prev === id ? null : id))
              }
            />
          </div>

          {page.selectedVehicle && (
            <div className="lg:col-span-4">
              <VehicleLocationRouteDrawer
                key={page.selectedVehicle.id}
                vehicle={page.selectedVehicle}
                route={page.simulationRoutes[page.selectedVehicle.id]}
                recentLocations={page.recentLocations}
                isLoadingBreadcrumbs={page.isLoadingBreadcrumbs}
                isSubmitting={page.isSubmitting}
                onPushGps={page.handlePushGps}
                onUpdateRoute={page.updateRoutePoint}
                onClose={() => page.setSelectedVehicleId(null)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
