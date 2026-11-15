import { Globe, Pencil, Search, Trash2, Truck } from 'lucide-react';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { EmptyState } from '@/common/components/EmptyState';
import type { AlertRule } from '@/common/types/api.types';
import { formatTimestamp } from '@/common/utils/formatters';

interface AlertRulesTableProps {
  rules: AlertRule[];
  searchQuery: string;
  isLoading: boolean;
  onChangeSearch: (q: string) => void;
  onEdit: (rule: AlertRule) => void;
  onDelete: (rule: AlertRule) => void;
}

/**
 * Searchable table of configured geofence alert rules with global vs vehicle scope badges
 * and Edit/Delete actions.
 */
export function AlertRulesTable({
  rules,
  searchQuery,
  isLoading,
  onChangeSearch,
  onEdit,
  onDelete,
}: AlertRulesTableProps) {
  return (
    <div className="space-y-3 rounded-lg border border-surface-stroke bg-surface-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-text-primary">
          Active Alert Rules ({rules.length})
        </h2>
        <div className="relative w-full max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search alert rules"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Filter by zone, plate, or event..."
            className="w-full rounded-md border border-surface-stroke bg-bg-primary py-1.5 pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted"
          />
        </div>
      </div>

      {isLoading && rules.length === 0 ? (
        <p className="py-4 text-xs text-text-muted">Loading alert rules...</p>
      ) : rules.length === 0 ? (
        <EmptyState
          title="No data available"
          description="No alert rules configured or matching your search."
        />
      ) : (
        <div role="region" aria-label="Alert rules table" tabIndex={0} className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="visually-hidden">Configured geofence alert rules</caption>
            <thead className="border-b border-surface-stroke bg-surface-subtle text-[11px] uppercase tracking-wider text-text-muted">
              <tr>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Geofence</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Vehicle Scope</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Trigger</th>
                <th scope="col" className="px-3.5 py-2.5 font-medium">Created</th>
                <th scope="col" className="px-3.5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-stroke/60">
              {rules.map((rule) => (
                <tr key={rule.id || rule.alert_id} className="hover:bg-surface-hover/50">
                  <td className="px-3.5 py-3">
                    <p className="font-medium text-text-primary">
                      {rule.geofence_name ?? rule.geofence_id}
                    </p>
                    {rule.geofence_category && (
                      <div className="mt-1">
                        <CategoryBadge category={rule.geofence_category} compact />
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-3">
                    {rule.vehicle_id ? (
                      <span className="inline-flex items-center gap-1.5 font-mono text-text-primary">
                        <Truck className="h-3.5 w-3.5 text-accent-lavender" aria-hidden="true" />
                        {rule.vehicle_number ?? rule.vehicle_id}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-accent-lavender">
                        <Globe className="h-3 w-3" aria-hidden="true" />
                        All Vehicles (Global)
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-3 font-mono uppercase text-text-primary">
                    {rule.event_type}
                  </td>
                  <td className="px-3.5 py-3 font-mono text-[11px] text-text-secondary">
                    {formatTimestamp(rule.created_at)}
                  </td>
                  <td className="px-3.5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(rule)}
                        aria-label="Edit alert rule"
                        className="rounded p-1.5 text-text-secondary hover:bg-surface-hover hover:text-accent-lavender"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(rule)}
                        aria-label="Delete alert rule"
                        className="rounded p-1.5 text-text-secondary hover:bg-red-500/15 hover:text-[#FCA5A5]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
