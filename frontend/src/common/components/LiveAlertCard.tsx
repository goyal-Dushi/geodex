import { Crosshair, ExternalLink } from 'lucide-react';
import type { WsAlertMessage } from '@/common/types/api.types';
import { CategoryBadge } from '@/common/components/CategoryBadge';
import { formatCoords, formatRelativeTime } from '@/common/utils/formatters';

interface LiveAlertCardProps {
  alert: WsAlertMessage;
  onFocusMap: (alert: WsAlertMessage) => void;
  onOpenViolations: (alert: WsAlertMessage) => void;
}

/**
 * Single alert card rendered inside `LiveAlertDrawer` and `LiveTelemetryDock`.
 * Displays vehicle number, geofence category badge, entry/exit event, coordinates,
 * and actions for camera focus or violation inspection.
 */
export function LiveAlertCard({
  alert,
  onFocusMap,
  onOpenViolations,
}: LiveAlertCardProps) {
  const isCritical =
    alert.geofence.category === 'restricted_zone' || alert.severity === 'critical';

  return (
    <div
      className={`rounded-lg border p-3 transition-colors ${
        isCritical
          ? 'border-red-500/35 bg-red-500/10 hover:bg-red-500/15'
          : 'border-surface-stroke bg-surface-container-low hover:bg-surface-container'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpenViolations(alert)}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge
              category={alert.geofence.category}
              label={alert.geofence.geofence_name}
              compact
            />
            <span className="rounded-sm bg-surface-container-high px-1.5 py-0.5 font-mono text-[10px] uppercase text-on-surface-variant">
              {alert.event_type}
            </span>
          </div>

          <p className="mt-1.5 text-xs font-semibold text-text-primary">
            {alert.vehicle.vehicle_number}{' '}
            <span className="font-normal text-text-secondary">
              ({alert.vehicle.driver_name})
            </span>
          </p>

          <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-text-muted">
            <span>
              {formatCoords(alert.location.latitude, alert.location.longitude)}
            </span>
            <span>•</span>
            <span>{formatRelativeTime(alert.timestamp)}</span>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onFocusMap(alert)}
            title="Focus map on alert coordinates"
            aria-label={`Focus map on ${alert.vehicle.vehicle_number}`}
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-surface-stroke bg-surface-container text-primary transition-colors hover:bg-surface-container-high"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenViolations(alert)}
            title="Inspect in Violation History"
            aria-label={`View ${alert.vehicle.vehicle_number} violations`}
            className="flex h-7 w-7 items-center justify-center rounded-sm border border-surface-stroke bg-surface-container text-text-secondary transition-colors hover:bg-surface-container-high hover:text-text-primary"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
