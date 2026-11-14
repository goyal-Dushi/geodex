import { create } from 'zustand';
import type {
  ActiveGeofenceBadge,
  AlertRule,
  FocusedMapTarget,
  Geofence,
  Vehicle,
  VehicleSimulationRoute,
  WsAlertMessage,
} from '@/common/types/api.types';

/** Shared application telemetry, WebSocket stream, cached fleet entities, and simulation state. */
interface AppState {
  lastTimeNs: string | null;
  wsConnected: boolean;
  liveAlerts: WsAlertMessage[];
  unreadAlertCount: number;
  isAlertDrawerOpen: boolean;
  focusedMapTarget: FocusedMapTarget | null;
  autoDeflectBlockers: Record<string, boolean>;
  simulationRoutes: Record<string, VehicleSimulationRoute>;
  geofences: Geofence[];
  vehicles: Vehicle[];
  alertRules: AlertRule[];
  isLoadingFleet: boolean;
  fleetError: string | null;

  setLastTimeNs: (timeNs: string) => void;
  setWsConnected: (connected: boolean) => void;
  pushLiveAlert: (alert: WsAlertMessage) => void;
  markAlertsRead: () => void;
  setAlertDrawerOpen: (open: boolean) => void;
  setFocusedMapTarget: (target: FocusedMapTarget | null) => void;
  setAutoDeflectBlocker: (geofenceId: string, enabled: boolean) => void;
  setSimulationRoute: (vehicleId: string, route: VehicleSimulationRoute) => void;
  setGeofences: (geofences: Geofence[]) => void;
  addGeofence: (geofence: Geofence) => void;
  updateGeofenceLocal: (geofence: Geofence) => void;
  removeGeofenceLocal: (geofenceId: string) => void;
  setVehicles: (vehicles: Vehicle[]) => void;
  addVehicle: (vehicle: Vehicle) => void;
  updateVehicleTelemetry: (
    vehicleId: string,
    lat: number,
    lon: number,
    recordedAt: string,
    activeGeofences: ActiveGeofenceBadge[],
  ) => void;
  setAlertRules: (rules: AlertRule[]) => void;
  addAlertRule: (rule: AlertRule) => void;
  updateAlertRuleLocal: (rule: AlertRule) => void;
  removeAlertRuleLocal: (ruleId: string) => void;
  setLoadingFleet: (loading: boolean) => void;
  setFleetError: (error: string | null) => void;
  resetAppData: () => void;
}

const INITIAL_RESET_STATE = {
  wsConnected: false,
  liveAlerts: [] as WsAlertMessage[],
  unreadAlertCount: 0,
  isAlertDrawerOpen: false,
  focusedMapTarget: null as FocusedMapTarget | null,
  geofences: [] as Geofence[],
  vehicles: [] as Vehicle[],
  alertRules: [] as AlertRule[],
  fleetError: null as string | null,
};

/**
 * Global Zustand store powering real-time telemetry headers, WebSocket alert feeds,
 * cross-page map targeting, and route simulation preferences.
 */
export const useAppStore = create<AppState>((set) => ({
  ...INITIAL_RESET_STATE,
  lastTimeNs: null,
  autoDeflectBlockers: {},
  simulationRoutes: {},
  isLoadingFleet: false,

  setLastTimeNs: (lastTimeNs) => set({ lastTimeNs }),
  setWsConnected: (wsConnected) => set({ wsConnected }),
  pushLiveAlert: (alert) =>
    set((s) => ({
      liveAlerts: [alert, ...s.liveAlerts].slice(0, 100),
      unreadAlertCount: s.isAlertDrawerOpen ? 0 : s.unreadAlertCount + 1,
    })),
  markAlertsRead: () => set({ unreadAlertCount: 0 }),
  setAlertDrawerOpen: (isAlertDrawerOpen) =>
    set((s) => ({ isAlertDrawerOpen, unreadAlertCount: isAlertDrawerOpen ? 0 : s.unreadAlertCount })),
  setFocusedMapTarget: (focusedMapTarget) => set({ focusedMapTarget }),
  setAutoDeflectBlocker: (geofenceId, enabled) =>
    set((s) => ({ autoDeflectBlockers: { ...s.autoDeflectBlockers, [geofenceId]: enabled } })),
  setSimulationRoute: (vehicleId, route) =>
    set((s) => ({ simulationRoutes: { ...s.simulationRoutes, [vehicleId]: route } })),

  setGeofences: (geofences) =>
    set((s) => {
      const next = { ...s.autoDeflectBlockers };
      for (const gf of geofences) {
        if (gf.category === 'restricted_zone' && next[gf.id] === undefined) next[gf.id] = true;
      }
      return { geofences, autoDeflectBlockers: next };
    }),
  addGeofence: (geofence) =>
    set((s) => ({
      geofences: [geofence, ...s.geofences],
      autoDeflectBlockers:
        geofence.category === 'restricted_zone'
          ? { ...s.autoDeflectBlockers, [geofence.id]: true }
          : s.autoDeflectBlockers,
    })),
  updateGeofenceLocal: (geofence) =>
    set((s) => ({ geofences: s.geofences.map((g) => (g.id === geofence.id ? geofence : g)) })),
  removeGeofenceLocal: (id) =>
    set((s) => ({ geofences: s.geofences.filter((g) => g.id !== id) })),

  setVehicles: (vehicles) =>
    set((s) => {
      const routes = { ...s.simulationRoutes };
      for (const v of vehicles) {
        if (!routes[v.id] && (v.sim_start_coords || v.sim_end_coords)) {
          routes[v.id] = { start: v.sim_start_coords, end: v.sim_end_coords };
        }
      }
      return { vehicles, simulationRoutes: routes };
    }),
  addVehicle: (vehicle) =>
    set((s) => ({
      vehicles: [vehicle, ...s.vehicles],
      simulationRoutes:
        vehicle.sim_start_coords || vehicle.sim_end_coords
          ? {
              ...s.simulationRoutes,
              [vehicle.id]: { start: vehicle.sim_start_coords, end: vehicle.sim_end_coords },
            }
          : s.simulationRoutes,
    })),
  updateVehicleTelemetry: (vehicleId, lat, lon, recordedAt, activeGeofences) =>
    set((s) => ({
      vehicles: s.vehicles.map((v) =>
        v.id === vehicleId
          ? { ...v, last_latitude: lat, last_longitude: lon, last_updated_at: recordedAt, active_geofences: activeGeofences }
          : v,
      ),
    })),

  setAlertRules: (alertRules) => set({ alertRules }),
  addAlertRule: (rule) => set((s) => ({ alertRules: [rule, ...s.alertRules] })),
  updateAlertRuleLocal: (rule) =>
    set((s) => ({ alertRules: s.alertRules.map((r) => (r.id === rule.id ? rule : r)) })),
  removeAlertRuleLocal: (id) =>
    set((s) => ({ alertRules: s.alertRules.filter((r) => r.id !== id) })),

  setLoadingFleet: (isLoadingFleet) => set({ isLoadingFleet }),
  setFleetError: (fleetError) => set({ fleetError }),
  resetAppData: () => set(INITIAL_RESET_STATE),
}));
