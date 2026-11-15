import { create } from 'zustand';
import type { LatLonTuple } from '@/common/types/api.types';

/** Cached OSRM road-snapped polylines keyed by normalized coordinate sequences. */
interface RoadRouteState {
  roadPaths: Record<string, LatLonTuple[]>;
  loadingKeys: Record<string, boolean>;
  failedKeys: Record<string, boolean>;

  setRoadPath: (key: string, path: LatLonTuple[]) => void;
  setLoadingKey: (key: string, loading: boolean) => void;
  setFailedKey: (key: string, failed: boolean) => void;
  clearRouteFailure: (key: string) => void;
}

/**
 * Shared Zustand cache storing OSRM driving route geometries so the map overlay,
 * restricted-zone breach evaluator, and 20-step telemetry simulator stay synchronized.
 *
 * @example
 * const cached = useRoadRouteStore.getState().roadPaths[key];
 */
export const useRoadRouteStore = create<RoadRouteState>((set) => ({
  roadPaths: {},
  loadingKeys: {},
  failedKeys: {},

  setRoadPath: (key, path) =>
    set((s) => {
      const nextFailed = { ...s.failedKeys };
      delete nextFailed[key];
      return {
        roadPaths: { ...s.roadPaths, [key]: path },
        failedKeys: nextFailed,
      };
    }),

  setLoadingKey: (key, loading) =>
    set((s) => {
      if (loading) {
        return { loadingKeys: { ...s.loadingKeys, [key]: true } };
      }
      const next = { ...s.loadingKeys };
      delete next[key];
      return { loadingKeys: next };
    }),

  setFailedKey: (key, failed) =>
    set((s) => {
      if (failed) {
        return { failedKeys: { ...s.failedKeys, [key]: true } };
      }
      const next = { ...s.failedKeys };
      delete next[key];
      return { failedKeys: next };
    }),

  clearRouteFailure: (key) =>
    set((s) => {
      if (!s.failedKeys[key]) return s;
      const next = { ...s.failedKeys };
      delete next[key];
      return { failedKeys: next };
    }),
}));
