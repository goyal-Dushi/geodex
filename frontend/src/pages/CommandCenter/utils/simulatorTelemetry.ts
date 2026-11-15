import { toast } from 'sonner';
import type { ApiResponse, Geofence, LatLonTuple, UpdateVehicleLocationResponse } from '@/common/types/api.types';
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
      const telemetry =
        (res as unknown as { data?: UpdateVehicleLocationResponse })?.data ??
        (res as unknown as UpdateVehicleLocationResponse);

      useAppStore.getState().updateVehicleTelemetry(
        vehicle.id,
        telemetry.latitude,
        telemetry.longitude,
        telemetry.recorded_at,
        telemetry.current_geofences ?? [],
      );
    } catch (err) {
      toast.error(extractApiError(err, `Telemetry failed for ${vehicle.vehicle_number}`));
      return false;
    }
  }

  return true;
}
