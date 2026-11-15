import { Activity, Bell, Menu, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { ApiResponse } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { formatTimeNs } from '@/common/utils/formatters';
import { useAppStore } from '@/store/useAppStore';

interface TelemetryHeaderProps {
  pageTitle: string;
  onOpenMobileMenu: () => void;
}

/**
 * Fixed top telemetry bar showing current route breadcrumb, WebSocket stream health,
 * Go backend `time_ns` execution latency, quick `/api/ping` verification, and unread alerts.
 */
export function TelemetryHeader({
  pageTitle,
  onOpenMobileMenu,
}: TelemetryHeaderProps) {
  const { post } = useHTTP();
  const wsConnected = useAppStore((s) => s.wsConnected);
  const lastTimeNs = useAppStore((s) => s.lastTimeNs);
  const unreadAlertCount = useAppStore((s) => s.unreadAlertCount);
  const setAlertDrawerOpen = useAppStore((s) => s.setAlertDrawerOpen);
  const [pinging, setPinging] = useState(false);

  const handlePing = async () => {
    setPinging(true);
    try {
      const res = await post<ApiResponse<{ pong: string; received_at: string }>>(
        '/api/ping',
        { ping: 'telemetry-check' },
      );
      toast.success(`Backend online (${formatTimeNs(res.time_ns)})`);
    } catch (err) {
      toast.error(extractApiError(err, 'Backend unreachable'));
    } finally {
      setPinging(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-surface-stroke bg-surface-container-low/95 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-surface-stroke bg-surface-container text-on-surface hover:bg-surface-container-high lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="hidden font-semibold tracking-wider text-text-secondary uppercase sm:inline">
            GEODEX
          </span>
          <span className="hidden text-outline sm:inline">/</span>
          <span className="font-semibold text-text-primary">{pageTitle}</span>
        </div>

        <div className="hidden h-4 w-px bg-surface-stroke md:block" />

        <div className="hidden items-center gap-2 rounded-full border border-surface-stroke bg-surface-container px-2.5 py-1 md:flex">
          <span
            className={`h-2 w-2 rounded-full ${
              wsConnected ? 'bg-tertiary animate-pulse' : 'bg-amber-400'
            }`}
            aria-hidden="true"
          />
          <span className="text-[11px] font-medium text-on-surface-variant">
            {wsConnected ? 'Real-time Stream Connected' : 'WebSocket Reconnecting'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handlePing()}
          disabled={pinging}
          title="Ping Go Backend (/api/ping)"
          className="hidden items-center gap-1.5 rounded-sm border border-surface-stroke bg-surface-container px-2.5 py-1 font-mono text-[11px] text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-text-primary sm:inline-flex"
        >
          <Activity className="h-3.5 w-3.5 text-tertiary" aria-hidden="true" />
          <span>time_ns:</span>
          <strong className="text-tertiary">{formatTimeNs(lastTimeNs)}</strong>
          <RefreshCw
            className={`h-3 w-3 text-outline ${pinging ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => setAlertDrawerOpen(true)}
          className="inline-flex h-8 items-center gap-2 rounded-sm border border-surface-stroke bg-surface-container px-2.5 text-xs font-medium text-on-surface transition-colors hover:bg-surface-container-high"
        >
          <Bell className="h-3.5 w-3.5 text-on-surface-variant" aria-hidden="true" />
          <span
            className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
              unreadAlertCount > 0
                ? 'bg-error-container text-on-error-container'
                : 'bg-surface-container-high text-text-secondary'
            }`}
          >
            {unreadAlertCount} {unreadAlertCount === 1 ? 'Alert' : 'Alerts'}
          </span>
        </button>
      </div>
    </header>
  );
}
