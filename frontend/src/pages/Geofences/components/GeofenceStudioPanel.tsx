import { ShieldAlert, ShieldCheck } from 'lucide-react';
import type { EntityStatus, GeofenceCategory, LatLonTuple } from '@/common/types/api.types';
import { BoundaryCoordinatesEditor } from '@/pages/Geofences/components/BoundaryCoordinatesEditor';

interface GeofenceStudioPanelProps {
  mode: 'create' | 'edit';
  name: string;
  onChangeName: (v: string) => void;
  description: string;
  onChangeDescription: (v: string) => void;
  category: GeofenceCategory;
  onChangeCategory: (v: GeofenceCategory) => void;
  status: EntityStatus;
  onChangeStatus: (v: EntityStatus) => void;
  coordinates: LatLonTuple[];
  onChangeCoordinates: (coords: LatLonTuple[]) => void;
  autoDeflect: boolean;
  onChangeAutoDeflect: (enabled: boolean) => void;
  validationChecks: {
    minPoints: boolean;
    validBounds: boolean;
    isClosed: boolean;
    hasUniqueVertices: boolean;
    noSelfIntersection: boolean;
  };
  validationErrors: string[];
  isSubmitting: boolean;
  onAutoClose: () => void;
  onSubmit: () => void;
  onCancel: () => void;
}

/**
 * Create/Edit Geofence & No-Entry Blocker form panel paired with the live preview map.
 */
export function GeofenceStudioPanel({
  mode,
  name,
  onChangeName,
  description,
  onChangeDescription,
  category,
  onChangeCategory,
  status,
  onChangeStatus,
  coordinates,
  onChangeCoordinates,
  autoDeflect,
  onChangeAutoDeflect,
  validationChecks,
  validationErrors,
  isSubmitting,
  onAutoClose,
  onSubmit,
  onCancel,
}: GeofenceStudioPanelProps) {
  const isBlocker = category === 'restricted_zone';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-3 rounded-lg border border-surface-stroke bg-surface-card p-4"
    >
      <div className="flex items-center justify-between border-b border-surface-stroke pb-2.5">
        <h2 className="text-sm font-semibold text-text-primary">
          {mode === 'edit' ? 'Edit Geofence Zone' : 'Create Geofence Zone'}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-text-muted hover:text-text-primary"
        >
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="gf-name" className="block text-[11px] font-medium text-text-secondary">
            Zone Name
          </label>
          <input
            id="gf-name"
            type="text"
            required
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="e.g. Okhla Delivery Hub"
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-1.5 text-xs text-text-primary"
          />
        </div>

        <div>
          <label htmlFor="gf-category" className="block text-[11px] font-medium text-text-secondary">
            Category
          </label>
          <select
            id="gf-category"
            value={category}
            onChange={(e) => onChangeCategory(e.target.value as GeofenceCategory)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="delivery_zone">Delivery Zone</option>
            <option value="restricted_zone">Restricted Zone</option>
            <option value="toll_zone">Toll Zone</option>
            <option value="customer_area">Customer Area</option>
          </select>
        </div>

        <div>
          <label htmlFor="gf-status" className="block text-[11px] font-medium text-text-secondary">
            Status
          </label>
          <select
            id="gf-status"
            value={status}
            onChange={(e) => onChangeStatus(e.target.value as EntityStatus)}
            className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <label className="flex cursor-pointer items-center justify-between rounded-md border border-surface-stroke bg-surface-subtle px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-medium text-text-primary">
          <ShieldAlert className="h-3.5 w-3.5 text-[#EF4444]" aria-hidden="true" />
          Path Blocker (No-Entry Restriction)
        </span>
        <input
          type="checkbox"
          checked={isBlocker}
          onChange={(e) => onChangeCategory(e.target.checked ? 'restricted_zone' : 'delivery_zone')}
          className="h-4 w-4 accent-[#EF4444]"
        />
      </label>

      {isBlocker && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5">
          <input
            type="checkbox"
            checked={autoDeflect}
            onChange={(e) => onChangeAutoDeflect(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-primary"
          />
          <div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-text-primary">
              <ShieldCheck className="h-3.5 w-3.5 text-accent-emerald" aria-hidden="true" />
              Auto-Deflect Approaching Simulated Vehicles
            </span>
            <p className="text-[11px] text-text-secondary">
              Routes simulated fleet traffic cleanly around this zone during playback.
            </p>
          </div>
        </label>
      )}

      <div>
        <label htmlFor="gf-desc" className="block text-[11px] font-medium text-text-secondary">
          Description
        </label>
        <input
          id="gf-desc"
          type="text"
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder="Optional boundary notes"
          className="mt-1 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-1.5 text-xs text-text-primary"
        />
      </div>

      <BoundaryCoordinatesEditor
        coordinates={coordinates}
        validationChecks={validationChecks}
        onChange={onChangeCoordinates}
        onAutoClose={onAutoClose}
      />

      {validationErrors.length > 0 && (
        <p role="alert" className="text-[11px] text-[#FCA5A5]">
          {validationErrors[0]}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting || !name.trim()}
        className="w-full rounded-md bg-primary py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90 disabled:opacity-50"
      >
        {isSubmitting ? 'Saving...' : mode === 'edit' ? 'Update Geofence' : 'Create Geofence'}
      </button>
    </form>
  );
}
