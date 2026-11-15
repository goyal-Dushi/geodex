import { useCallback } from 'react';
import { toast } from 'sonner';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { ApiResponse, LatLonTuple, MapMode, UpdateVehicleLocationResponse } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { useAppStore } from '@/store/useAppStore';

interface UseCommandMapActionsOptions {
  activeVehicleId: string | null;
  pickStep: 'start' | 'end';
  setPickStep: React.Dispatch<React.SetStateAction<'start' | 'end'>>;
  setActiveMapMode: (mode: MapMode) => void;
}

/**
 * Encapsulates map interaction handlers for picking route endpoints and manual GPS teleportation.
 */
export function useCommandMapActions({
  activeVehicleId,
  pickStep,
  setPickStep,
  setActiveMapMode,
}: UseCommandMapActionsOptions) {
  const { post } = useHTTP();
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const setSimulationRoute = useAppStore((s) => s.setSimulationRoute);
  const updateVehicleTelemetry = useAppStore((s) => s.updateVehicleTelemetry);

  const handlePickRoutePoint = useCallback(
    (coords: LatLonTuple) => {
      if (!activeVehicleId) {
        toast.error('Register or select a vehicle first.');
        setActiveMapMode('pan');
        return;
      }
      const existing = simulationRoutes[activeVehicleId] ?? { start: null, end: null };
      if (pickStep === 'start') {
        setSimulationRoute(activeVehicleId, { start: coords, end: existing.end });
        setPickStep('end');
        toast.info('Start point set. Click map for End point.');
      } else {
        setSimulationRoute(activeVehicleId, { start: existing.start, end: coords });
        setPickStep('start');
        setActiveMapMode('pan');
        toast.success('Route endpoints updated.');
      }
    },
    [activeVehicleId, pickStep, simulationRoutes, setSimulationRoute, setActiveMapMode, setPickStep],
  );

  const handleTeleportPoint = useCallback(
    async (coords: LatLonTuple) => {
      if (!activeVehicleId) {
        toast.error('Select a vehicle to push GPS telemetry.');
        return;
      }
      try {
        const res = await post<ApiResponse<UpdateVehicleLocationResponse>>(
          '/vehicles/location',
          {
            vehicle_id: activeVehicleId,
            latitude: coords[0],
            longitude: coords[1],
            recorded_at: new Date().toISOString(),
          },
          { invalidateKeys: [['vehicles']] },
        );
        const telemetry =
          (res as unknown as { data?: UpdateVehicleLocationResponse })?.data ??
          (res as unknown as UpdateVehicleLocationResponse);
        updateVehicleTelemetry(
          activeVehicleId,
          telemetry.latitude,
          telemetry.longitude,
          telemetry.recorded_at,
          telemetry.current_geofences ?? [],
        );
        toast.success('Manual GPS telemetry pushed.');
      } catch (err) {
        toast.error(extractApiError(err, 'Failed to push manual GPS coordinate.'));
      } finally {
        setActiveMapMode('pan');
      }
    },
    [activeVehicleId, updateVehicleTelemetry, setActiveMapMode],
  );

  return { handlePickRoutePoint, handleTeleportPoint };
}
