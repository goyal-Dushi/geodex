import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import { calculateEdgePanDelta } from '@/common/utils/mapPanUtils';

interface MapEdgePanControllerProps {
  /** Whether auto-panning is active (e.g. while drawing geofences or picking route points). */
  enabled?: boolean;
  /** Distance in pixels from the map edge that initiates auto-panning. Defaults to 60px. */
  edgeThreshold?: number;
  /** Maximum pixel pan delta per animation frame. Defaults to 14px. */
  maxSpeed?: number;
}

/**
 * Automatically pans the Leaflet map viewport when the user's cursor approaches
 * the edge of the container while in an active drawing or point-picking mode.
 *
 * This allows operators to seamlessly place polygon vertices and route coordinates
 * that lie outside the initial viewport without breaking their drawing interaction.
 *
 * @example
 * <MapEdgePanController enabled={activeMapMode === 'draw_geofence'} />
 */
export function MapEdgePanController({
  enabled = true,
  edgeThreshold = 60,
  maxSpeed = 14,
}: MapEdgePanControllerProps) {
  const map = useMap();
  const panDeltaRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      panDeltaRef.current = { dx: 0, dy: 0 };
      return;
    }

    const container = map.getContainer();

    const startPanLoop = () => {
      if (animFrameRef.current !== null) return;

      const step = () => {
        const { dx, dy } = panDeltaRef.current;
        if (dx !== 0 || dy !== 0) {
          map.panBy([dx, dy], { animate: false });
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const delta = calculateEdgePanDelta(
        e.clientX,
        e.clientY,
        rect,
        edgeThreshold,
        maxSpeed,
      );

      panDeltaRef.current = delta;

        if (delta.dx !== 0 || delta.dy !== 0) {
          startPanLoop();
        }
      };

      const handleMouseLeave = () => {
        panDeltaRef.current = { dx: 0, dy: 0 };
      };

      window.addEventListener('mousemove', handleMouseMove, { passive: true });
      container.addEventListener('mouseleave', handleMouseLeave);

      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        container.removeEventListener('mouseleave', handleMouseLeave);
        if (animFrameRef.current !== null) {
          cancelAnimationFrame(animFrameRef.current);
          animFrameRef.current = null;
        }
        panDeltaRef.current = { dx: 0, dy: 0 };
      };
    }, [map, enabled, edgeThreshold, maxSpeed]);

  return null;
}
