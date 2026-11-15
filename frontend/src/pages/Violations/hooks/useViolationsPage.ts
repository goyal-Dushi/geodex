import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useGeofencesQuery, useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { ApiResponse, ViolationHistoryResponse, ViolationRecord } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { useAppStore } from '@/store/useAppStore';

const PAGE_SIZE = 20;

interface AppliedFilters {
  vehicleId: string;
  geofenceId: string;
  startDate: string;
  endDate: string;
}

/**
 * Page-scoped hook managing draft filter selections, manual "Apply Filters" trigger,
 * pagination, and URL synchronization for `GET /violations/history`.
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

  const [vehicleId, setVehicleId] = useState('');
  const [geofenceId, setGeofenceId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    vehicleId: '', geofenceId: '', startDate: '', endDate: '',
  });

  const [offset, setOffset] = useState(0);
  const [violations, setViolations] = useState<ViolationRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const lastSyncedUrlSearchRef = useRef<string | null>(null);

  const fetchHistory = useCallback(
    async (filters: AppliedFilters, pageOffset: number) => {
      setIsLoading(true);
      try {
        const res = await get<ApiResponse<ViolationHistoryResponse>>('/violations/history', {
          params: {
            vehicle_id: filters.vehicleId || undefined,
            geofence_id: filters.geofenceId || undefined,
            start_date: filters.startDate ? new Date(`${filters.startDate}T00:00:00Z`).toISOString() : undefined,
            end_date: filters.endDate ? new Date(`${filters.endDate}T23:59:59Z`).toISOString() : undefined,
            limit: PAGE_SIZE,
            offset: pageOffset,
          },
          forceRefetch: true,
        });
        const rawList =
          (res as unknown as { violations?: ViolationRecord[]; data?: { violations?: ViolationRecord[] } })
            ?.data?.violations ?? (res as unknown as { violations?: ViolationRecord[] })?.violations ?? [];
        const count =
          (res as unknown as { total_count?: number; data?: { total_count?: number } })?.data?.total_count ??
          (res as unknown as { total_count?: number })?.total_count ?? 0;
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
    },
    [get, geofences, vehicles],
  );

  const fetchHistoryRef = useRef(fetchHistory);
  fetchHistoryRef.current = fetchHistory;

  useEffect(() => {
    const currentSearch = searchParams.toString();
    if (lastSyncedUrlSearchRef.current !== null && currentSearch === lastSyncedUrlSearchRef.current) return;
    lastSyncedUrlSearchRef.current = currentSearch;
    const urlVeh = searchParams.get('vehicle_id') ?? '';
    const urlGeo = searchParams.get('geofence_id') ?? '';
    const initialFilters = { vehicleId: urlVeh, geofenceId: urlGeo, startDate: '', endDate: '' };
    setVehicleId(urlVeh);
    setGeofenceId(urlGeo);
    setStartDate('');
    setEndDate('');
    setAppliedFilters(initialFilters);
    setOffset(0);
    void fetchHistoryRef.current(initialFilters, 0);
  }, [searchParams]);

  const applyFilters = useCallback(() => {
    if (startDate && endDate && startDate > endDate) {
      toast.error('From Date cannot be after To Date.');
      return;
    }
    const nextFilters: AppliedFilters = { vehicleId, geofenceId, startDate, endDate };
    setAppliedFilters(nextFilters);
    setOffset(0);
    const next = new URLSearchParams();
    if (vehicleId) next.set('vehicle_id', vehicleId);
    if (geofenceId) next.set('geofence_id', geofenceId);
    lastSyncedUrlSearchRef.current = next.toString();
    setSearchParams(next, { replace: true });
    void fetchHistory(nextFilters, 0);
  }, [vehicleId, geofenceId, startDate, endDate, setSearchParams, fetchHistory]);

  const clearFilters = useCallback(() => {
    const emptyFilters: AppliedFilters = { vehicleId: '', geofenceId: '', startDate: '', endDate: '' };
    setVehicleId('');
    setGeofenceId('');
    setStartDate('');
    setEndDate('');
    setAppliedFilters(emptyFilters);
    setOffset(0);
    lastSyncedUrlSearchRef.current = '';
    setSearchParams({}, { replace: true });
    void fetchHistory(emptyFilters, 0);
  }, [setSearchParams, fetchHistory]);

  const handlePageChange = useCallback(
    (nextOffset: number) => {
      setOffset(nextOffset);
      void fetchHistory(appliedFilters, nextOffset);
    },
    [appliedFilters, fetchHistory],
  );

  const kpis = useMemo(() => {
    const entries = violations.filter((v) => v.event_type === 'entry').length;
    const exits = violations.filter((v) => v.event_type === 'exit').length;
    const restrictedHits = violations.filter((v) => v.geofence_category === 'restricted_zone').length;
    return { totalCount, loadedEntries: entries, loadedExits: exits, restrictedHits };
  }, [violations, totalCount]);

  return {
    geofences, vehicles, violations, totalCount, limit: PAGE_SIZE, offset,
    setOffset: handlePageChange, isLoading, vehicleId, setVehicleId, geofenceId,
    setGeofenceId, startDate, setStartDate, endDate, setEndDate, applyFilters,
    clearFilters, refresh: () => void fetchHistory(appliedFilters, offset), kpis,
  };
}
