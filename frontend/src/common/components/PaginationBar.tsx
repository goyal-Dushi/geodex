import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationBarProps {
  totalCount: number;
  limit: number;
  offset: number;
  onPageChange: (nextOffset: number) => void;
  itemLabel?: string;
}

/**
 * Reusable pagination bar shared across `VehiclesPage`, `AlertRulesPage`, and `ViolationsPage`.
 */
export function PaginationBar({
  totalCount,
  limit,
  offset,
  onPageChange,
  itemLabel = 'records',
}: PaginationBarProps) {
  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const startIdx = totalCount === 0 ? 0 : offset + 1;
  const endIdx = Math.min(offset + limit, totalCount);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-stroke bg-surface-container-low px-4 py-2.5 text-xs">
      <div className="font-mono text-[11px] text-text-secondary">
        Showing <span className="font-semibold text-on-surface">{startIdx}</span>–
        <span className="font-semibold text-on-surface">{endIdx}</span> of{' '}
        <span className="font-semibold text-on-surface">{totalCount}</span> {itemLabel}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(0, offset - limit))}
          className="inline-flex h-7 items-center gap-1 rounded-sm border border-surface-stroke bg-surface-container px-2.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <span className="px-2 font-mono text-[11px] text-primary">
          Page {currentPage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(offset + limit)}
          className="inline-flex h-7 items-center gap-1 rounded-sm border border-surface-stroke bg-surface-container px-2.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
