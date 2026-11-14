import { useCallback, useEffect } from 'react';
import { getAlertRules, getGeofences, getVehicles } from '@/common/utils/apiServices';
import { extractApiError } from '@/common/utils/apiClient';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';

/**
 * Shared hook that loads and refreshes `geofences`, `vehicles`, and `alertRules`
 * into `useAppStore`. Reused by `AppShell` and management pages so data stays synced.
 *
 * @example
 * const { refreshFleet, isLoadingFleet, fleetError } = useFleetData(true);
 */
export function useFleetData(autoFetch = false) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoadingFleet = useAppStore((s) => s.isLoadingFleet);
  const fleetError = useAppStore((s) => s.fleetError);

  const refreshFleet = useCallback(async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const store = useAppStore.getState();
    store.setLoadingFleet(true);
    store.setFleetError(null);

    try {
      const [geoRes, vehRes, alertRes] = await Promise.all([
        getGeofences(),
        getVehicles(),
        getAlertRules(),
      ]);
      store.setGeofences(geoRes.data.geofences ?? []);
      store.setVehicles(vehRes.data.vehicles ?? []);
      store.setAlertRules(alertRes.data.alerts ?? []);
    } catch (err) {
      store.setFleetError(extractApiError(err, 'Unable to load fleet telemetry from backend.'));
    } finally {
      store.setLoadingFleet(false);
    }
  }, []);

  useEffect(() => {
    if (autoFetch && isAuthenticated) {
      void refreshFleet();
    }
  }, [autoFetch, isAuthenticated, refreshFleet]);

  return { refreshFleet, isLoadingFleet, fleetError };
}
