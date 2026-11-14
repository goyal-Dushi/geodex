import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** Primary heading; defaults to `"No data available"` per project convention. */
  title?: string;
  /** Optional contextual detail explaining how to populate or recover data. */
  description?: string;
  /** Optional action button or link rendered below the message. */
  action?: ReactNode;
  /** Compact mode for tight floating HUDs and dropdowns. */
  compact?: boolean;
}

/**
 * Shared empty-state indicator rendered across tables, lists, and HUDs when
 * backend data is empty or unreachable. Never renders client-side dummy data.
 */
export function EmptyState({
  title = 'No data available',
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'px-3 py-5 gap-1.5' : 'px-6 py-10 gap-2.5'
      }`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-stroke bg-surface-container-low text-outline">
        <Inbox className="h-4 w-4" aria-hidden="true" />
      </div>
      <p className="text-xs font-semibold text-on-surface">{title}</p>
      {description && (
        <p className="max-w-xs text-[11px] leading-relaxed text-text-secondary">
          {description}
        </p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
