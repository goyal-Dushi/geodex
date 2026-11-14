import { ArrowRight, MapPin, Pencil, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import type { Geofence } from '@/common/types/api.types';
import { formatTimestamp } from '@/common/utils/formatters';
import { calculatePolygonAreaKm2, getPolygonCenter } from '@/common/utils/spatialMath';
import { useAppStore } from '@/store/useAppStore';

interface GeofenceViewCardProps {
  geofence: Geofence;
  autoDeflectEnabled: boolean;
  onToggleAutoDeflect: (enabled: boolean) => void;
  onEdit: () => void;
}

/**
 * Read-only inspection card shown in the right studio column when viewing a persisted zone.
 * Includes deep links to configure alert rules (`/alerts?geofence_id=...`) or inspect on `/` map.
 */
export function GeofenceViewCard({
  geofence,
  autoDeflectEnabled,
  onToggleAutoDeflect,
  onEdit,
}: GeofenceViewCardProps) {
  const navigate = useNavigate();
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);
  const area = calculatePolygonAreaKm2(geofence.coordinates);

  const openCommandCenter = () => {
    const center = getPolygonCenter(geofence.coordinates);
    if (center) {
      setFocusedMapTarget({
        coordinates: center,
        zoom: 14,
        label: geofence.name,
      });
    }
    navigate('/');
  };

  return (
    <div className="space-y-4 rounded-lg border border-surface-stroke bg-surface-card p-4">
      <div className="flex items-start justify-between gap-2 border-b border-surface-stroke pb-3">
        <div>
          <CategoryBadge category={geofence.category} />
          <h2 className="mt-2 text-base font-semibold text-text-primary">{geofence.name}</h2>
          <p className="mt-1 text-xs text-text-secondary">
            {geofence.description || 'No description provided.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-1.5 rounded-md border border-surface-stroke px-2.5 py-1.5 text-xs font-medium text-text-primary hover:bg-surface-hover"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </button>
      </div>

      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-md bg-surface-subtle p-2.5">
          <dt className="text-[11px] text-text-muted">Computed Area</dt>
          <dd className="mt-0.5 font-mono font-semibold text-text-primary">{area.toFixed(3)} km²</dd>
        </div>
        <div className="rounded-md bg-surface-subtle p-2.5">
          <dt className="text-[11px] text-text-muted">Polygon Vertices</dt>
          <dd className="mt-0.5 font-mono font-semibold text-text-primary">
            {geofence.coordinates.length} points (Closed)
          </dd>
        </div>
        <div className="col-span-2 rounded-md bg-surface-subtle p-2.5">
          <dt className="text-[11px] text-text-muted">Created</dt>
          <dd className="mt-0.5 font-mono text-text-secondary">{formatTimestamp(geofence.created_at)}</dd>
        </div>
      </dl>

      {geofence.category === 'restricted_zone' && (
        <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-red-500/30 bg-red-500/10 p-3">
          <input
            type="checkbox"
            checked={autoDeflectEnabled}
            onChange={(e) => onToggleAutoDeflect(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-primary"
          />
          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-text-primary">
              <ShieldCheck className="h-3.5 w-3.5 text-accent-emerald" aria-hidden="true" />
              Auto-Deflect Approaching Simulated Vehicles
            </span>
            <p className="mt-0.5 text-[11px] text-text-secondary">
              Simulated vehicles avoid crossing this no-entry boundary when a detour exists.
            </p>
          </div>
        </label>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => navigate(`/alerts?geofence_id=${geofence.id}`)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-2 text-xs font-semibold text-on-primary hover:bg-primary/90"
        >
          Configure Alert Rule
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={openCommandCenter}
          className="inline-flex items-center justify-center gap-1.5 rounded-md border border-surface-stroke bg-bg-primary px-3 py-2 text-xs font-medium text-text-primary hover:bg-surface-hover"
        >
          <MapPin className="h-3.5 w-3.5 text-accent-lavender" aria-hidden="true" />
          Open in Command Center
        </button>
      </div>
    </div>
  );
}
