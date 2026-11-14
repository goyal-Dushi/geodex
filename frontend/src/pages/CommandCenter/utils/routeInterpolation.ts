import type { Geofence, LatLonTuple } from '@/common/types/api.types';
import {
  computeDetourVertex,
  segmentIntersectsPolygon,
} from '@/common/utils/spatialMath';

/** Result of generating interpolated route waypoints from `start` to `end`. */
export interface GeneratedRoute {
  waypoints: LatLonTuple[];
  deflectedBy: Geofence[];
  intersectingBlockers: Geofence[];
}

/**
 * Linearly interpolates a `[latitude, longitude]` coordinate along segment `start -> end`
 * for normalized progress `t` in `[0, 1]`.
 *
 * @example
 * interpolateWaypoint([28.55, 77.31], [28.57, 77.33], 0.5);
 * // Returns [28.56, 77.32]
 */
export function interpolateWaypoint(
  start: LatLonTuple,
  end: LatLonTuple,
  t: number,
): LatLonTuple {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    start[0] + (end[0] - start[0]) * clamped,
    start[1] + (end[1] - start[1]) * clamped,
  ];
}

/**
 * Identifies active restricted-zone geofences whose boundary edges cross segment `start -> end`.
 */
export function findIntersectingRestrictedZones(
  start: LatLonTuple,
  end: LatLonTuple,
  restrictedZones: Geofence[],
): Geofence[] {
  return restrictedZones.filter(
    (gf) =>
      gf.category === 'restricted_zone' &&
      gf.status === 'active' &&
      segmentIntersectsPolygon(start, end, gf.coordinates),
  );
}

/**
 * Generates `totalSteps + 1` `[lat, lon]` waypoints from `start` to `end`.
 *
 * - When an intersecting `restricted_zone` has Auto-Deflect enabled, computes a safe
 *   detour vertex (`0.0015` deg outside the blocker bbox) and builds a 2-leg path.
 * - When Auto-Deflect is disabled, builds a direct 1-leg path through the zone so
 *   simulated GPS telemetry triggers backend violation alerts.
 *
 * @example
 * const route = generateRouteWaypoints(start, end, 20, activeDeflectors, restrictedZones);
 */
export function generateRouteWaypoints(
  start: LatLonTuple,
  end: LatLonTuple,
  totalSteps = 20,
  autoDeflectBlockers: Geofence[] = [],
  allRestrictedZones: Geofence[] = [],
): GeneratedRoute {
  const intersectingBlockers = findIntersectingRestrictedZones(
    start,
    end,
    allRestrictedZones,
  );
  const intersectingDeflectors = findIntersectingRestrictedZones(
    start,
    end,
    autoDeflectBlockers,
  );

  let detourVertex: LatLonTuple | null = null;
  if (intersectingDeflectors.length > 0) {
    detourVertex = computeDetourVertex(
      start,
      end,
      intersectingDeflectors[0].coordinates,
    );
  }

  const waypoints: LatLonTuple[] = [];
  if (!detourVertex) {
    for (let step = 0; step <= totalSteps; step++) {
      waypoints.push(interpolateWaypoint(start, end, step / totalSteps));
    }
    return {
      waypoints,
      deflectedBy: [],
      intersectingBlockers,
    };
  }

  const halfSteps = Math.floor(totalSteps / 2);
  const secondHalf = totalSteps - halfSteps;

  for (let i = 0; i <= halfSteps; i++) {
    waypoints.push(interpolateWaypoint(start, detourVertex, i / halfSteps));
  }
  for (let j = 1; j <= secondHalf; j++) {
    waypoints.push(interpolateWaypoint(detourVertex, end, j / secondHalf));
  }

  return {
    waypoints,
    deflectedBy: intersectingDeflectors,
    intersectingBlockers,
  };
}
