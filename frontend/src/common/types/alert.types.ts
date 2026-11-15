import type { EntityStatus, GeofenceCategory } from '@/common/types/geofence.types';
import type { VehicleType } from '@/common/types/vehicle.types';

/** Trigger direction for configured geofence alert rules. */
export type AlertEventType = 'entry' | 'exit' | 'both';

/** Configured alert rule returned by `/alerts`. */
export interface AlertRule {
  id: string;
  /** Some backend endpoints (`GET /alerts`, `POST /alerts/configure`) return `alert_id`. */
  alert_id?: string;
  user_id?: string;
  geofence_id: string;
  geofence_name?: string;
  geofence_category?: GeofenceCategory;
  /** `null` indicates a global rule covering all user vehicles. */
  vehicle_id: string | null;
  vehicle_number?: string | null;
  event_type: AlertEventType;
  status: EntityStatus;
  created_at: string;
}

/** Request payload for `POST /alerts/configure` and `PUT /alerts/{id}`. */
export interface ConfigureAlertRuleRequest {
  geofence_id: string;
  vehicle_id: string | null;
  event_type: AlertEventType;
  status?: EntityStatus;
}

/** Historical boundary transition audit record. */
export interface ViolationRecord {
  id: string;
  event_id: string;
  user_id?: string;
  vehicle_id: string;
  vehicle_number: string;
  driver_name?: string;
  vehicle_type?: VehicleType;
  geofence_id: string;
  geofence_name: string;
  geofence_category?: GeofenceCategory;
  event_type: 'entry' | 'exit';
  latitude: number;
  longitude: number;
  timestamp?: string;
  recorded_at?: string;
}

/** Query parameters accepted by `GET /violations/history`. */
export interface ViolationHistoryQueryParams {
  vehicle_id?: string;
  geofence_id?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

/** Paginated response returned by `GET /violations/history`. */
export interface ViolationHistoryResponse {
  violations: ViolationRecord[];
  total_count: number;
  limit: number;
  offset: number;
}

/** Real-time geofence alert message broadcast over `/ws/alerts`. */
export interface WsAlertMessage {
  event_id: string;
  event_type: 'entry' | 'exit';
  timestamp: string;
  vehicle: {
    vehicle_id: string;
    vehicle_number: string;
    driver_name: string;
    vehicle_type?: VehicleType;
  };
  geofence: {
    geofence_id: string;
    geofence_name: string;
    category: GeofenceCategory;
  };
  location: {
    latitude: number;
    longitude: number;
  };
  /** Optional envelope metadata from wrapped or control WebSocket frames. */
  type?: 'GEOFENCE_ALERT' | 'CONNECTION_ACK' | 'PING';
  severity?: 'critical' | 'warning' | 'info';
  violation_id?: string;
  alert_rule_id?: string;
  user_id?: string;
  time_ns?: string;
}
