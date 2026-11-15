import { useEffect, useMemo } from 'react';
import type { Geofence, LatLonTuple } from '@/common/types/api.types';
import { buildRoadRouteKey, ensureRoadPath } from '@/pages/CommandCenter/utils/roadRouting';
import {
  buildRouteFromCache,
  type GeneratedRoute,
} from '@/pages/CommandCenter/utils/routeInterpolation';
import { useRoadRouteStore } from '@/store/useRoadRouteStore';

export interface ResolvedRouteResult {
  routeInfo: GeneratedRoute | null;
  isRouting: boolean;
}

/**
 * Resolves and caches the OSRM road-following trajectory between `start` and `end`
 * (including a road-snapped Auto-Deflect detour when intersecting an active blocker).
 *
 * @example
 * const { routeInfo, isRouting } = useResolvedRoute(start, end, activeDeflectors, restrictedZones);
 */
export function useResolvedRoute(
  start: LatLonTuple | null,
  end: LatLonTuple | null,
  activeDeflectors: Geofence[],
  restrictedZones: Geofence[],
  totalSteps = 20,
): ResolvedRouteResult {
  const roadPaths = useRoadRouteStore((s) => s.roadPaths);
  const loadingKeys = useRoadRouteStore((s) => s.loadingKeys);
  const failedKeys = useRoadRouteStore((s) => s.failedKeys);

  const startLat = start?.[0] ?? null;
  const startLon = start?.[1] ?? null;
  const endLat = end?.[0] ?? null;
  const endLon = end?.[1] ?? null;

  const baseKey = useMemo(() => {
    if (startLat === null || startLon === null || endLat === null || endLon === null) {
      return null;
    }
    return buildRoadRouteKey([
      [startLat, startLon],
      [endLat, endLon],
    ]);
  }, [startLat, startLon, endLat, endLon]);

  const routeInfo = useMemo(() => {
    if (startLat === null || startLon === null || endLat === null || endLon === null) {
      return null;
    }
    return buildRouteFromCache(
      [startLat, startLon],
      [endLat, endLon],
      totalSteps,
      activeDeflectors,
      restrictedZones,
      roadPaths,
    );
  }, [
    startLat,
    startLon,
    endLat,
    endLon,
    totalSteps,
    activeDeflectors,
    restrictedZones,
    roadPaths,
  ]);

  const detourKey = useMemo(() => {
    if (!routeInfo?.detourWaypoints) return null;
    return buildRoadRouteKey(routeInfo.detourWaypoints);
  }, [routeInfo?.detourWaypoints]);

  useEffect(() => {
    if (
      startLat === null ||
      startLon === null ||
      endLat === null ||
      endLon === null ||
      !baseKey
    ) {
      return;
    }

    if (!roadPaths[baseKey] && !failedKeys[baseKey] && !loadingKeys[baseKey]) {
      void ensureRoadPath([
        [startLat, startLon],
        [endLat, endLon],
      ]);
      return;
    }

    if (
      routeInfo?.detourWaypoints &&
      detourKey &&
      !roadPaths[detourKey] &&
      !failedKeys[detourKey] &&
      !loadingKeys[detourKey]
    ) {
      void ensureRoadPath(routeInfo.detourWaypoints);
    }
  }, [
    startLat,
    startLon,
    endLat,
    endLon,
    baseKey,
    detourKey,
    routeInfo?.detourWaypoints,
    roadPaths,
    failedKeys,
    loadingKeys,
  ]);

  const isRouting = Boolean(
    (baseKey && loadingKeys[baseKey]) || (detourKey && loadingKeys[detourKey]),
  );

  return { routeInfo, isRouting };
}
