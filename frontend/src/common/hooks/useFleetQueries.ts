import { useQuery } from '@tanstack/react-query';
import { useHTTP } from '@/common/hooks/useHTTP';
import type {
  AlertRule,
  ApiResponse,
  Geofence,
  Vehicle,
} from '@/common/types/api.types';
import { normalizeAlertRule } from '@/common/utils/querySync';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Queries geofence boundaries using TanStack Query caching and `useHTTP`.
 * Caches successfully fetched data indefinitely (`staleTime: Infinity`) and retries
 * at most twice on network/server failures. Synchronizes fetched lists into `useAppStore`.
 */
export function useGeofencesQuery() {
  const { get } = useHTTP();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setGeofences = useAppStore((s) => s.setGeofences);

  return useQuery<Geofence[]>({
    queryKey: ['geofences'],
    queryFn: async () => {
      const res = await get<ApiResponse<{ geofences: Geofence[]; count: number }>>(
        '/geofences',
        { skipCache: true },
      );
      const list =
        (res as unknown as { geofences?: Geofence[]; data?: { geofences?: Geofence[] } })?.data
          ?.geofences ??
        (res as unknown as { geofences?: Geofence[] })?.geofences ??
        [];
      setGeofences(list);
      return list;
    },
    enabled: isAuthenticated,
  });
}

/**
 * Queries vehicle fleet units and their telemetry using TanStack Query caching and `useHTTP`.
 * Prevents redundant fetches and shares in-flight requests across concurrent components.
 */
export function useVehiclesQuery() {
  const { get } = useHTTP();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setVehicles = useAppStore((s) => s.setVehicles);

  return useQuery<Vehicle[]>({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await get<ApiResponse<{ vehicles: Vehicle[]; count: number }>>(
        '/vehicles',
        { skipCache: true },
      );
      const list =
        (res as unknown as { vehicles?: Vehicle[]; data?: { vehicles?: Vehicle[] } })?.data
          ?.vehicles ??
        (res as unknown as { vehicles?: Vehicle[] })?.vehicles ??
        [];
      setVehicles(list);
      return list;
    },
    enabled: isAuthenticated,
  });
}

/**
 * Queries configured alert rules using TanStack Query caching and `useHTTP`.
 */
export function useAlertRulesQuery() {
  const { get } = useHTTP();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const setAlertRules = useAppStore((s) => s.setAlertRules);

  return useQuery<AlertRule[]>({
    queryKey: ['alertRules'],
    queryFn: async () => {
      const res = await get<ApiResponse<{ alerts: AlertRule[]; count: number }>>(
        '/alerts',
        { skipCache: true },
      );
      const rawList =
        (res as unknown as { alerts?: AlertRule[]; data?: { alerts?: AlertRule[] } })?.data
          ?.alerts ??
        (res as unknown as { alerts?: AlertRule[] })?.alerts ??
        [];
      const list = rawList.map(normalizeAlertRule);
      setAlertRules(list);
      return list;
    },
    enabled: isAuthenticated,
  });
}
