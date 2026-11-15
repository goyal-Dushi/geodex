import type { EntityStatus, GeofenceCategory, LatLonTuple } from '@/common/types/geofence.types';

/** Supported fleet vehicle classes. */
export type VehicleType = 'truck' | 'car' | 'van' | 'motorcycle';

/** Currently occupied geofence badge joined onto vehicle payloads. */
export interface ActiveGeofenceBadge {
  geofence_id: string;
  geofence_name: string;
  category: GeofenceCategory;
  entered_at: string;
}

/** Persisted vehicle record with latest telemetry & simulation route endpoints. */
export interface Vehicle {
  id: string;
  user_id: string;
  vehicle_number: string;
  driver_name: string;
  vehicle_type: VehicleType;
  phone: string;
  status: EntityStatus;
  last_latitude: number | null;
  last_longitude: number | null;
  last_updated_at: string | null;
  sim_start_coords: LatLonTuple | null;
  sim_end_coords: LatLonTuple | null;
  active_geofences?: ActiveGeofenceBadge[];
  created_at: string;
}

/** Request payload for `POST /vehicles`. */
export interface CreateVehicleRequest {
  vehicle_number: string;
  driver_name: string;
  vehicle_type: VehicleType;
  phone: string;
  status?: EntityStatus;
  sim_start_coords?: LatLonTuple | null;
  sim_end_coords?: LatLonTuple | null;
}

/** Request payload for `POST /vehicles/location`. */
export interface UpdateVehicleLocationRequest {
  vehicle_id: string;
  latitude: number;
  longitude: number;
  recorded_at?: string;
  timestamp?: string;
}

/** Boundary transition generated when a vehicle enters or exits a geofence. */
export interface TransitionEvent {
  event_id: string;
  violation_id: string;
  geofence_id: string;
  geofence_name: string;
  category: GeofenceCategory;
  event_type: 'entry' | 'exit';
  alert_triggered: boolean;
  recorded_at: string;
}

/** Response data returned by `POST /vehicles/location`. */
export interface UpdateVehicleLocationResponse {
  vehicle_id: string;
  latitude: number;
  longitude: number;
  recorded_at: string;
  current_geofences: ActiveGeofenceBadge[];
  transitions: {
    entries: TransitionEvent[];
    exits: TransitionEvent[];
  };
}

/** Single historical GPS breadcrumb from `vehicle_locations`. */
export interface VehicleLocationHistoryItem {
  id: string;
  vehicle_id: string;
  latitude: number;
  longitude: number;
  recorded_at: string;
}

/** Response data returned by `GET /vehicles/location/{vehicle_id}`. */
export interface VehicleLocationDetailResponse {
  vehicle: Vehicle;
  current_geofences: ActiveGeofenceBadge[];
  recent_locations: VehicleLocationHistoryItem[];
}

/** Per-vehicle route endpoints managed for route simulation. */
export interface VehicleSimulationRoute {
  start: LatLonTuple | null;
  end: LatLonTuple | null;
}
