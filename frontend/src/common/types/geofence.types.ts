/** Shared coordinate tuple strictly ordered as `[latitude, longitude]`. */
export type LatLonTuple = [number, number];

/** Standard envelope returned by every Go backend endpoint. */
export interface ApiResponse<T> {
  status: 'success' | 'error';
  data: T;
  error?: string;
  code?: string;
  /** Server execution duration in nanoseconds as a numeric string. */
  time_ns: string;
}

/** Supported semantic geofence classifications. */
export type GeofenceCategory =
  | 'delivery_zone'
  | 'restricted_zone'
  | 'toll_zone'
  | 'customer_area';

/** Lifecycle state for geofences, vehicles, and alert rules. */
export type EntityStatus = 'active' | 'inactive';

/** Persisted geofence polygon returned by `/geofences`. */
export interface Geofence {
  id: string;
  user_id: string;
  name: string;
  description: string;
  category: GeofenceCategory;
  /** Closed polygon ring where `coordinates[0]` equals `coordinates[last]`. */
  coordinates: LatLonTuple[];
  status: EntityStatus;
  created_at: string;
}

/** Request payload for `POST /geofences` and `PUT /geofences/{id}`. */
export interface CreateGeofenceRequest {
  name: string;
  description?: string;
  category: GeofenceCategory;
  coordinates: LatLonTuple[];
  status?: EntityStatus;
}

/** Cross-page map camera target consumed by CommandCenter. */
export interface FocusedMapTarget {
  coordinates: LatLonTuple;
  zoom?: number;
  label?: string;
}

/** Interactive cursor modes supported on the Command Center map. */
export type MapMode = 'pan' | 'pick_route' | 'draw_geofence' | 'manual_teleport';
