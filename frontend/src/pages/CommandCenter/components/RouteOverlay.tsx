import L from 'leaflet';
import { Marker, Polyline, Tooltip } from 'react-leaflet';
import type { Geofence, LatLonTuple } from '@/common/types/api.types';
import { useResolvedRoute } from '@/pages/CommandCenter/hooks/useResolvedRoute';

interface RouteOverlayProps {
  start: LatLonTuple | null;
  end: LatLonTuple | null;
  activeDeflectors: Geofence[];
  restrictedZones: Geofence[];
}

function makeEndpointIcon(label: string, color: string): L.DivIcon {
  return L.divIcon({
    className: 'geodex-route-pin',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<div style="width:22px;height:22px;border-radius:9999px;background:#070e1d;border:2px solid ${color};display:flex;align-items:center;justify-content:center;font-family:monospace;font-size:10px;font-weight:700;color:${color};">${label}</div>`,
  });
}

/**
 * Renders Start (`S`), End (`E`), and interpolated trajectory `<Polyline>` on the Command Center map.
 * Displays an indigo dashed path when clear or deflected, and a crimson warning path when
 * crossing an undeflected restricted zone.
 */
export function RouteOverlay({
  start,
  end,
  activeDeflectors,
  restrictedZones,
}: RouteOverlayProps) {
  const startIcon = makeEndpointIcon('S', '#4edea3');
  const endIcon = makeEndpointIcon('E', '#c0c1ff');

  const { routeInfo, isRouting } = useResolvedRoute(
    start,
    end,
    activeDeflectors,
    restrictedZones,
  );

  const hasUndeflectedBreach =
    routeInfo !== null &&
    routeInfo.intersectingBlockers.length > 0 &&
    routeInfo.deflectedBy.length === 0;

  return (
    <>
      {start && (
        <Marker position={start} icon={startIcon}>
          <Tooltip direction="top" offset={[0, -10]}>
            <span className="font-mono text-[11px]">START</span>
          </Tooltip>
        </Marker>
      )}

      {end && (
        <Marker position={end} icon={endIcon}>
          <Tooltip direction="top" offset={[0, -10]}>
            <span className="font-mono text-[11px]">END</span>
          </Tooltip>
        </Marker>
      )}

      {routeInfo && (
        <Polyline
          positions={routeInfo.displayPath}
          pathOptions={{
            color: hasUndeflectedBreach ? '#EF4444' : '#6366F1',
            weight: routeInfo.isRoadRouted ? 4 : 3,
            dashArray: routeInfo.isRoadRouted ? undefined : '8 6',
            opacity: isRouting && !routeInfo.isRoadRouted ? 0.45 : 0.9,
          }}
        />
      )}
    </>
  );
}
