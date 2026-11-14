import { apiClient } from '@/common/utils/apiClient';
import type {
  AlertRule,
  ApiResponse,
  ConfigureAlertRuleRequest,
  CreateGeofenceRequest,
  CreateVehicleRequest,
  EntityStatus,
  Geofence,
  GeofenceCategory,
  UpdateVehicleLocationRequest,
  UpdateVehicleLocationResponse,
  Vehicle,
  VehicleLocationDetailResponse,
  ViolationHistoryQueryParams,
  ViolationHistoryResponse,
} from '@/common/types/api.types';

/** Health payload returned by `GET /api/health`. */
export interface HealthCheckData {
  service: string;
  database: string;
  timestamp: string;
}

/** Echo payload returned by `POST /api/ping`. */
export interface PingData {
  pong: string;
  received_at: string;
}

/** Checks Go backend readiness and database pool health. */
export async function checkHealth(): Promise<ApiResponse<HealthCheckData>> {
  const { data } = await apiClient.get<ApiResponse<HealthCheckData>>('/api/health');
  return data;
}

/** Sends a round-trip ping to verify server connectivity and measure `time_ns`. */
export async function pingServer(ping = 'test'): Promise<ApiResponse<PingData>> {
  const { data } = await apiClient.post<ApiResponse<PingData>>('/api/ping', { ping });
  return data;
}

/** Creates a new closed-polygon geofence (`[lat, lon][]`). */
export async function createGeofence(
  payload: CreateGeofenceRequest,
): Promise<ApiResponse<Geofence>> {
  const { data } = await apiClient.post<ApiResponse<Geofence>>('/geofences', payload);
  return data;
}

/** Lists all geofences belonging to the authenticated user. */
export async function getGeofences(params?: {
  category?: GeofenceCategory;
  status?: EntityStatus;
}): Promise<ApiResponse<{ geofences: Geofence[]; count: number }>> {
  const { data } = await apiClient.get<
    ApiResponse<{ geofences: Geofence[]; count: number }>
  >('/geofences', { params });
  return data;
}

/** Updates an existing geofence (see `MISSING_API_ENDPOINTS.md`). */
export async function updateGeofence(
  geofenceId: string,
  payload: Partial<CreateGeofenceRequest>,
): Promise<ApiResponse<Geofence>> {
  const { data } = await apiClient.put<ApiResponse<Geofence>>(
    `/geofences/${geofenceId}`,
    payload,
  );
  return data;
}

/** Deletes a geofence by ID (see `MISSING_API_ENDPOINTS.md`). */
export async function deleteGeofence(
  geofenceId: string,
): Promise<ApiResponse<{ id: string; deleted: boolean }>> {
  const { data } = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(
    `/geofences/${geofenceId}`,
  );
  return data;
}

/** Registers a new vehicle in the operator's fleet. */
export async function createVehicle(
  payload: CreateVehicleRequest,
): Promise<ApiResponse<Vehicle>> {
  const { data } = await apiClient.post<ApiResponse<Vehicle>>('/vehicles', payload);
  return data;
}

/** Lists all vehicles with last known coordinates and active geofences. */
export async function getVehicles(): Promise<
  ApiResponse<{ vehicles: Vehicle[]; count: number }>
> {
  const { data } = await apiClient.get<ApiResponse<{ vehicles: Vehicle[]; count: number }>>(
    '/vehicles',
  );
  return data;
}

/** Submits a live or simulated GPS coordinate and triggers PostGIS transition checks. */
export async function updateVehicleLocation(
  payload: UpdateVehicleLocationRequest,
): Promise<ApiResponse<UpdateVehicleLocationResponse>> {
  const { data } = await apiClient.post<ApiResponse<UpdateVehicleLocationResponse>>(
    '/vehicles/location',
    payload,
  );
  return data;
}

/** Fetches current telemetry, active geofences, and recent GPS breadcrumbs for a vehicle. */
export async function getVehicleLocation(
  vehicleId: string,
): Promise<ApiResponse<VehicleLocationDetailResponse>> {
  const { data } = await apiClient.get<ApiResponse<VehicleLocationDetailResponse>>(
    `/vehicles/location/${vehicleId}`,
  );
  return data;
}

/** Creates an alert rule binding a geofence to all vehicles (`null`) or a specific vehicle. */
export async function configureAlertRule(
  payload: ConfigureAlertRuleRequest,
): Promise<ApiResponse<AlertRule>> {
  const { data } = await apiClient.post<ApiResponse<AlertRule>>(
    '/alerts/configure',
    payload,
  );
  return data;
}

/** Lists configured alert rules with joined geofence and vehicle metadata. */
export async function getAlertRules(params?: {
  geofence_id?: string;
  vehicle_id?: string;
}): Promise<ApiResponse<{ alerts: AlertRule[]; count: number }>> {
  const { data } = await apiClient.get<
    ApiResponse<{ alerts: AlertRule[]; count: number }>
  >('/alerts', { params });
  return data;
}

/** Updates an existing alert rule (see `MISSING_API_ENDPOINTS.md`). */
export async function updateAlertRule(
  alertId: string,
  payload: Partial<ConfigureAlertRuleRequest>,
): Promise<ApiResponse<AlertRule>> {
  const { data } = await apiClient.put<ApiResponse<AlertRule>>(
    `/alerts/${alertId}`,
    payload,
  );
  return data;
}

/** Deletes an alert rule by ID (see `MISSING_API_ENDPOINTS.md`). */
export async function deleteAlertRule(
  alertId: string,
): Promise<ApiResponse<{ id: string; deleted: boolean }>> {
  const { data } = await apiClient.delete<ApiResponse<{ id: string; deleted: boolean }>>(
    `/alerts/${alertId}`,
  );
  return data;
}

/** Queries paginated historical boundary transition violations. */
export async function getViolationsHistory(
  params?: ViolationHistoryQueryParams,
): Promise<ApiResponse<ViolationHistoryResponse>> {
  const { data } = await apiClient.get<ApiResponse<ViolationHistoryResponse>>(
    '/violations/history',
    { params },
  );
  return data;
}
