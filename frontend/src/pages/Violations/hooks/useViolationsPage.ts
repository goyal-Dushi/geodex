import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useFleetData } from '@/common/hooks/useFleetData';
import type { ViolationRecord } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { getViolationsHistory } from '@/common/utils/apiServices';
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
  useFleetData(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const geofences = useAppStore((s) => s.geofences);
  const vehicles = useAppStore((s) => s.vehicles);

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
      const res = await getViolationsHistory({
        vehicle_id: vehicleId || undefined,
        geofence_id: geofenceId || undefined,
        start_date: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : undefined,
        end_date: endDate ? new Date(`${endDate}T23:59:59Z`).toISOString() : undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setViolations(res.data.violations ?? []);
      setTotalCount(res.data.total_count ?? 0);
    } catch (err) {
      setViolations([]);
      setTotalCount(0);
      toast.error(extractApiError(err, 'Failed to fetch violations history.'));
    } finally {
      setIsLoading(false);
    }
  }, [vehicleId, geofenceId, startDate, endDate, offset]);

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
