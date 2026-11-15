import { toast } from 'sonner';
import type {
  ActiveGeofenceBadge,
  ApiResponse,
  Geofence,
  LatLonTuple,
  UpdateVehicleLocationResponse,
} from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { resolveRoadRoute } from '@/pages/CommandCenter/utils/routeInterpolation';
import { useAppStore } from '@/store/useAppStore';

export const TOTAL_STEPS = 20;

export interface DispatchStepOptions {
  post: <T = unknown, D = unknown>(url: string, data?: D, options?: any) => Promise<T>;
  selectedVehicleScope: string;
  simulationRoutes: Record<string, { start: LatLonTuple | null; end: LatLonTuple | null }>;
  activeDeflectors: Geofence[];
  restrictedZones: Geofence[];
  stepIndex: number;
  shouldContinue: () => boolean;
}

/**
 * Normalizes a `/vehicles/location` response payload, falling back to the dispatched
 * `[lat, lon]` waypoint and ISO timestamp if any field is missing from the envelope.
 */
export function extractTelemetryFix(
  response: unknown,
  fallbackPoint: LatLonTuple,
  fallbackIso: string,
): {
  latitude: number;
  longitude: number;
  recordedAt: string;
  currentGeofences: ActiveGeofenceBadge[];
} {
  const telemetry =
    (response as { data?: Partial<UpdateVehicleLocationResponse> })?.data ??
    (response as Partial<UpdateVehicleLocationResponse>);

  return {
    latitude:
      typeof telemetry?.latitude === 'number' && Number.isFinite(telemetry.latitude)
        ? telemetry.latitude
        : fallbackPoint[0],
    longitude:
      typeof telemetry?.longitude === 'number' && Number.isFinite(telemetry.longitude)
        ? telemetry.longitude
        : fallbackPoint[1],
    recordedAt: telemetry?.recorded_at || fallbackIso,
    currentGeofences: telemetry?.current_geofences ?? [],
  };
}

/**
 * Dispatches live GPS telemetry for simulated vehicles along their interpolated route waypoints.
 * Sends both `timestamp` and `recorded_at` and synchronizes response telemetry into Zustand.
 */
export async function dispatchSimulationStep({
  post,
  selectedVehicleScope,
  simulationRoutes,
  activeDeflectors,
  restrictedZones,
  stepIndex,
  shouldContinue,
}: DispatchStepOptions): Promise<boolean> {
  const all = useAppStore.getState().vehicles;
  const scoped =
    selectedVehicleScope === 'all'
      ? all
      : all.filter((v) => v.id === selectedVehicleScope);
  const targetList = scoped.filter((v) => {
    const r = simulationRoutes[v.id];
    return Boolean(r?.start && r?.end);
  });

  if (targetList.length === 0) return false;

  for (const vehicle of targetList) {
    if (!shouldContinue() && stepIndex !== 0) return false;

    const route = simulationRoutes[vehicle.id];
    if (!route?.start || !route?.end) continue;

    const { waypoints } = await resolveRoadRoute(
      route.start,
      route.end,
      TOTAL_STEPS,
      activeDeflectors,
      restrictedZones,
    );
    if (!shouldContinue() && stepIndex !== 0) return false;
    const point = waypoints[Math.min(stepIndex, waypoints.length - 1)];
    if (!point) continue;

    const now = new Date().toISOString();

    try {
      const res = await post<ApiResponse<UpdateVehicleLocationResponse>>(
        '/vehicles/location',
        {
          vehicle_id: vehicle.id,
          latitude: point[0],
          longitude: point[1],
          timestamp: now,
          recorded_at: now,
        },
      );
      const fix = extractTelemetryFix(res, point, now);

      useAppStore.getState().updateVehicleTelemetry(
        vehicle.id,
        fix.latitude,
        fix.longitude,
        fix.recordedAt,
        fix.currentGeofences,
      );
    } catch (err) {
      toast.error(extractApiError(err, `Telemetry failed for ${vehicle.vehicle_number}`));
      return false;
    }
  }

  return true;
}
