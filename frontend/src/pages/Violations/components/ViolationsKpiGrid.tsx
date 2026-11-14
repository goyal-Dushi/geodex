import { Activity, ArrowDownLeft, ArrowUpRight, ShieldAlert } from 'lucide-react';

interface ViolationsKpiGridProps {
  totalCount: number;
  loadedEntries: number;
  loadedExits: number;
  restrictedHits: number;
}

/**
 * Top KPI summary strip calculated strictly from real fetched violation history records.
 */
export function ViolationsKpiGrid({
  totalCount,
  loadedEntries,
  loadedExits,
  restrictedHits,
}: ViolationsKpiGridProps) {
  const cards = [
    { label: 'Total Matching Records', value: totalCount, icon: Activity, tone: 'text-accent-lavender' },
    { label: 'Restricted Incursions (Page)', value: restrictedHits, icon: ShieldAlert, tone: 'text-[#EF4444]' },
    { label: 'Perimeter Entries (Page)', value: loadedEntries, icon: ArrowDownLeft, tone: 'text-accent-emerald' },
    { label: 'Perimeter Exits (Page)', value: loadedExits, icon: ArrowUpRight, tone: 'text-[#3B82F6]' },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(({ label, value, icon: Icon, tone }) => (
        <div
          key={label}
          className="flex items-center justify-between rounded-lg border border-surface-stroke bg-surface-card p-3.5"
        >
          <div>
            <p className="text-[11px] font-medium text-text-secondary">{label}</p>
            <p className="mt-1 font-mono text-xl font-bold text-text-primary">{value}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-subtle">
            <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
          </div>
        </div>
      ))}
    </div>
  );
}
