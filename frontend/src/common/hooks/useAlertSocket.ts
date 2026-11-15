import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { normalizeWsAlertMessage } from '@/common/utils/wsAlertNormalizer';
import { useAuthStore } from '@/store/useAuthStore';
import { useAppStore } from '@/store/useAppStore';

/**
 * Resolves the WebSocket URL and appends `?token=<accessToken>&user_id=<userId>`
 * because browser WebSocket APIs do not support custom `Authorization` headers.
 */
function buildWsUrl(accessToken: string, userId: string): string {
  const rawBase = (import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws/alerts').replace(
    /\/+$/,
    '',
  );
  const endpoint = rawBase.endsWith('/ws/alerts') ? rawBase : `${rawBase}/ws/alerts`;
  const params = new URLSearchParams({ token: accessToken, user_id: userId });
  return `${endpoint}?${params.toString()}`;
}

/**
 * Maintains a real-time WebSocket stream to `/ws/alerts` while authenticated.
 *
 * Behavior:
 * - Appends `?token=...&user_id=...` to the WS handshake URL.
 * - Handles `CONNECTION_ACK`, `PING`, and `GEOFENCE_ALERT` messages.
 * - Prepends alerts into `useAppStore.liveAlerts`, updates `lastTimeNs`, and fires
 *   `sonner` toasts (`toast.error` for `restricted_zone` / `critical`, else `toast.info`).
 * - Reconnects automatically with exponential backoff (`1s, 2s, 4s, 8s, max 30s`).
 *
 * @example
 * // Mounted once inside AppShell.tsx:
 * useAlertSocket();
 */
export function useAlertSocket(): void {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.userId);
  const retryDelayRef = useRef(1000);

  useEffect(() => {
    if (!isAuthenticated || !accessToken || !userId) {
      useAppStore.getState().setWsConnected(false);
      return;
    }

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const wsUrl = buildWsUrl(accessToken, userId);
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        retryDelayRef.current = 1000;
        useAppStore.getState().setWsConnected(true);
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const parsed = JSON.parse(event.data) as {
            type?: unknown;
            time_ns?: unknown;
          };
          if (typeof parsed?.time_ns === 'string' && parsed.time_ns) {
            useAppStore.getState().setLastTimeNs(parsed.time_ns);
          }

          if (parsed?.type === 'CONNECTION_ACK') {
            useAppStore.getState().setWsConnected(true);
            return;
          }

          if (parsed?.type === 'PING') {
            return;
          }

          const alert = normalizeWsAlertMessage(parsed);
          if (!alert) return;

          useAppStore.getState().pushLiveAlert(alert);
          const title = `${alert.vehicle.vehicle_number} ${alert.event_type === 'entry' ? 'entered' : 'exited'} ${alert.geofence.geofence_name}`;
          if (alert.geofence.category === 'restricted_zone' || alert.severity === 'critical') {
            toast.error(title, {
              description: `Critical restricted-zone ${alert.event_type} alert`,
            });
          } else {
            toast.info(title, {
              description: `Geofence ${alert.event_type} event logged`,
            });
          }
        } catch {
          // Ignore malformed frames
        }
      };

      socket.onclose = () => {
        useAppStore.getState().setWsConnected(false);
        if (disposed) return;
        const delay = retryDelayRef.current;
        retryDelayRef.current = Math.min(delay * 2, 30000);
        reconnectTimer = window.setTimeout(connect, delay);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      socket?.close();
      useAppStore.getState().setWsConnected(false);
    };
  }, [isAuthenticated, accessToken, userId]);
}
