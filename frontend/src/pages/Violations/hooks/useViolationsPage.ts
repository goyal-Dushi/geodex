import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useGeofencesQuery, useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { ApiResponse, ViolationHistoryResponse, ViolationRecord } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { useAppStore } from '@/store/useAppStore';

const PAGE_SIZE = 20;

/**
 * Page-scoped hook syncing `?vehicle_id=` and `?geofence_id=` URL params with
 * paginated `GET /violations/history` queries and real KPI summaries.
 *
 * @example
 * const page = useViolationsPage();
 * // Changing filters resets offset to 0 and re-queries the backend.
 */
export function useViolationsPage() {
  const { get } = useHTTP();
  const { data: queryGeofences } = useGeofencesQuery();
  const { data: queryVehicles } = useVehiclesQuery();
  const [searchParams, setSearchParams] = useSearchParams();
  const storeGeofences = useAppStore((s) => s.geofences);
  const storeVehicles = useAppStore((s) => s.vehicles);
  const geofences = queryGeofences ?? storeGeofences;
  const vehicles = queryVehicles ?? storeVehicles;

  const [vehicleId, setVehicleId] = useState(searchParams.get('vehicle_id') ?? '');
  const [geofenceId, setGeofenceId] = useState(searchParams.get('geofence_id') ?? '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [offset, setOffset] = useState(0);

  const [violations, setViolations] = useState<ViolationRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await get<ApiResponse<ViolationHistoryResponse>>('/violations/history', {
        params: {
          vehicle_id: vehicleId || undefined,
          geofence_id: geofenceId || undefined,
          start_date: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : undefined,
          end_date: endDate ? new Date(`${endDate}T23:59:59Z`).toISOString() : undefined,
          limit: PAGE_SIZE,
          offset,
        },
        forceRefetch: true,
      });
      const rawList =
        (res as unknown as { violations?: ViolationRecord[]; data?: { violations?: ViolationRecord[] } })?.data
          ?.violations ??
        (res as unknown as { violations?: ViolationRecord[] })?.violations ??
        [];
      const count =
        (res as unknown as { total_count?: number; data?: { total_count?: number } })?.data?.total_count ??
        (res as unknown as { total_count?: number })?.total_count ??
        0;
      const normalized = rawList.map((rec) => {
        const gf = geofences.find((g) => g.id === rec.geofence_id);
        const vh = vehicles.find((v) => v.id === rec.vehicle_id);
        return {
          ...rec,
          timestamp: rec.timestamp || rec.recorded_at,
          recorded_at: rec.recorded_at || rec.timestamp,
          driver_name: rec.driver_name || vh?.driver_name || '',
          vehicle_type: rec.vehicle_type || vh?.vehicle_type,
          geofence_category: rec.geofence_category || gf?.category,
        };
      });
      setViolations(normalized);
      setTotalCount(count);
    } catch (err) {
      setViolations([]);
      setTotalCount(0);
      toast.error(extractApiError(err, 'Failed to fetch violations history.'));
    } finally {
      setIsLoading(false);
    }
}, [vehicleId, geofenceId, startDate, endDate, offset, get, geofences, vehicles]);

useEffect(() => {
  void fetchHistory();
}, [fetchHistory]);

const syncUrlParams = useCallback(
  (nextVehicleId: string, nextGeofenceId: string) => {
    const next = new URLSearchParams();
    if (nextVehicleId) next.set('vehicle_id', nextVehicleId);
    if (nextGeofenceId) next.set('geofence_id', nextGeofenceId);
    setSearchParams(next, { replace: true });
  },
  [setSearchParams],
);

const updateVehicleFilter = useCallback(
  (nextId: string) => {
    setVehicleId(nextId);
    setOffset(0);
    syncUrlParams(nextId, geofenceId);
  },
  [geofenceId, syncUrlParams],
);

const updateGeofenceFilter = useCallback(
  (nextId: string) => {
    setGeofenceId(nextId);
    setOffset(0);
    syncUrlParams(vehicleId, nextId);
  },
  [vehicleId, syncUrlParams],
);

const clearFilters = useCallback(() => {
  setVehicleId('');
  setGeofenceId('');
  setStartDate('');
  setEndDate('');
  setOffset(0);
  setSearchParams({}, { replace: true });
}, [setSearchParams]);

const kpis = useMemo(() => {
  const entries = violations.filter((v) => v.event_type === 'entry').length;
  const exits = violations.filter((v) => v.event_type === 'exit').length;
  const restrictedHits = violations.filter((v) => v.geofence_category === 'restricted_zone').length;
  return {
    totalCount,
    loadedEntries: entries,
    loadedExits: exits,
    restrictedHits,
  };
}, [violations, totalCount]);

return {
  geofences,
  vehicles,
  violations,
  totalCount,
  limit: PAGE_SIZE,
  offset,
  setOffset,
  isLoading,
  vehicleId,
  geofenceId,
  startDate,
  setStartDate: (val: string) => {
    setStartDate(val);
    setOffset(0);
  },
  endDate,
  setEndDate: (val: string) => {
    setEndDate(val);
    setOffset(0);
  },
  updateVehicleFilter,
  updateGeofenceFilter,
  clearFilters,
  refresh: fetchHistory,
  kpis,
};
}
