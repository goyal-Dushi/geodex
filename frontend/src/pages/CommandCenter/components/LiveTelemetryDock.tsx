import { memo } from 'react';
import { ChevronDown, ChevronUp, Radio } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '@/common/components/EmptyState';
import { LiveAlertCard } from '@/common/components/LiveAlertCard';
import type { WsAlertMessage } from '@/common/types/api.types';
import { useAppStore } from '@/store/useAppStore';

interface LiveTelemetryDockProps {
  minimized: boolean;
  onToggleMinimize: () => void;
  onInspectAlert: (alert: WsAlertMessage) => void;
}

/**
 * Floating bottom-right HUD displaying strictly the 5 most recent real-time alerts
 * (`liveAlerts.slice(0, 5)`), or an explicit `"No data available"` empty state.
 * Subscribes to alerts independently to avoid re-rendering the parent Command Center canvas.
 */
export const LiveTelemetryDock = memo(function LiveTelemetryDock({
  minimized,
  onToggleMinimize,
  onInspectAlert,
}: LiveTelemetryDockProps) {
  const navigate = useNavigate();
  const liveAlerts = useAppStore((s) => s.liveAlerts);
  const wsConnected = useAppStore((s) => s.wsConnected);
  const recentFive = liveAlerts.slice(0, 5);

  return (
    <section
      aria-label="Live Telemetry Stream"
      className="pointer-events-auto absolute right-4 bottom-4 z-[900] w-80 sm:w-96 rounded-lg border border-surface-stroke bg-surface-card/90 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-surface-stroke px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Radio
            className={`h-3.5 w-3.5 ${wsConnected ? 'text-accent-emerald' : 'text-text-muted'}`}
            aria-hidden="true"
          />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-text-primary">
            Live Telemetry (Latest 5)
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/violations" className="text-[11px] font-medium text-accent-lavender hover:underline">
            History
          </Link>
          <button
            type="button"
            onClick={onToggleMinimize}
            aria-label={minimized ? 'Expand telemetry dock' : 'Minimize telemetry dock'}
            className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
          >
            {minimized ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="max-h-72 overflow-y-auto p-3">
          {recentFive.length === 0 ? (
            <EmptyState
              compact
              title="No data available"
              description="No live geofence alerts received yet."
            />
          ) : (
            <div className="space-y-2">
              {recentFive.map((alert) => (
                <LiveAlertCard
                  key={alert.event_id}
                  alert={alert}
                  onFocusMap={onInspectAlert}
                  onOpenViolations={(a) =>
                    navigate(`/violations?vehicle_id=${encodeURIComponent(a.vehicle.vehicle_id)}`)
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
});
