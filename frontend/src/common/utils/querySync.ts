import type { ActiveGeofenceBadge, AlertRule, Vehicle } from '@/common/types/api.types';

/**
 * Resolves the active live collection for pages backed by both TanStack Query and Zustand.
 * Prefers the live Zustand store once initial hydration succeeds so telemetry mutations
 * are never shadowed by `staleTime: Infinity` query snapshots, without triggering refetches.
 *
 * @example
 * const vehicles = resolveLiveCollection(isVehiclesLoaded, storeVehicles, queryVehicles);
 */
export function resolveLiveCollection<T>(
  isLoaded: boolean,
  storeItems: T[],
  queryItems?: T[],
): T[] {
  if (isLoaded || storeItems.length > 0) {
    return storeItems;
  }
  return queryItems ?? [];
}

/**
 * Immutably updates a single vehicle's latest GPS coordinates, timestamp, and occupied
 * geofences inside a fleet list.
 *
 * @example
 * const next = applyVehicleTelemetryToList(vehicles, id, 28.56, 77.32, iso, badges);
 */
export function applyVehicleTelemetryToList(
  vehicles: Vehicle[],
  vehicleId: string,
  lat: number,
  lon: number,
  recordedAt: string,
  activeGeofences: ActiveGeofenceBadge[],
): Vehicle[] {
  return vehicles.map((v) =>
    v.id === vehicleId
      ? {
          ...v,
          last_latitude: lat,
          last_longitude: lon,
          last_updated_at: recordedAt,
          active_geofences: activeGeofences,
        }
      : v,
  );
}

/**
 * Normalizes an `AlertRule` payload from `GET /alerts`, `POST /alerts/configure`, or
 * `PUT /alerts/{id}` so `id` is always populated even when the backend returns `alert_id`.
 *
 * @example
 * const normalized = normalizeAlertRule({ alert_id: 'alert_123', ...rest });
 * // normalized.id === 'alert_123'
 */
export function normalizeAlertRule(rule: AlertRule): AlertRule {
  const resolvedId = rule.id || rule.alert_id || '';
  return {
    ...rule,
    id: resolvedId,
    alert_id: rule.alert_id || resolvedId,
  };
}
