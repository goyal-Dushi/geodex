import { Bell, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { WsAlertMessage } from '@/common/types/api.types';
import { EmptyState } from '@/common/components/EmptyState';
import { LiveAlertCard } from '@/common/components/LiveAlertCard';
import { useAppStore } from '@/store/useAppStore';

/**
 * Global slide-over drawer displaying the full session history of WebSocket
 * `GEOFENCE_ALERT` events, with map camera focus and Violation History drill-down.
 */
export function LiveAlertDrawer() {
  const navigate = useNavigate();
  const isOpen = useAppStore((s) => s.isAlertDrawerOpen);
  const liveAlerts = useAppStore((s) => s.liveAlerts);
  const setAlertDrawerOpen = useAppStore((s) => s.setAlertDrawerOpen);
  const setFocusedMapTarget = useAppStore((s) => s.setFocusedMapTarget);

  if (!isOpen) return null;

  const handleFocusMap = (alert: WsAlertMessage) => {
    setFocusedMapTarget({
      coordinates: [alert.location.latitude, alert.location.longitude],
      zoom: 16,
      label: `${alert.vehicle.vehicle_number} • ${alert.geofence.geofence_name}`,
    });
    setAlertDrawerOpen(false);
    navigate('/');
  };

  const handleOpenViolations = (alert: WsAlertMessage) => {
    setAlertDrawerOpen(false);
    navigate(
      `/violations?vehicle_id=${encodeURIComponent(alert.vehicle.vehicle_id)}&geofence_id=${encodeURIComponent(alert.geofence.geofence_id)}`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Live WebSocket Alerts"
        className="flex h-full w-full max-w-md flex-col border-l border-surface-stroke bg-surface-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-surface-stroke bg-surface-container-low px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-text-primary">
              Live WebSocket Alert Stream
            </h2>
            <span className="rounded-sm bg-surface-container px-1.5 py-0.5 font-mono text-[10px] text-text-secondary">
              {liveAlerts.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAlertDrawerOpen(false)}
            aria-label="Close alert drawer"
            className="rounded-sm p-1 text-text-secondary hover:bg-surface-container-high hover:text-text-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {liveAlerts.length === 0 ? (
            <EmptyState
              title="No data available"
              description="Live geofence entry and exit alerts will appear here in real time as vehicles move."
            />
          ) : (
            liveAlerts.map((alert) => (
              <LiveAlertCard
                key={`${alert.event_id}-${alert.timestamp}`}
                alert={alert}
                onFocusMap={handleFocusMap}
                onOpenViolations={handleOpenViolations}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
