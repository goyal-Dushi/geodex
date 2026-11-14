import { MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { EmptyState } from '@/common/components/EmptyState';
import { PaginationBar } from '@/common/components/PaginationBar';
import type { ViolationRecord } from '@/common/types/api.types';
import { formatCoords, formatTimestamp } from '@/common/utils/formatters';
import { useAppStore } from '@/store/useAppStore';

interface ViolationsHistoryTableProps {
  violations: ViolationRecord[];
  totalCount: number;
  limit: number;
  offset: number;
  isLoading: boolean;
  onPageChange: (nextOffset: number) => void;
}

/**
 * Paginated violation audit table with `"View on Map"` deep-linking back to `/`.
 */
export function ViolationsHistoryTable({
  violations,
  totalCount,
  limit,
  offset,
  isLoading,
  onPageChange,
}: ViolationsHistoryTableProps) {
  const navigate = useNavigate();
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);

  const inspectOnMap = (record: ViolationRecord) => {
    setFocusedMapTarget({
      coordinates: [record.latitude, record.longitude],
      zoom: 15,
      label: `${record.vehicle_number} @ ${record.geofence_name}`,
    });
    navigate('/');
  };

  if (isLoading && violations.length === 0) {
    return (
      <div className="rounded-lg border border-surface-stroke bg-surface-card p-6 text-xs text-text-muted">
        Querying violation audit log...
      </div>
    );
  }

  if (violations.length === 0) {
    return (
      <EmptyState
        title="No data available"
        description="No violation or perimeter transition events match the current query."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-surface-stroke bg-surface-card">
      <div role="region" aria-label="Violations history table" tabIndex={0} className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <caption className="visually-hidden">Geofence transition audit history</caption>
          <thead className="border-b border-surface-stroke bg-surface-subtle text-[11px] uppercase tracking-wider text-text-muted">
            <tr>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Timestamp</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Vehicle / Driver</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Geofence Zone</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Event</th>
              <th scope="col" className="px-3.5 py-2.5 font-medium">Coordinates</th>
              <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-stroke/60">
            {violations.map((record) => (
              <tr key={record.id} className="hover:bg-surface-hover/50">
                <td className="px-3.5 py-3 font-mono text-[11px] text-text-secondary">
                  {formatTimestamp(record.timestamp || record.recorded_at)}
                </td>
                <td className="px-3.5 py-3">
                  <p className="font-mono font-semibold text-text-primary">{record.vehicle_number || '—'}</p>
                  {(record.driver_name || record.vehicle_type) ? (
                    <p className="text-[11px] text-text-muted">
                      {[record.driver_name, record.vehicle_type].filter(Boolean).join(' • ')}
                    </p>
                  ) : null}
                </td>
                <td className="px-3.5 py-3">
                  <p className="font-medium text-text-primary">{record.geofence_name || '—'}</p>
                  {record.geofence_category && (
                    <div className="mt-1">
                      <CategoryBadge category={record.geofence_category} compact />
                    </div>
                  )}
                </td>
                <td className="px-3.5 py-3">
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${record.event_type === 'entry'
                        ? 'bg-red-500/15 text-[#FCA5A5]'
                        : 'bg-emerald-500/15 text-accent-emerald'
                      }`}
                  >
                    {record.event_type}
                  </span>
                </td>
                <td className="px-3.5 py-3 font-mono text-[11px] text-text-secondary">
                  {formatCoords(record.latitude, record.longitude)}
                </td>
                <td className="px-3.5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => inspectOnMap(record)}
                    className="inline-flex items-center gap-1 rounded border border-surface-stroke bg-bg-primary px-2.5 py-1 text-[11px] font-medium text-accent-lavender hover:border-primary/50"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    View on Map
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginationBar
        totalCount={totalCount}
        limit={limit}
        offset={offset}
        onPageChange={onPageChange}
        itemLabel="events"
      />
    </div>
  );
}
