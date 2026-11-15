import type { LatLonTuple } from '@/common/types/api.types';
import { haversineDistanceMeters } from '@/common/utils/spatialMath';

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
 * Resamples an arbitrary `[lat, lon][]` road polyline into `totalSteps + 1` points
 * spaced uniformly by cumulative geographic distance along the road.
 *
 * @example
 * const ticks = resamplePolyline(osrmRoadCoords, 20); // Returns 21 uniform points
 */
export function resamplePolyline(
    path: LatLonTuple[],
    totalSteps: number,
): LatLonTuple[] {
    if (path.length === 0) return [];
    if (path.length === 1 || totalSteps <= 0) {
        return Array.from({ length: Math.max(1, totalSteps + 1) }, () => path[0]);
    }

    const cumDist: number[] = [0];
    for (let i = 0; i < path.length - 1; i++) {
        cumDist.push(cumDist[i] + haversineDistanceMeters(path[i], path[i + 1]));
    }
    const totalDist = cumDist[cumDist.length - 1];
    if (totalDist === 0) {
        return Array.from({ length: totalSteps + 1 }, () => path[0]);
    }

    const resampled: LatLonTuple[] = [];
    let seg = 0;

    for (let step = 0; step <= totalSteps; step++) {
        if (step === 0) {
            resampled.push(path[0]);
            continue;
        }
        if (step === totalSteps) {
            resampled.push(path[path.length - 1]);
            continue;
        }

        const target = (step / totalSteps) * totalDist;
        while (seg < path.length - 2 && cumDist[seg + 1] < target) {
            seg++;
        }
        const segLen = cumDist[seg + 1] - cumDist[seg];
        const localT = segLen > 0 ? (target - cumDist[seg]) / segLen : 0;
        resampled.push(interpolateWaypoint(path[seg], path[seg + 1], localT));
    }

    return resampled;
}
