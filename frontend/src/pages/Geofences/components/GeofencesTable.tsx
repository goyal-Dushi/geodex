import { Eye, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { EmptyState } from '@/common/components/EmptyState';
import type { Geofence } from '@/common/types/api.types';
import { calculatePolygonAreaKm2 } from '@/common/utils/spatialMath';

interface GeofencesTableProps {
  geofences: Geofence[];
  selectedId: string | null;
  autoDeflectBlockers: Record<string, boolean>;
  isLoading: boolean;
  onView: (gf: Geofence) => void;
  onEdit: (gf: Geofence) => void;
  onDelete: (gf: Geofence) => void;
}

/**
 * Accessible table displaying persisted geofences with vertex counts, computed area,
 * Auto-Deflect indicator, and row actions (`View`, `Edit`, `Delete`).
 */
export function GeofencesTable({
  geofences,
  selectedId,
  autoDeflectBlockers,
  isLoading,
  onView,
  onEdit,
  onDelete,
}: GeofencesTableProps) {
  if (isLoading && geofences.length === 0) {
    return (
      <div className="rounded-lg border border-surface-stroke bg-surface-card p-6 text-xs text-text-muted">
        Loading geofences...
      </div>
    );
  }

  if (geofences.length === 0) {
    return (
      <EmptyState
        title="No data available"
        description="No geofence polygons match the active filters or exist on the backend yet."
      />
    );
  }

  return (
    <div
      role="region"
      aria-label="Configured geofences"
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-surface-stroke bg-surface-card"
    >
      <table className="w-full border-collapse text-left text-xs">
        <caption className="visually-hidden">Geofence boundaries and no-entry blockers</caption>
        <thead className="border-b border-surface-stroke bg-surface-subtle text-[11px] uppercase tracking-wider text-text-muted">
          <tr>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Zone Name</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Category</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Area / Vertices</th>
            <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
            <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-stroke/60">
          {geofences.map((gf) => {
            const selected = gf.id === selectedId;
            const area = calculatePolygonAreaKm2(gf.coordinates);
            return (
              <tr
                key={gf.id}
                className={`transition-colors ${
                  selected ? 'bg-primary/10' : 'hover:bg-surface-hover/50'
                }`}
              >
                <td className="px-3.5 py-3">
                  <button
                    type="button"
                    onClick={() => onView(gf)}
                    className="text-left font-medium text-text-primary hover:text-accent-lavender"
                  >
                    {gf.name}
                  </button>
                  {gf.category === 'restricted_zone' && autoDeflectBlockers[gf.id] && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-accent-emerald">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      Auto-Deflect ON
                    </span>
                  )}
                </td>
                <td className="px-3.5 py-3">
                  <CategoryBadge category={gf.category} compact />
                </td>
                <td className="px-3.5 py-3 font-mono text-[11px] text-text-secondary">
                  {area.toFixed(2)} km² • {gf.coordinates.length} pts
                </td>
                <td className="px-3.5 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${
                      gf.status === 'active'
                        ? 'bg-emerald-500/15 text-accent-emerald'
                        : 'bg-surface-subtle text-text-muted'
                    }`}
                  >
                    {gf.status}
                  </span>
                </td>
                <td className="px-3.5 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onView(gf)}
                      aria-label={`View ${gf.name}`}
                      className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(gf)}
                      aria-label={`Edit ${gf.name}`}
                      className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-accent-lavender"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(gf)}
                      aria-label={`Delete ${gf.name}`}
                      className="rounded p-1.5 text-text-secondary hover:bg-red-500/15 hover:text-[#FCA5A5]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
