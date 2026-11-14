import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { GeofenceCategoryFilters } from '@/pages/Geofences/components/GeofenceCategoryFilters';
import { GeofencePreviewMap } from '@/pages/Geofences/components/GeofencePreviewMap';
import { GeofenceStudioPanel } from '@/pages/Geofences/components/GeofenceStudioPanel';
import { GeofencesTable } from '@/pages/Geofences/components/GeofencesTable';
import { GeofenceViewCard } from '@/pages/Geofences/components/GeofenceViewCard';
import { useGeofencesPage } from '@/pages/Geofences/hooks/useGeofencesPage';

/**
 * Geofences & No-Entry Blockers Manager (`/geofences`).
 * Split 60/40 workspace with searchable table on the left and interactive preview
 * map + Create/Edit/View polygon studio on the right.
 */
export function GeofencesPage() {
  const page = useGeofencesPage();
  const editable = page.panelMode === 'create' || page.panelMode === 'edit';
  const activeCoords =
    editable ? page.draftCoords : page.selectedGeofence?.coordinates ?? [];
  const activeCategory =
    editable ? page.category : page.selectedGeofence?.category ?? 'delivery_zone';

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header>
          <h1 className="text-lg font-semibold text-text-primary">
            Geofences &amp; No-Entry Blockers
          </h1>
          <p className="text-xs text-text-secondary">
            Define delivery perimeters, restricted path blockers, and closed boundary rings.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <GeofenceCategoryFilters
              activeCategory={page.categoryFilter}
              searchQuery={page.searchQuery}
              onChangeCategory={page.setCategoryFilter}
              onChangeSearch={page.setSearchQuery}
              onStartCreate={page.startCreate}
            />
            <GeofencesTable
              geofences={page.filteredGeofences}
              selectedId={page.selectedGeofence?.id ?? null}
              autoDeflectBlockers={page.autoDeflectBlockers}
              isLoading={page.isLoading}
              onView={page.startView}
              onEdit={page.startEdit}
              onDelete={page.setDeleteTarget}
            />
          </div>

          <div className="space-y-3 lg:col-span-5">
            <GeofencePreviewMap
              geofences={page.geofences}
              selectedGeofenceId={page.selectedGeofence?.id ?? null}
              editable={editable}
              category={activeCategory}
              coordinates={activeCoords}
              onChangeCoordinates={page.setDraftCoords}
              onSelectGeofence={page.startView}
            />

            {page.panelMode === 'view' && page.selectedGeofence ? (
              <GeofenceViewCard
                geofence={page.selectedGeofence}
                autoDeflectEnabled={Boolean(page.autoDeflectBlockers[page.selectedGeofence.id])}
                onToggleAutoDeflect={(enabled) =>
                  page.setAutoDeflectBlocker(page.selectedGeofence!.id, enabled)
                }
                onEdit={() => page.startEdit(page.selectedGeofence!)}
              />
            ) : (
              <GeofenceStudioPanel
                mode={page.panelMode === 'edit' ? 'edit' : 'create'}
                name={page.name}
                onChangeName={page.setName}
                description={page.description}
                onChangeDescription={page.setDescription}
                category={page.category}
                onChangeCategory={page.setCategory}
                status={page.status}
                onChangeStatus={page.setStatus}
                coordinates={page.draftCoords}
                onChangeCoordinates={page.setDraftCoords}
                autoDeflect={page.draftAutoDeflect}
                onChangeAutoDeflect={page.setDraftAutoDeflect}
                validationChecks={page.validation.checks}
                validationErrors={page.validation.errors}
                isSubmitting={page.isSubmitting}
                onAutoClose={page.handleAutoClose}
                onSubmit={page.saveGeofence}
                onCancel={page.startCreate}
              />
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(page.deleteTarget)}
        title={`Delete "${page.deleteTarget?.name ?? ''}"?`}
        description="This removes the geofence perimeter from active tracking and alert matching."
        confirmLabel="Delete Zone"
        isSubmitting={page.isSubmitting}
        onConfirm={page.confirmDelete}
        onCancel={() => page.setDeleteTarget(null)}
      />
    </div>
  );
}
