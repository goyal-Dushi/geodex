import type { GeofenceCategory } from '@/common/types/api.types';
import { GEOFENCE_CATEGORY_META } from '@/common/utils/formatters';

interface CategoryBadgeProps {
  category: GeofenceCategory;
  /** Optional custom text overriding the default category label (e.g., zone name). */
  label?: string;
  /** Uses shorter label (`Restricted` vs `Restricted (Blocker)`). */
  compact?: boolean;
}

/**
 * Semantic pill badge for geofence categories (`restricted_zone`, `delivery_zone`,
 * `toll_zone`, `customer_area`) styled with `DESIGN.md` status colors.
 */
export function CategoryBadge({ category, label, compact = false }: CategoryBadgeProps) {
  const meta = GEOFENCE_CATEGORY_META[category] ?? GEOFENCE_CATEGORY_META.delivery_zone;
  const text = label ?? (compact ? meta.shortLabel : meta.label);

  return (
    <span
      className={`inline-flex h-5 items-center gap-1.5 rounded-sm px-2 font-mono text-[11px] font-medium whitespace-nowrap ${meta.badgeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
