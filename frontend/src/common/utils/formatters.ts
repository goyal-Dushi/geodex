import type { GeofenceCategory } from '@/common/types/api.types';

/** Visual styling tokens mapped to each `GeofenceCategory` per `DESIGN.md`. */
export interface CategoryVisualMeta {
  label: string;
  shortLabel: string;
  stroke: string;
  fill: string;
  dashArray?: string;
  badgeClass: string;
  dotClass: string;
}

/** Semantic color and badge styles shared by maps, tables, filters, and badges. */
export const GEOFENCE_CATEGORY_META: Record<GeofenceCategory, CategoryVisualMeta> = {
  restricted_zone: {
    label: 'Restricted (Blocker)',
    shortLabel: 'Restricted',
    stroke: '#EF4444',
    fill: 'rgba(239, 68, 68, 0.20)',
    dashArray: '6 4',
    badgeClass: 'bg-red-500/15 text-[#EF4444] border border-red-500/30',
    dotClass: 'bg-[#EF4444]',
  },
  delivery_zone: {
    label: 'Delivery Zone',
    shortLabel: 'Delivery',
    stroke: '#3B82F6',
    fill: 'rgba(59, 130, 246, 0.20)',
    badgeClass: 'bg-blue-500/15 text-[#60A5FA] border border-blue-500/30',
    dotClass: 'bg-[#3B82F6]',
  },
  toll_zone: {
    label: 'Toll Zone',
    shortLabel: 'Toll Zone',
    stroke: '#F59E0B',
    fill: 'rgba(245, 158, 11, 0.20)',
    badgeClass: 'bg-amber-500/15 text-[#FBBF24] border border-amber-500/30',
    dotClass: 'bg-[#F59E0B]',
  },
  customer_area: {
    label: 'Customer Area',
    shortLabel: 'Customer',
    stroke: '#10B981',
    fill: 'rgba(16, 185, 129, 0.20)',
    badgeClass: 'bg-emerald-500/15 text-[#34D399] border border-emerald-500/30',
    dotClass: 'bg-[#10B981]',
  },
};

/**
 * Formats Go backend nanosecond duration strings into human-readable latency (`µs` or `ms`).
 */
export function formatTimeNs(timeNs: string | null): string {
  if (!timeNs) return '—';
  const ns = Number(timeNs);
  if (!Number.isFinite(ns)) return '—';
  if (ns < 1_000) return `${ns} ns`;
  if (ns < 1_000_000) return `${(ns / 1_000).toFixed(0)} µs`;
  return `${(ns / 1_000_000).toFixed(2)} ms`;
}

/**
 * Formats an ISO-8601 timestamp into a compact locale date/time string.
 */
export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Formats an ISO-8601 timestamp as a relative time string (e.g., `"2m ago"`).
 */
export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return formatTimestamp(iso);
}

/**
 * Formats `[latitude, longitude]` coordinates in fixed 4-decimal monospace representation.
 */
export function formatCoords(lat: number | null, lon: number | null): string {
  if (lat === null || lon === null || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return '—';
  }
  return `[${lat.toFixed(4)}, ${lon.toFixed(4)}]`;
}
