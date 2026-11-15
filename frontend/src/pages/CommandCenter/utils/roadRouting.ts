import type { LatLonTuple } from '@/common/types/api.types';
import { haversineDistanceMeters } from '@/common/utils/spatialMath';
import { useRoadRouteStore } from '@/store/useRoadRouteStore';

interface OsrmRouteResponse {
  code?: string;
  routes?: Array<{
    geometry?: {
      coordinates?: Array<[number, number]>;
    };
  }>;
}

const DEFAULT_OSRM_BASE_URL = 'https://router.project-osrm.org';
const ROUTE_TIMEOUT_MS = 8000;
const ENDPOINT_SNAP_TOLERANCE_M = 2;

const inFlightRequests = new Map<string, Promise<LatLonTuple[] | null>>();

function getOsrmBaseUrl(): string {
  const configured = import.meta.env.VITE_OSRM_URL as string | undefined;
  return (configured || DEFAULT_OSRM_BASE_URL).replace(/\/+$/, '');
}

/**
 * Generates a deterministic cache key for an ordered sequence of `[lat, lon]` waypoints.
 *
 * @example
 * buildRoadRouteKey([[28.567, 77.321], [28.58, 77.34]]);
 */
export function buildRoadRouteKey(points: LatLonTuple[]): string {
  return points
    .map(([lat, lon]) => `${lat.toFixed(6)},${lon.toFixed(6)}`)
    .join(';');
}

/**
 * Anchors exact start/end markers onto the OSRM-snapped road polyline when the clicked
 * coordinates are slightly off a mapped street (e.g., inside a yard or geofence).
 */
function anchorEndpoints(
  requested: LatLonTuple[],
  snappedRoad: LatLonTuple[],
): LatLonTuple[] {
  if (snappedRoad.length === 0 || requested.length < 2) return snappedRoad;
  const result = [...snappedRoad];
  const firstReq = requested[0];
  const lastReq = requested[requested.length - 1];

  if (haversineDistanceMeters(firstReq, result[0]) > ENDPOINT_SNAP_TOLERANCE_M) {
    result.unshift(firstReq);
  }
  if (
    haversineDistanceMeters(lastReq, result[result.length - 1]) >
    ENDPOINT_SNAP_TOLERANCE_M
  ) {
    result.push(lastReq);
  }
  return result;
}

/**
 * Queries the keyless OSRM driving API for a road-following polyline connecting `points`.
 * Converts `[lat, lon]` inputs to OSRM `lon,lat` order and flips GeoJSON coordinates
 * back to strict `[lat, lon]` (`LatLonTuple[]`). Returns `null` on timeout or no-route.
 *
 * @example
 * const road = await fetchOsrmRoadPath([[28.567, 77.321], [28.58, 77.34]]);
 */
export async function fetchOsrmRoadPath(
  points: LatLonTuple[],
  externalSignal?: AbortSignal,
): Promise<LatLonTuple[] | null> {
  if (points.length < 2) return null;

  const coordParam = points
    .map(([lat, lon]) => `${lon.toFixed(6)},${lat.toFixed(6)}`)
    .join(';');
  const url = `${getOsrmBaseUrl()}/route/v1/driving/${coordParam}?overview=full&geometries=geojson&steps=false`;

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort(), ROUTE_TIMEOUT_MS);
  const onExternalAbort = () => timeoutController.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(url, { signal: timeoutController.signal });
    if (!response.ok) return null;

    const payload = (await response.json()) as OsrmRouteResponse;
    const rawCoords = payload.routes?.[0]?.geometry?.coordinates;
    if (payload.code !== 'Ok' || !rawCoords || rawCoords.length < 2) {
      return null;
    }

    const roadLatLon: LatLonTuple[] = rawCoords.map(([lon, lat]) => [lat, lon]);
    return anchorEndpoints(points, roadLatLon);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Resolves and caches the OSRM driving path for `points`, deduplicating concurrent
 * calls for the same coordinate sequence across components and simulator ticks.
 */
export async function ensureRoadPath(
  points: LatLonTuple[],
): Promise<LatLonTuple[] | null> {
  if (points.length < 2) return null;

  const key = buildRoadRouteKey(points);
  const store = useRoadRouteStore.getState();
  const cached = store.roadPaths[key];
  if (cached && cached.length >= 2) {
    return cached;
  }

  const existingPromise = inFlightRequests.get(key);
  if (existingPromise) {
    return existingPromise;
  }

  store.setLoadingKey(key, true);

  const request = (async () => {
    try {
      const road = await fetchOsrmRoadPath(points);
      const latest = useRoadRouteStore.getState();
      if (road && road.length >= 2) {
        latest.setRoadPath(key, road);
        return road;
      }
      latest.setFailedKey(key, true);
      return null;
    } finally {
      useRoadRouteStore.getState().setLoadingKey(key, false);
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, request);
  return request;
}
