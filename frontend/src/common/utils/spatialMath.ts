import type { LatLonTuple } from '@/common/types/api.types';

/**
 * Approximates the enclosed geographic area of a `[lat, lon][]` polygon in $\text{km}^2$
 * using an equirectangular projection scaled by mean latitude.
 */
export function calculatePolygonAreaKm2(coords: LatLonTuple[]): number {
  if (coords.length < 3) return 0;

  const meanLatRad =
    (coords.reduce((sum, [lat]) => sum + lat, 0) / coords.length) * (Math.PI / 180);
  const kmPerDegLat = 111.32;
  const kmPerDegLon = 111.32 * Math.cos(meanLatRad);

  let area = 0;
  for (let i = 0; i < coords.length; i++) {
    const [lat1, lon1] = coords[i];
    const [lat2, lon2] = coords[(i + 1) % coords.length];
    const x1 = lon1 * kmPerDegLon;
    const y1 = lat1 * kmPerDegLat;
    const x2 = lon2 * kmPerDegLon;
    const y2 = lat2 * kmPerDegLat;
    area += x1 * y2 - x2 * y1;
  }

  return Math.abs(area) / 2;
}

/**
 * Computes `[southWest, northEast]` Leaflet bounding coordinates for a polygon.
 */
export function getPolygonBounds(coords: LatLonTuple[]): [LatLonTuple, LatLonTuple] | null {
  if (coords.length === 0) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const [lat, lon] of coords) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }

  return [
    [minLat, minLon],
    [maxLat, maxLon],
  ];
}

/**
 * Returns the centroid `[lat, lon]` of a polygon's bounding box.
 */
export function getPolygonCenter(coords: LatLonTuple[]): LatLonTuple | null {
  const bounds = getPolygonBounds(coords);
  if (!bounds) return null;
  return [
    (bounds[0][0] + bounds[1][0]) / 2,
    (bounds[0][1] + bounds[1][1]) / 2,
  ];
}

function ccw(a: LatLonTuple, b: LatLonTuple, c: LatLonTuple): boolean {
  return (c[1] - a[1]) * (b[0] - a[0]) > (b[1] - a[1]) * (c[0] - a[0]);
}

function segmentsCross(
  a: LatLonTuple,
  b: LatLonTuple,
  c: LatLonTuple,
  d: LatLonTuple,
): boolean {
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

/**
 * Returns `true` if segment `start -> end` crosses any edge of `polygon`.
 */
export function segmentIntersectsPolygon(
  start: LatLonTuple,
  end: LatLonTuple,
  polygon: LatLonTuple[],
): boolean {
  if (polygon.length < 3) return false;
  for (let i = 0; i < polygon.length - 1; i++) {
    if (segmentsCross(start, end, polygon[i], polygon[i + 1])) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a safe buffered bounding-box corner (`0.0015` deg outside the blocker)
 * that routes around `blockerCoords` with minimal total travel distance.
 *
 * @example
 * const detour = computeDetourVertex([28.55, 77.31], [28.58, 77.33], restrictedPoly);
 * // Produces a waypoint outside the restricted bounding box for a 2-leg path.
 */
export function computeDetourVertex(
  start: LatLonTuple,
  end: LatLonTuple,
  blockerCoords: LatLonTuple[],
): LatLonTuple | null {
  const bounds = getPolygonBounds(blockerCoords);
  if (!bounds) return null;

  const buffer = 0.0015;
  const [[minLat, minLon], [maxLat, maxLon]] = bounds;
  const candidates: LatLonTuple[] = [
    [minLat - buffer, minLon - buffer],
    [minLat - buffer, maxLon + buffer],
    [maxLat + buffer, minLon - buffer],
    [maxLat + buffer, maxLon + buffer],
  ];

  const dist = (p: LatLonTuple, q: LatLonTuple) =>
    Math.hypot(p[0] - q[0], p[1] - q[1]);

  let best: LatLonTuple | null = null;
  let bestScore = Infinity;

  for (const candidate of candidates) {
    const clear =
      !segmentIntersectsPolygon(start, candidate, blockerCoords) &&
      !segmentIntersectsPolygon(candidate, end, blockerCoords);
    const totalLength = dist(start, candidate) + dist(candidate, end);
    const score = clear ? totalLength : totalLength + 100;
    if (score < bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return best;
}

/**
 * Computes approximate great-circle distance in meters between two `[lat, lon]` points.
 */
export function haversineDistanceMeters(a: LatLonTuple, b: LatLonTuple): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusM = 6_371_000;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Ray-casting point-in-polygon check for `[lat, lon]` coordinates.
 */
export function isPointInPolygon(point: LatLonTuple, polygon: LatLonTuple[]): boolean {
  if (polygon.length < 3) return false;
  const [lat, lon] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lonI] = polygon[i];
    const [latJ, lonJ] = polygon[j];
    const intersects =
      lonI > lon !== lonJ > lon &&
      lat < ((latJ - latI) * (lon - lonI)) / (lonJ - lonI) + latI;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Returns `true` if any vertex of `path` lies inside `polygon` or any segment crosses an edge.
 */
export function polylineIntersectsPolygon(
  path: LatLonTuple[],
  polygon: LatLonTuple[],
): boolean {
  if (polygon.length < 3 || path.length === 0) return false;
  if (path.some((pt) => isPointInPolygon(pt, polygon))) return true;
  for (let i = 0; i < path.length - 1; i++) {
    if (segmentIntersectsPolygon(path[i], path[i + 1], polygon)) return true;
  }
  return false;
}
