import { ArrowDownLeft, ArrowUpRight, BellRing, RefreshCw } from 'lucide-react';
import type { AlertEventType, Geofence, Vehicle } from '@/common/types/api.types';
import type { VehicleScopeMode } from '@/pages/AlertRules/hooks/useAlertRulesPage';

interface AlertRuleBuilderCardProps {
  geofences: Geofence[];
  vehicles: Vehicle[];
  geofenceId: string;
  onChangeGeofenceId: (id: string) => void;
  scopeMode: VehicleScopeMode;
  onChangeScopeMode: (mode: VehicleScopeMode) => void;
  vehicleId: string;
  onChangeVehicleId: (id: string) => void;
  eventType: AlertEventType;
  onChangeEventType: (t: AlertEventType) => void;
  isEditing: boolean;
  isSubmitting: boolean;
  onSubmit: () => void;
  onCancelEdit: () => void;
}

const TRIGGER_OPTIONS: { id: AlertEventType; label: string; desc: string; icon: typeof ArrowDownLeft }[] = [
  { id: 'entry', label: 'Entry Alert', desc: 'Fires when a vehicle crosses into the zone', icon: ArrowDownLeft },
  { id: 'exit', label: 'Exit Alert', desc: 'Fires when a vehicle departs the zone', icon: ArrowUpRight },
  { id: 'both', label: 'Both Entry & Exit', desc: 'Fires on every perimeter transition', icon: RefreshCw },
];

/**
 * Guided 3-step Alert Rule Builder card:
 * 1) Target Geofence, 2) Vehicle Scope (`All Vehicles` vs `Specific Vehicle`), 3) Event Trigger.
 */
export function AlertRuleBuilderCard({
  geofences,
  vehicles,
  geofenceId,
  onChangeGeofenceId,
  scopeMode,
  onChangeScopeMode,
  vehicleId,
  onChangeVehicleId,
  eventType,
  onChangeEventType,
  isEditing,
  isSubmitting,
  onSubmit,
  onCancelEdit,
}: AlertRuleBuilderCardProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4 rounded-lg border border-surface-stroke bg-surface-card p-4"
    >
      <div className="flex items-center justify-between border-b border-surface-stroke pb-3">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-accent-lavender" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-text-primary">
            {isEditing ? 'Edit Alert Rule' : 'Configure Alert Rule'}
          </h2>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-xs text-text-muted hover:text-text-primary"
          >
            Cancel Edit
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div>
          <label htmlFor="rule-geofence" className="block text-xs font-medium text-text-secondary">
            Step 1 — Target Geofence
          </label>
          <select
            id="rule-geofence"
            required
            value={geofenceId}
            onChange={(e) => onChangeGeofenceId(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs text-text-primary"
          >
            <option value="">Select a geofence...</option>
            {geofences.map((gf) => (
              <option key={gf.id} value={gf.id}>
                {gf.name} ({gf.category.replace('_', ' ')})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-text-secondary">
            Step 2 — Vehicle Scope
          </span>
          <div className="flex rounded-md border border-surface-stroke bg-bg-primary p-1">
            {(['all', 'specific'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeScopeMode(mode)}
                aria-pressed={scopeMode === mode}
                className={`flex-1 rounded py-1 text-xs font-medium transition-colors ${
                  scopeMode === mode
                    ? 'bg-primary text-on-primary'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {mode === 'all' ? 'All Vehicles (Global)' : 'Specific Vehicle'}
              </button>
            ))}
          </div>
          {scopeMode === 'specific' && (
            <select
              aria-label="Select specific vehicle"
              value={vehicleId}
              onChange={(e) => onChangeVehicleId(e.target.value)}
              className="w-full rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs text-text-primary"
            >
              <option value="">Choose vehicle...</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.vehicle_number} — {v.driver_name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-text-secondary">
            Step 3 — Trigger Event
          </span>
          <div className="grid grid-cols-1 gap-1.5">
            {TRIGGER_OPTIONS.map(({ id, label, desc, icon: Icon }) => {
              const selected = eventType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeEventType(id)}
                  aria-pressed={selected}
                  className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'border-primary bg-primary/15 text-text-primary'
                      : 'border-surface-stroke bg-surface-subtle text-text-secondary hover:text-text-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-accent-lavender" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium">{label}</p>
                    <p className="truncate text-[10px] text-text-muted">{desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting || !geofenceId}
          className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : isEditing ? 'Update Alert Rule' : 'Activate Alert Rule'}
        </button>
      </div>
    </form>
  );
}
