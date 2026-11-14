import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { AlertRuleBuilderCard } from '@/pages/AlertRules/components/AlertRuleBuilderCard';
import { AlertRulesTable } from '@/pages/AlertRules/components/AlertRulesTable';
import { useAlertRulesPage } from '@/pages/AlertRules/hooks/useAlertRulesPage';

/**
 * Alert Configuration Rules Page (`/alerts`).
 * Allows operators to bind `entry`, `exit`, or `both` alerts globally or per vehicle.
 */
export function AlertRulesPage() {
  const page = useAlertRulesPage();

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <header>
          <h1 className="text-lg font-semibold text-text-primary">Alert Configuration Rules</h1>
          <p className="text-xs text-text-secondary">
            Bind perimeter transition triggers to specific fleet vehicles or global fleet rules.
          </p>
        </header>

        <AlertRuleBuilderCard
          geofences={page.geofences}
          vehicles={page.vehicles}
          geofenceId={page.geofenceId}
          onChangeGeofenceId={page.setGeofenceId}
          scopeMode={page.scopeMode}
          onChangeScopeMode={page.setScopeMode}
          vehicleId={page.vehicleId}
          onChangeVehicleId={page.setVehicleId}
          eventType={page.eventType}
          onChangeEventType={page.setEventType}
          isEditing={Boolean(page.editingRule)}
          isSubmitting={page.isSubmitting}
          onSubmit={page.submitRule}
          onCancelEdit={page.resetBuilder}
        />

        <AlertRulesTable
          rules={page.filteredRules}
          searchQuery={page.searchQuery}
          isLoading={page.isLoading}
          onChangeSearch={page.setSearchQuery}
          onEdit={page.startEdit}
          onDelete={page.setDeleteTarget}
        />
      </div>

      <ConfirmDialog
        open={Boolean(page.deleteTarget)}
        title="Delete Alert Rule?"
        description="Vehicles crossing this perimeter will no longer trigger notifications for this rule."
        confirmLabel="Delete Rule"
        isSubmitting={page.isSubmitting}
        onConfirm={page.confirmDelete}
        onCancel={() => page.setDeleteTarget(null)}
      />
    </div>
  );
}
