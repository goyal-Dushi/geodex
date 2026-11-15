import type {
  Geofence,
  LatLonTuple,
  VehicleSimulationRoute,
} from '@/common/types/api.types';
import {
  computeDetourVertex,
  polylineIntersectsPolygon,
} from '@/common/utils/spatialMath';
import {
  interpolateWaypoint,
  resamplePolyline,
} from '@/pages/CommandCenter/utils/polylineResampler';
import { buildRoadRouteKey, ensureRoadPath } from '@/pages/CommandCenter/utils/roadRouting';
import { useRoadRouteStore } from '@/store/useRoadRouteStore';

export { interpolateWaypoint, resamplePolyline };

/** Result of generating road-following waypoints and display geometry from `start` to `end`. */
export interface GeneratedRoute {
  waypoints: LatLonTuple[];
  displayPath: LatLonTuple[];
  deflectedBy: Geofence[];
  intersectingBlockers: Geofence[];
  isRoadRouted: boolean;
  detourWaypoints: LatLonTuple[] | null;
}

/**
 * Identifies active restricted-zone geofences intersected by any vertex or segment of `path`.
 */
export function findIntersectingRestrictedZonesForPath(
  path: LatLonTuple[],
  restrictedZones: Geofence[],
): Geofence[] {
  return restrictedZones.filter(
    (gf) =>
      gf.category === 'restricted_zone' &&
      gf.status === 'active' &&
      polylineIntersectsPolygon(path, gf.coordinates),
  );
}

/**
 * Synchronously builds a `GeneratedRoute` from cached OSRM road paths (falling back to
 * straight-line or 2-leg geometry only when road paths are not yet resolved or unavailable).
 */
export function buildRouteFromCache(
  start: LatLonTuple,
  end: LatLonTuple,
  totalSteps = 20,
  autoDeflectBlockers: Geofence[] = [],
  allRestrictedZones: Geofence[] = [],
  roadPaths: Record<string, LatLonTuple[]> = {},
): GeneratedRoute {
  const baseKey = buildRoadRouteKey([start, end]);
  const cachedBaseRoad = roadPaths[baseKey];
  const basePath: LatLonTuple[] =
    cachedBaseRoad && cachedBaseRoad.length >= 2 ? cachedBaseRoad : [start, end];

  const intersectingDeflectors = findIntersectingRestrictedZonesForPath(
    basePath,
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

  if (detourVertex) {
    const detourWaypoints: LatLonTuple[] = [start, detourVertex, end];
    const detourKey = buildRoadRouteKey(detourWaypoints);
    const cachedDetourRoad = roadPaths[detourKey];
    const isRoadRouted = Boolean(cachedDetourRoad && cachedDetourRoad.length >= 2);
    const displayPath = isRoadRouted ? cachedDetourRoad! : detourWaypoints;

    return {
      waypoints: resamplePolyline(displayPath, totalSteps),
      displayPath,
      deflectedBy: intersectingDeflectors,
      intersectingBlockers: findIntersectingRestrictedZonesForPath(
        displayPath,
        allRestrictedZones,
      ),
      isRoadRouted,
      detourWaypoints,
    };
  }

  return {
    waypoints: resamplePolyline(basePath, totalSteps),
    displayPath: basePath,
    deflectedBy: [],
    intersectingBlockers: findIntersectingRestrictedZonesForPath(
      basePath,
      allRestrictedZones,
    ),
    isRoadRouted: Boolean(cachedBaseRoad && cachedBaseRoad.length >= 2),
    detourWaypoints: null,
  };
}

/**
 * Asynchronously resolves the OSRM road-following route (and any road detour if Auto-Deflect
 * applies) for `start -> end`, caching geometry into `useRoadRouteStore` for simulation ticks.
 */
export async function resolveRoadRoute(
  start: LatLonTuple,
  end: LatLonTuple,
  totalSteps = 20,
  autoDeflectBlockers: Geofence[] = [],
  allRestrictedZones: Geofence[] = [],
): Promise<GeneratedRoute> {
  await ensureRoadPath([start, end]);
  let snapshot = useRoadRouteStore.getState().roadPaths;
  const initial = buildRouteFromCache(
    start,
    end,
    totalSteps,
    autoDeflectBlockers,
    allRestrictedZones,
    snapshot,
  );

  if (initial.detourWaypoints) {
    await ensureRoadPath(initial.detourWaypoints);
    snapshot = useRoadRouteStore.getState().roadPaths;
    return buildRouteFromCache(
      start,
      end,
      totalSteps,
      autoDeflectBlockers,
      allRestrictedZones,
      snapshot,
    );
  }

  return initial;
}

/**
 * Generates `totalSteps + 1` `[lat, lon]` waypoints synchronously using cached road geometry
 * when present or straight-line fallback otherwise.
 */
export function generateRouteWaypoints(
  start: LatLonTuple,
  end: LatLonTuple,
  totalSteps = 20,
  autoDeflectBlockers: Geofence[] = [],
  allRestrictedZones: Geofence[] = [],
): GeneratedRoute {
  return buildRouteFromCache(
    start,
    end,
    totalSteps,
    autoDeflectBlockers,
    allRestrictedZones,
    useRoadRouteStore.getState().roadPaths,
  );
}

/**
 * Selects which vehicle simulation routes should be rendered on the Command Center map:
 * the single selected vehicle's route, or all configured routes when Target Scope is `'all'`.
 *
 * @example
 * const visible = selectVisibleSimulationRoutes(selectedVehicleId, simulationRoutes);
 */
export function selectVisibleSimulationRoutes(
  selectedVehicleId: string | null,
  simulationRoutes: Record<string, VehicleSimulationRoute>,
): Array<[string, VehicleSimulationRoute]> {
  if (selectedVehicleId) {
    const selected = simulationRoutes[selectedVehicleId];
    return selected && (selected.start || selected.end)
      ? [[selectedVehicleId, selected]]
      : [];
  }
  return Object.entries(simulationRoutes).filter(([, route]) =>
    Boolean(route.start && route.end),
  );
}
