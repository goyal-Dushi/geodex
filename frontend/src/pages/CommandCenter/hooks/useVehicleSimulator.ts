import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { extractApiError } from '@/common/utils/apiClient';
import { updateVehicleLocation } from '@/common/utils/apiServices';
import { generateRouteWaypoints } from '@/pages/CommandCenter/utils/routeInterpolation';
import { useAppStore } from '@/store/useAppStore';

export type PlaybackSpeed = 1 | 5 | 10;

const TOTAL_STEPS = 20;

/**
 * Page-scoped simulation loop hook driving 20-step vehicle route playback on the Command Center.
 * On each tick (`1200ms / speed`), dispatches `POST /vehicles/location` for either the selected
 * vehicle or all vehicles with configured routes, updating marker coordinates & active geofences.
 *
 * @example
 * const sim = useVehicleSimulator('all');
 * sim.start(); // Advances steps 0..20 and dispatches GPS telemetry per tick.
 */
export function useVehicleSimulator(selectedVehicleScope: string) {
  const vehicles = useAppStore((s) => s.vehicles);
  const geofences = useAppStore((s) => s.geofences);
  const autoDeflectBlockers = useAppStore((s) => s.autoDeflectBlockers);
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const updateVehicleTelemetry = useAppStore((s) => s.updateVehicleTelemetry);

  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const stepRef = useRef(0);

  const restrictedZones = useMemo(
    () => geofences.filter((g) => g.category === 'restricted_zone' && g.status === 'active'),
    [geofences],
  );

  const activeDeflectors = useMemo(
    () => restrictedZones.filter((g) => Boolean(autoDeflectBlockers[g.id])),
    [restrictedZones, autoDeflectBlockers],
  );

  const targetVehicles = useMemo(() => {
    const list =
      selectedVehicleScope === 'all'
        ? vehicles
        : vehicles.filter((v) => v.id === selectedVehicleScope);
    return list.filter((v) => {
      const route = simulationRoutes[v.id];
      return Boolean(route?.start && route?.end);
    });
  }, [vehicles, selectedVehicleScope, simulationRoutes]);

  const dispatchStep = useCallback(
    async (stepIndex: number) => {
      for (const vehicle of targetVehicles) {
        const route = simulationRoutes[vehicle.id];
        if (!route?.start || !route?.end) continue;

        const { waypoints } = generateRouteWaypoints(
          route.start,
          route.end,
          TOTAL_STEPS,
          activeDeflectors,
          restrictedZones,
        );
        const point = waypoints[Math.min(stepIndex, waypoints.length - 1)];
        if (!point) continue;

        try {
          const res = await updateVehicleLocation({
            vehicle_id: vehicle.id,
            latitude: point[0],
            longitude: point[1],
            recorded_at: new Date().toISOString(),
          });
          updateVehicleTelemetry(
            vehicle.id,
            res.data.latitude,
            res.data.longitude,
            res.data.recorded_at,
            res.data.current_geofences ?? [],
          );
        } catch (err) {
          toast.error(extractApiError(err, `Telemetry failed for ${vehicle.vehicle_number}`));
          setIsRunning(false);
          break;
        }
      }
    },
    [targetVehicles, simulationRoutes, activeDeflectors, restrictedZones, updateVehicleTelemetry],
  );

  useEffect(() => {
    if (!isRunning) return;
    if (targetVehicles.length === 0) {
      setIsRunning(false);
      return;
    }

    const intervalMs = Math.max(200, Math.round(1200 / speed));
    const timer = window.setInterval(() => {
      const nextStep = stepRef.current + 1;
      if (nextStep > TOTAL_STEPS) {
        setIsRunning(false);
        toast.success('Simulation route completed.');
        return;
      }
      stepRef.current = nextStep;
      setCurrentStep(nextStep);
      void dispatchStep(nextStep);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isRunning, speed, targetVehicles.length, dispatchStep]);

  const start = useCallback(() => {
    if (targetVehicles.length === 0) {
      toast.info('Configure Start and End coordinates before starting simulation.');
      return;
    }
    if (stepRef.current >= TOTAL_STEPS) {
      stepRef.current = 0;
      setCurrentStep(0);
    }
    if (stepRef.current === 0) {
      void dispatchStep(0);
    }
    setIsRunning(true);
  }, [targetVehicles.length, dispatchStep]);

  const pause = useCallback(() => setIsRunning(false), []);

  const reset = useCallback(() => {
    setIsRunning(false);
    stepRef.current = 0;
    setCurrentStep(0);
    if (targetVehicles.length > 0) {
      void dispatchStep(0);
    }
  }, [targetVehicles.length, dispatchStep]);

  return {
    isRunning,
    currentStep,
    totalSteps: TOTAL_STEPS,
    speed,
    setSpeed,
    start,
    pause,
    reset,
    activeDeflectors,
    restrictedZones,
    configuredCount: targetVehicles.length,
  };
}
