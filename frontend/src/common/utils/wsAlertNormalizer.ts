import type { GeofenceCategory, VehicleType, WsAlertMessage } from '@/common/types/api.types';

type RawRecord = Record<string, unknown>;

const VALID_CATEGORIES = new Set<GeofenceCategory>([
  'delivery_zone',
  'restricted_zone',
  'toll_zone',
  'customer_area',
]);

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizeCategory(raw: unknown): GeofenceCategory {
  return typeof raw === 'string' && VALID_CATEGORIES.has(raw as GeofenceCategory)
    ? (raw as GeofenceCategory)
    : 'delivery_zone';
}

/**
 * Normalizes incoming `/ws/alerts` JSON frames into the canonical `WsAlertMessage` shape.
 * Supports both direct backend alert payloads (`timestamp`, `vehicle.vehicle_id`,
 * `geofence.geofence_id`, `geofence.geofence_name`, `location`) and wrapped
 * `GEOFENCE_ALERT` frames (`recorded_at`, `vehicle.id`, `geofence.id`, `geofence.name`, `coordinates`).
 *
 * @example
 * const alert = normalizeWsAlertMessage(JSON.parse(event.data));
 * if (alert) useAppStore.getState().pushLiveAlert(alert);
 */
export function normalizeWsAlertMessage(raw: unknown): WsAlertMessage | null {
  if (!isRecord(raw)) return null;

  const eventId = asString(raw.event_id);
  const eventType = raw.event_type;
  if (!eventId || (eventType !== 'entry' && eventType !== 'exit')) {
    return null;
  }

  if (!isRecord(raw.vehicle) || !isRecord(raw.geofence)) {
    return null;
  }

  const rawCoords = isRecord(raw.location)
    ? raw.location
    : isRecord(raw.coordinates)
      ? raw.coordinates
      : null;
  if (!rawCoords) return null;

  const latitude = asFiniteNumber(rawCoords.latitude);
  const longitude = asFiniteNumber(rawCoords.longitude);
  if (latitude === null || longitude === null) return null;

  const category = normalizeCategory(raw.geofence.category);
  const rawSeverity = raw.severity;
  const severity: 'critical' | 'warning' | 'info' =
    rawSeverity === 'critical' || rawSeverity === 'warning' || rawSeverity === 'info'
      ? rawSeverity
      : category === 'restricted_zone'
        ? 'critical'
        : 'info';

  return {
    event_id: eventId,
    event_type: eventType,
    timestamp: asString(raw.timestamp) || asString(raw.recorded_at) || new Date().toISOString(),
    vehicle: {
      vehicle_id: asString(raw.vehicle.vehicle_id) || asString(raw.vehicle.id),
      vehicle_number: asString(raw.vehicle.vehicle_number, 'Unknown Vehicle'),
      driver_name: asString(raw.vehicle.driver_name, 'Unassigned'),
      vehicle_type: typeof raw.vehicle.vehicle_type === 'string'
        ? (raw.vehicle.vehicle_type as VehicleType)
        : undefined,
    },
    geofence: {
      geofence_id: asString(raw.geofence.geofence_id) || asString(raw.geofence.id),
      geofence_name: asString(raw.geofence.geofence_name) || asString(raw.geofence.name, 'Unnamed Zone'),
      category,
    },
    location: {
      latitude,
      longitude,
    },
    severity,
    type: typeof raw.type === 'string' ? (raw.type as WsAlertMessage['type']) : undefined,
    violation_id: typeof raw.violation_id === 'string' ? raw.violation_id : undefined,
    alert_rule_id: typeof raw.alert_rule_id === 'string' ? raw.alert_rule_id : undefined,
    user_id: typeof raw.user_id === 'string' ? raw.user_id : undefined,
    time_ns: typeof raw.time_ns === 'string' ? raw.time_ns : undefined,
  };
}
