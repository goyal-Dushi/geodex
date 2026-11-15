import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useHTTP } from '@/common/hooks/useHTTP';
import { dispatchSimulationStep, TOTAL_STEPS } from '@/pages/CommandCenter/utils/simulatorTelemetry';
import { useAppStore } from '@/store/useAppStore';

export type PlaybackSpeed = 1 | 5 | 10;

/**
 * Page-scoped simulation loop hook driving 20-step vehicle route playback on the Command Center.
 * Executes sequential, non-racing async HTTP location updates and uses stable store reads
 * to avoid re-render timer teardowns during telemetry ticks.
 *
 * @example
 * const sim = useVehicleSimulator('all');
 * sim.start(); // Steps sequentially through waypoints 0..20 awaiting each HTTP post.
 */
export function useVehicleSimulator(selectedVehicleScope: string) {
  const { post } = useHTTP();
  const vehicleCount = useAppStore((s) => s.vehicles.length);
  const geofences = useAppStore((s) => s.geofences);
  const autoDeflectBlockers = useAppStore((s) => s.autoDeflectBlockers);
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);

  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const isRunningRef = useRef(false);
  const isDispatchingRef = useRef(false);
  const stepRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const restrictedZones = useMemo(
    () => geofences.filter((g) => g.category === 'restricted_zone' && g.status === 'active'),
    [geofences],
  );

  const activeDeflectors = useMemo(
    () => restrictedZones.filter((g) => Boolean(autoDeflectBlockers[g.id])),
    [restrictedZones, autoDeflectBlockers],
  );

  const configuredVehicles = useMemo(() => {
    const all = useAppStore.getState().vehicles;
    const scoped =
      selectedVehicleScope === 'all'
        ? all
        : all.filter((v) => v.id === selectedVehicleScope);
    return scoped.filter((v) => {
      const route = simulationRoutes[v.id];
      return Boolean(route?.start && route?.end);
    });
  }, [vehicleCount, selectedVehicleScope, simulationRoutes]);

  const dispatchStep = useCallback(
    async (stepIndex: number): Promise<boolean> => {
      if (isDispatchingRef.current) return false;
      isDispatchingRef.current = true;
      try {
        const ok = await dispatchSimulationStep({
          post,
          selectedVehicleScope,
          simulationRoutes,
          activeDeflectors,
          restrictedZones,
          stepIndex,
          shouldContinue: () => isRunningRef.current,
        });
        if (!ok) {
          isRunningRef.current = false;
          setIsRunning(false);
        }
        return ok;
      } finally {
        isDispatchingRef.current = false;
      }
    },
    [selectedVehicleScope, simulationRoutes, activeDeflectors, restrictedZones, post],
  );

  useEffect(() => {
    isRunningRef.current = isRunning;
    if (!isRunning) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (configuredVehicles.length === 0) {
      setIsRunning(false);
      isRunningRef.current = false;
      return;
    }

    let active = true;

    const scheduleNextTick = () => {
      if (!active || !isRunningRef.current) return;
      const intervalMs = Math.max(200, Math.round(1200 / speedRef.current));

      timerRef.current = window.setTimeout(async () => {
        if (!active || !isRunningRef.current) return;

        const nextStep = stepRef.current + 1;
        if (nextStep > TOTAL_STEPS) {
          setIsRunning(false);
          isRunningRef.current = false;
          toast.success('Simulation route completed.');
          return;
        }

        stepRef.current = nextStep;
        setCurrentStep(nextStep);

        const ok = await dispatchStep(nextStep);
        if (ok && active && isRunningRef.current) {
          scheduleNextTick();
        }
      }, intervalMs);
    };

    const runLoop = async () => {
      if (stepRef.current === 0) {
        const ok = await dispatchStep(0);
        if (!ok || !active || !isRunningRef.current) return;
      }
      scheduleNextTick();
    };

    void runLoop();

    return () => {
      active = false;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRunning, configuredVehicles.length, dispatchStep]);

  const start = useCallback(() => {
    if (configuredVehicles.length === 0) {
      toast.info('Configure Start and End coordinates before starting simulation.');
      return;
    }
    if (stepRef.current >= TOTAL_STEPS) {
      stepRef.current = 0;
      setCurrentStep(0);
    }
    isRunningRef.current = true;
    setIsRunning(true);
  }, [configuredVehicles.length]);

  const pause = useCallback(() => {
    isRunningRef.current = false;
    setIsRunning(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    isRunningRef.current = false;
    setIsRunning(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    stepRef.current = 0;
    setCurrentStep(0);
    if (configuredVehicles.length > 0) {
      void dispatchStep(0);
    }
  }, [configuredVehicles.length, dispatchStep]);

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
    configuredCount: configuredVehicles.length,
  };
}
