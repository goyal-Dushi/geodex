import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import { useHTTP } from '@/common/hooks/useHTTP';
import type {
  ApiResponse,
  EntityStatus,
  LatLonTuple,
  Vehicle,
  VehicleLocationDetailResponse,
  VehicleLocationHistoryItem,
  VehicleType,
  UpdateVehicleLocationResponse,
} from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { exportVehiclesCsv } from '@/pages/Vehicles/utils/vehicleExport';
import { useAppStore } from '@/store/useAppStore';

export type VehicleTypeFilter = 'all' | VehicleType;
export type VehicleStatusFilter = 'all' | EntityStatus;

/**
 * Page-scoped hook managing Vehicle Fleet search/filters, inline vehicle registration
 * (with `409 DUPLICATE_VEHICLE` handling), GPS telemetry push, and breadcrumb history.
 */
export function useVehiclesPage() {
  const { get, post } = useHTTP();
  const { data: queryVehicles, isLoading } = useVehiclesQuery();
  const storeVehicles = useAppStore((s) => s.vehicles);
  const vehicles = queryVehicles ?? storeVehicles;
  const addVehicle = useAppStore((s) => s.addVehicle);
  const updateVehicleTelemetry = useAppStore((s) => s.updateVehicleTelemetry);
  const simulationRoutes = useAppStore((s) => s.simulationRoutes);
  const setSimulationRoute = useAppStore((s) => s.setSimulationRoute);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<VehicleTypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<VehicleStatusFilter>('all');
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [recentLocations, setRecentLocations] = useState<VehicleLocationHistoryItem[]>([]);
  const [isLoadingBreadcrumbs, setIsLoadingBreadcrumbs] = useState(false);
  const [duplicateError, setDuplicateError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (typeFilter !== 'all' && v.vehicle_type !== typeFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.vehicle_number.toLowerCase().includes(q) ||
        v.driver_name.toLowerCase().includes(q) ||
        v.phone.toLowerCase().includes(q)
      );
    });
  }, [vehicles, searchQuery, typeFilter, statusFilter]);

  const selectedVehicle: Vehicle | null = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) ?? null,
    [vehicles, selectedVehicleId],
  );

  const loadBreadcrumbs = useCallback(async (vehicleId: string) => {
    setIsLoadingBreadcrumbs(true);
    try {
      const res = await get<ApiResponse<VehicleLocationDetailResponse>>(
        `/vehicles/location/${vehicleId}`,
      );
      const locs =
        (res as unknown as { recent_locations?: VehicleLocationHistoryItem[]; data?: { recent_locations?: VehicleLocationHistoryItem[] } })?.data?.recent_locations ??
        (res as unknown as { recent_locations?: VehicleLocationHistoryItem[] })?.recent_locations ??
        [];
      setRecentLocations(locs);
    } catch (err) {
      setRecentLocations([]);
      toast.error(extractApiError(err, 'Unable to load location history.'));
    } finally {
      setIsLoadingBreadcrumbs(false);
    }
  }, [get]);

  useEffect(() => {
    if (selectedVehicleId) void loadBreadcrumbs(selectedVehicleId);
    else setRecentLocations([]);
  }, [selectedVehicleId, loadBreadcrumbs]);

  const handleRegister = useCallback(
    async (input: {
      vehicle_number: string;
      driver_name: string;
      vehicle_type: VehicleType;
      phone: string;
    }) => {
      setDuplicateError(null);
      setIsSubmitting(true);
      try {
        const res = await post<ApiResponse<Vehicle>>(
          '/vehicles',
          { ...input, status: 'active' },
          { invalidateKeys: [['vehicles']] },
        );
        const created = (res as unknown as { data?: Vehicle })?.data ?? (res as unknown as Vehicle);
        addVehicle(created);
        setIsRegisterOpen(false);
        toast.success(`Registered vehicle ${created.vehicle_number}.`);
        return true;
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          const msg = extractApiError(err, 'Vehicle number already registered.');
          setDuplicateError(msg);
          toast.error(msg);
          return false;
        }
        toast.error(extractApiError(err, 'Failed to register vehicle.'));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [addVehicle, post],
  );

  const handlePushGps = useCallback(
    async (vehicleId: string, lat: number, lon: number) => {
      setIsSubmitting(true);
      try {
        const res = await post<ApiResponse<UpdateVehicleLocationResponse>>(
          '/vehicles/location',
          {
            vehicle_id: vehicleId,
            latitude: lat,
            longitude: lon,
            recorded_at: new Date().toISOString(),
          },
          { invalidateKeys: [['vehicles']] },
        );
        const telemetry = (res as unknown as { data?: UpdateVehicleLocationResponse })?.data ?? (res as unknown as UpdateVehicleLocationResponse);
        updateVehicleTelemetry(
          vehicleId,
          telemetry.latitude,
          telemetry.longitude,
          telemetry.recorded_at,
          telemetry.current_geofences ?? [],
        );
        await loadBreadcrumbs(vehicleId);
        toast.success('GPS position updated.');
      } catch (err) {
        toast.error(extractApiError(err, 'Failed to update GPS location.'));
      } finally {
        setIsSubmitting(false);
      }
    },
    [updateVehicleTelemetry, loadBreadcrumbs, post],
  );

  const exportRosterCsv = useCallback(() => {
    if (filteredVehicles.length === 0) {
      toast.info('No data available to export.');
      return;
    }
    exportVehiclesCsv(filteredVehicles);
  }, [filteredVehicles]);

  const updateRoutePoint = useCallback(
    (vehicleId: string, endpoint: 'start' | 'end', coords: LatLonTuple | null) => {
      const prev = simulationRoutes[vehicleId] ?? { start: null, end: null };
      setSimulationRoute(vehicleId, {
        start: endpoint === 'start' ? coords : prev.start,
        end: endpoint === 'end' ? coords : prev.end,
      });
    },
    [simulationRoutes, setSimulationRoute],
  );

  return {
    filteredVehicles, isLoading, searchQuery, setSearchQuery, typeFilter, setTypeFilter,
    statusFilter, setStatusFilter, isRegisterOpen, setIsRegisterOpen, selectedVehicle,
    setSelectedVehicleId, recentLocations, isLoadingBreadcrumbs, duplicateError,
    setDuplicateError, isSubmitting, simulationRoutes, handleRegister, handlePushGps,
    updateRoutePoint, exportRosterCsv,
  };
}
