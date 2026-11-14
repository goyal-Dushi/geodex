import { Plus, Search } from 'lucide-react';
import type { CategoryFilter } from '@/pages/Geofences/hooks/useGeofencesPage';

interface GeofenceCategoryFiltersProps {
  activeCategory: CategoryFilter;
  searchQuery: string;
  onChangeCategory: (category: CategoryFilter) => void;
  onChangeSearch: (query: string) => void;
  onStartCreate: () => void;
}

const FILTER_CHIPS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Zones' },
  { id: 'restricted_zone', label: 'Restricted Blockers' },
  { id: 'delivery_zone', label: 'Delivery' },
  { id: 'toll_zone', label: 'Toll' },
  { id: 'customer_area', label: 'Customer Area' },
];

/**
 * Filter bar for the Geofences manager featuring category chips, search input,
 * and a quick `+ New Zone` trigger.
 */
export function GeofenceCategoryFilters({
  activeCategory,
  searchQuery,
  onChangeCategory,
  onChangeSearch,
  onStartCreate,
}: GeofenceCategoryFiltersProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-surface-stroke bg-surface-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search geofences"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search zones by name or description..."
            className="w-full rounded-md border border-surface-stroke bg-bg-primary py-1.5 pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted"
          />
        </div>

        <button
          type="button"
          onClick={onStartCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary/90"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Zone
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_CHIPS.map((chip) => {
          const active = activeCategory === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onChangeCategory(chip.id)}
              aria-pressed={active}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'bg-primary/20 text-accent-lavender border border-primary/40'
                  : 'border border-surface-stroke bg-surface-subtle text-text-secondary hover:text-text-primary'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
