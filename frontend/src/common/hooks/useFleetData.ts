import { useAlertRulesQuery, useGeofencesQuery, useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import { queryClient } from '@/common/utils/queryClient';

/**
 * Shared fleet query hook powered by TanStack Query.
 * Automatically deduplicates concurrent requests, caches successful data in memory,
 * and retries at most twice if failing.
 *
 * @example
 * const { isLoadingFleet, isFleetLoaded, refreshFleet } = useFleetData();
 */
export function useFleetData() {
  const geofences = useGeofencesQuery();
  const vehicles = useVehiclesQuery();
  const alertRules = useAlertRulesQuery();

  const isError = geofences.isError || vehicles.isError || alertRules.isError;
  const activeError = geofences.error || vehicles.error || alertRules.error;

  return {
    isLoadingFleet: geofences.isLoading || vehicles.isLoading || alertRules.isLoading,
    isFleetLoaded: geofences.isSuccess && vehicles.isSuccess && alertRules.isSuccess,
    fleetError: isError ? (activeError instanceof Error ? activeError.message : 'Fleet query failed') : null,
    refreshFleet: async () => {
      await queryClient.invalidateQueries({ queryKey: ['geofences'] });
      await queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      await queryClient.invalidateQueries({ queryKey: ['alertRules'] });
    },
  };
}
