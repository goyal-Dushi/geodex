import type { LatLonTuple } from '@/common/types/api.types';

/** Result of running all 5 geometric integrity checks on a polygon ring. */
export interface PolygonValidationResult {
  valid: boolean;
  checks: {
    minPoints: boolean;
    validBounds: boolean;
    isClosed: boolean;
    hasUniqueVertices: boolean;
    noSelfIntersection: boolean;
  };
  errors: string[];
}

function coordsEqual(a: LatLonTuple, b: LatLonTuple): boolean {
  return Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
}

/**
 * Checks whether two 2D line segments `(p1-p2)` and `(q1-q2)` intersect properly.
 */
function segmentsIntersect(
  p1: LatLonTuple,
  p2: LatLonTuple,
  q1: LatLonTuple,
  q2: LatLonTuple,
): boolean {
  const ccw = (a: LatLonTuple, b: LatLonTuple, c: LatLonTuple) =>
    (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0]);
  return (
    ccw(p1, q1, q2) !== ccw(p2, q1, q2) && ccw(p1, p2, q1) !== ccw(p1, p2, q2)
  );
}

/**
 * Ensures a polygon coordinate ring is closed by appending `coords[0]`
 * when the first and last coordinate pairs are not identical.
 *
 * @example
 * autoClosePolygon([[28.5, 77.3], [28.6, 77.3], [28.6, 77.4]]);
 * // Returns 4 points with [28.5, 77.3] appended at the end.
 */
export function autoClosePolygon(coords: LatLonTuple[]): LatLonTuple[] {
  if (coords.length === 0) return [];
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (coords.length >= 2 && coordsEqual(first, last)) {
    return coords;
  }
  return [...coords, [first[0], first[1]]];
}

/**
 * Validates a geofence polygon against all 5 backend & GIS rules:
 * 1. `minPoints`: At least 4 coordinate pairs (3 unique vertices + closure)
 * 2. `validBounds`: Latitude in `[-90, 90]`, Longitude in `[-180, 180]`
 * 3. `isClosed`: First coordinate pair matches the last coordinate pair
 * 4. `hasUniqueVertices`: At least 3 distinct vertices
 * 5. `noSelfIntersection`: Non-adjacent polygon edges do not cross
 */
export function validatePolygonCoordinates(
  coords: LatLonTuple[],
): PolygonValidationResult {
  const minPoints = coords.length >= 4;
  const validBounds =
    coords.length > 0 &&
    coords.every(
      ([lat, lon]) =>
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180,
    );

  const isClosed =
    coords.length >= 2 && coordsEqual(coords[0], coords[coords.length - 1]);

  const uniqueKeys = new Set(
    coords.map(([lat, lon]) => `${lat.toFixed(6)},${lon.toFixed(6)}`),
  );
  const hasUniqueVertices = uniqueKeys.size >= 3;

  let noSelfIntersection = true;
  if (coords.length >= 4) {
    const edgeCount = coords.length - 1;
    for (let i = 0; i < edgeCount; i++) {
      for (let j = i + 2; j < edgeCount; j++) {
        if (i === 0 && j === edgeCount - 1) continue;
        if (segmentsIntersect(coords[i], coords[i + 1], coords[j], coords[j + 1])) {
          noSelfIntersection = false;
          break;
        }
      }
      if (!noSelfIntersection) break;
    }
  }

  const errors: string[] = [];
  if (!minPoints) errors.push('At least 4 coordinate pairs (3 vertices + closure) required.');
  if (!validBounds) errors.push('Coordinates must be finite with lat [-90, 90], lon [-180, 180].');
  if (!isClosed) errors.push('Polygon loop must be closed (first point equals last point).');
  if (!hasUniqueVertices) errors.push('At least 3 distinct vertices are required.');
  if (!noSelfIntersection) errors.push('Polygon edges cannot intersect themselves.');

  return {
    valid: minPoints && validBounds && isClosed && hasUniqueVertices && noSelfIntersection,
    checks: { minPoints, validBounds, isClosed, hasUniqueVertices, noSelfIntersection },
    errors,
  };
}
