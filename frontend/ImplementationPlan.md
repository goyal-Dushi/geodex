# Complete Frontend Implementation Plan: Geofencing & Real-Time Alert System

> **Role**: Senior Frontend Architect  
> **Tech Stack**: React 19 + Vite + TypeScript, Tailwind CSS v4, Zustand, Axios, Leaflet + React-Leaflet + Geoman, AWS Amplify v6 (`aws-amplify/auth`), Sonner, Lucide React  
> **Companion Reference**: Must strictly adhere to `API_CONTRACT.md` and `DESIGN.md`.

---

## 0. Architectural Rules & Design System Setup

1. **Feature-Sliced Directory Structure**:
   - `src/common/{components,hooks,utils,types}/`: Shared across 2+ pages.
   - `src/pages/<PageName>/{<PageName>Page.tsx,components,hooks,utils}/`: Self-contained page modules for the 6 screens (`Auth`, `CommandCenter`, `Geofences`, `Vehicles`, `AlertRules`, `Violations`).
   - `src/store/`: Global Zustand stores (`useAuthStore.ts`, `useAppStore.ts`).
2. **Tailwind CSS v4 & Map CSS (`src/index.css`)**:
   - Use `@import "tailwindcss";` and map all `@theme` color tokens, typography (`sans`, `mono`), and surface variables from `DESIGN.md`.
   - Import `leaflet/dist/leaflet.css` and `@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css`.

---

## 1. Environment Configuration (`frontend/.env.example`)

```env
# Backend REST & WebSocket Base URLs
VITE_API_BASE_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080/ws/alerts

# AWS Amplify & Cognito Configuration
VITE_AWS_REGION=ap-south-1
VITE_AWS_COGNITO_USER_POOL_ID=ap-south-1_xxxxxxxxx
VITE_AWS_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## 2. Shared Types, API Client & Global Zustand Stores

### 2.1 Shared TypeScript Interfaces (`src/common/types/api.types.ts`)
Must match `API_CONTRACT.md` verbatim:
- **Envelope**: `ApiResponse<T>` (`{ status: 'success' | 'error'; data: T; error?: string; code?: string; time_ns: string }`)
- **Coordinates**: `LatLonTuple = [number, number]` (strictly `[latitude, longitude]`).
- **Geofences**: `GeofenceCategory` (`'delivery_zone' | 'restricted_zone' | 'toll_zone' | 'customer_area'`), `Geofence`, `CreateGeofenceRequest`.
- **Vehicles & Telemetry**: `VehicleType` (`'truck' | 'car' | 'van' | 'motorcycle'`), `ActiveGeofenceBadge`, `Vehicle` (includes `last_latitude`, `last_longitude`, `last_updated_at`, `sim_start_coords`, `sim_end_coords`, `active_geofences`), `CreateVehicleRequest`, `UpdateVehicleLocationRequest` (uses `recorded_at?: string`), `UpdateVehicleLocationResponse` (includes `current_geofences` and `transitions: { entries, exits }`), `VehicleLocationDetailResponse`.
- **Alert Rules**: `AlertEventType` (`'entry' | 'exit' | 'both'`), `AlertRule` (`id`, `geofence_id`, `geofence_name`, `geofence_category`, `vehicle_id: string | null`, `vehicle_number: string | null`, `event_type`, `status`, `created_at`), `ConfigureAlertRuleRequest`.
- **Violations**: `ViolationRecord` (`id`, `event_id`, `vehicle_id`, `vehicle_number`, `driver_name`, `vehicle_type`, `geofence_id`, `geofence_name`, `geofence_category`, `event_type`, `latitude`, `longitude`, `recorded_at`), `ViolationHistoryQueryParams`, `ViolationHistoryResponse`.
- **WebSockets**: `WsAlertMessage` (`type: 'GEOFENCE_ALERT' | 'CONNECTION_ACK' | 'PING'`, `event_id`, `violation_id`, `alert_rule_id`, `event_type`, `severity`, `geofence: { id, name, category }`, `vehicle: { id, vehicle_number, driver_name, vehicle_type }`, `coordinates: { latitude, longitude }`, `recorded_at`, `time_ns`).

### 2.2 Axios Instance & Service Layer (`src/common/utils/apiClient.ts`)
- Base URL: `import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'`.
- **Request Interceptor**: Reads `accessToken` and `userId` (`cognito_sub`) from `useAuthStore.getState()` (falling back to `fetchAuthSession()`) and attaches:
  - `Authorization: Bearer ${accessToken}` - `X-User-ID: ${userId}`
- **Response Interceptor**:
  - Extracts `response.data?.time_ns` (and `error.response?.data?.time_ns`) and calls `useAppStore.getState().setLastTimeNs(time_ns)`.
  - Unwraps `response.data` (`ApiResponse<T>`).
  - On `401 Unauthorized`, attempts `fetchAuthSession({ forceRefresh: true })` once; if that fails, calls `useAuthStore.getState().clearSession()`.
- **Typed API Service Functions**:
  1. `checkHealth()` $\rightarrow$ `GET /api/health`
  2. `pingServer()` $\rightarrow$ `POST /api/ping`
  3. `createGeofence(payload: CreateGeofenceRequest)` $\rightarrow$ `POST /geofences` (returns `ApiResponse<Geofence>`)
  4. `getGeofences(params?: { category?: GeofenceCategory; status?: EntityStatus })` $\rightarrow$ `GET /geofences` (returns `ApiResponse<{ geofences: Geofence[]; count: number }>`)
  5. `createVehicle(payload: CreateVehicleRequest)` $\rightarrow$ `POST /vehicles` (returns `ApiResponse<Vehicle>`)
  6. `getVehicles()` $\rightarrow$ `GET /vehicles` (returns `ApiResponse<{ vehicles: Vehicle[]; count: number }>`)
  7. `updateVehicleLocation(payload: UpdateVehicleLocationRequest)` $\rightarrow$ `POST /vehicles/location` (returns `ApiResponse<UpdateVehicleLocationResponse>`)
  8. `getVehicleLocation(vehicleId: string)` $\rightarrow$ `GET /vehicles/location/${vehicleId}` (returns `ApiResponse<VehicleLocationDetailResponse>`) 9. `configureAlertRule(payload: ConfigureAlertRuleRequest)` $\rightarrow$ `POST /alerts/configure` (returns `ApiResponse<AlertRule>`) 10. `getAlertRules(params?: { geofence_id?: string; vehicle_id?: string })` $\rightarrow$ `GET /alerts` (returns `ApiResponse<{ alerts: AlertRule[]; count: number }>`) 11. `getViolationsHistory(params?: ViolationHistoryQueryParams)` $\rightarrow$ `GET /violations/history` (returns `ApiResponse<ViolationHistoryResponse>`)  ### 2.3 Global Zustand Stores (`src/store/`) 1. **`src/store/useAuthStore.ts`**: - State: `userId: string \vert{} null`, `email: string \vert{} null`, `name: string \vert{} null`, `accessToken: string \vert{} null`, `isAuthenticated: boolean`, `isInitializing: boolean`. - Actions: `setSession(...)`, `clearSession()`. 2. **`src/store/useAppStore.ts`**: - State: - `lastTimeNs: string \vert{} null` - `wsConnected: boolean` - `liveAlerts: WsAlertMessage[]` (stores full history in session; `LiveTelemetryDock` slices latest 5) - `unreadAlertCount: number` - `isAlertDrawerOpen: boolean` - `focusedMapTarget: { coordinates: LatLonTuple; zoom?: number; label?: string } \vert{} null` - `autoDeflectBlockers: Record<string, boolean>` (maps `geofence_id -> boolean` for whether approaching simulated vehicles automatically detour around a `restricted_zone` blocker) - `simulationRoutes: Record<string, VehicleSimulationRoute>` (initialized from `vehicle.sim_start_coords` and `vehicle.sim_end_coords` returned by `GET /vehicles`)  ---  ## 3. Shared Common Modules (`src/common/`)  ### 3.1 Hooks (`src/common/hooks/`) - **`useAuth.ts`**: Wraps `aws-amplify/auth` (`signIn`, `signUp`, `confirmSignUp`, `signOut`, `fetchAuthSession`, `getCurrentUser`) and syncs `sub` (`userId`) and `accessToken` into `useAuthStore`. - **`useAlertSocket.ts`**: - Connects to `${import.meta.env.VITE_WS_URL}?token=${encodeURIComponent(accessToken)}&user_id=${encodeURIComponent(userId)}`.
  - Handles `CONNECTION_ACK` (sets `wsConnected = true` and updates `lastTimeNs`).
  - Handles `GEOFENCE_ALERT`:
    - Calls `useAppStore.getState().pushLiveAlert(msg)`.
    - Calls `useAppStore.getState().setLastTimeNs(msg.time_ns)`.
    - Fires `sonner` toast: `toast.error` if `msg.geofence.category === 'restricted_zone'` or `msg.severity === 'critical'`, else `toast.info`.
  - Implements exponential backoff reconnect (`1s, 2s, 4s, 8s, max 30s`).

### 3.2 Components (`src/common/components/`)
- **`AppShell.tsx`**, **`ProtectedRoute.tsx`**, **`SidebarNav.tsx`**, **`TelemetryHeader.tsx`**, **`LiveAlertDrawer.tsx`**, **`CategoryBadge.tsx`**.
- *Note*: In `LiveAlertDrawer.tsx`, read `alert.geofence.name`, `alert.vehicle.vehicle_number`, `alert.coordinates.latitude`, `alert.coordinates.longitude`, and `alert.recorded_at` matching `WsAlertMessage`.

---

## 4. Page-by-Page Implementation Specifications (`src/pages/`)

### Page 0: Authentication (`src/pages/Auth/`)
- Matches Stitch Screen 1 (`AuthPage.tsx`, `LoginForm.tsx`, `SignupForm.tsx`, `useAuthForm.ts`). Handles Cognito OTP confirmation (`CONFIRM_SIGN_UP`) seamlessly inline.

---

### Page 1: Live Command Center & Simulation Studio (`src/pages/CommandCenter/`) — Stitch Screen 2

#### 1. Explicit Interactive Map Cursor Modes (`MapMode`)
Manage `activeMapMode: 'pan' | 'pick_route' | 'draw_geofence' | 'manual_teleport'` and `routePickStep: 'start' | 'end'` in `CommandCenterPage.tsx`:
- **Visual Mode Indicator Banner**: A floating top-center pill banner appears whenever `activeMapMode !== 'pan'`, showing the current mode instructions and an `[ESC / Cancel]` button to return to `'pan'`.
- **Mode 1: `'pan'` (Default Explore Mode)**:
  - Standard grab/pan cursor (`cursor-grab`). Clicking a polygon or vehicle marker opens its Leaflet `<Popup />`.
- **Mode 2: `'pick_route'` (Interactive Start/End Pin Dropper)**:
  - Triggered by clicking *"Pick Start/End on Map"* inside `SimulationStudioPanel` or `MapModeToolbar`.
  - Changes map container CSS to `cursor-crosshair`.
  - **Click 1 (`routePickStep === 'start'`)**: Captures `e.latlng`, sets `start = [lat, lng]` for the selected vehicle, renders a green `"START"` marker, and transitions `routePickStep` to `'end'` (Banner updates: *"Now click map to set End Destination"*).
  - **Click 2 (`routePickStep === 'end'`)**: Captures `e.latlng`, sets `end = [lat, lng]`, renders a checkered `"END"` marker + dashed `<Polyline />` connecting Start and End, and automatically resets `activeMapMode` to `'pan'`.
- **Mode 3: `'draw_geofence'` (Geoman Polygon Creation)**:
  - Triggered from `MapModeToolbar`. Invokes `map.pm.enableDraw('Polygon', { snappable: true })`.
  - While drawing, normal map click handlers (`pick_route`, `manual_teleport`) are disabled.
  - On `pm:create`, extracts `[lat, lng][]`, ensures closure (`first === last`), removes the temporary Geoman layer, resets mode to `'pan'`, and opens the Quick-Create Geofence Modal pre-populated with those coordinates.
- **Mode 4: `'manual_teleport'` (Instant Single-Click GPS Dispatch)**:
  - Triggered from `MapModeToolbar` (requires a selected vehicle). Changes map cursor to `cursor-cell`.
  - Clicking anywhere on the map immediately calls `POST /vehicles/location` (`{ vehicle_id, latitude: e.latlng.lat, longitude: e.latlng.lng, recorded_at: new Date().toISOString() }`), moves the vehicle marker, and displays a toast with `transitions.entries` / `transitions.exits`.

#### 2. Collapsible Floating Panels (`SimulationStudioPanel.tsx` & `LiveTelemetryDock.tsx`)
- **Minimizable `SimulationStudioPanel` (Left Floating HUD)**:
  - Includes an `isMinimized` state toggled by a top-right collapse icon button.
  - **Expanded State**: Shows Target Vehicle selector (`All Configured Vehicles` or specific vehicle), Start/End coordinate inputs, *"Pick Start/End on Map"* button, `Start / Pause / Reset` simulation controls, step progress bar (`Step k / 20`), and active geofence containment badges.
  - **Minimized State**: Collapses into a sleek floating top-left status bar (`w-72`) showing `"Simulator: Running (Step 8/20)"` (or `"Idle"`), a quick Play/Pause toggle, and an Expand button so the user can view the full map unobstructed.
- **Minimizable `LiveTelemetryDock` (Bottom-Right Peripheral Alert Feed)**:
  - Includes an `isMinimized` state toggled by its header chevron button.
  - **Strictly Latest 5 Alerts**: Slices `const recentFiveAlerts = liveAlerts.slice(0, 5)`.
  - **Dual Click Behavior on Each Alert Item**:
    1. **Clicking the Alert Card Body**: Navigates the user to `/violations?vehicle_id=${alert.vehicle.id}&geofence_id=${alert.geofence.id}` (or `/alerts` via a secondary link) so they can inspect the full violation history and rule details.
    2. **Clicking the Camera Focus Icon Button (`[Crosshair Icon]` on the right of the card)**: Calls `map.flyTo([alert.coordinates.latitude, alert.coordinates.longitude], 16, { animate: true, duration: 1.2 })` to smoothly pan and zoom the Leaflet map directly onto the alert coordinates without leaving the Command Center.

#### 3. Route Interpolation & Path-Blocker Detour Engine (`utils/routeInterpolation.ts` & `hooks/useVehicleSimulator.ts`)
- **How Route Interpolation Works**:
  - `interpolateWaypoint(start: LatLonTuple, end: LatLonTuple, t: number): LatLonTuple`: Given $t \in [0, 1]$, computes `[start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t]`.
  - `generateRouteWaypoints(start: LatLonTuple, end: LatLonTuple, totalSteps = 20, activeBlockers: Geofence[] = []): LatLonTuple[]`:
    - If `activeBlockers` (restricted zones with **"Auto-Deflect Approaching Vehicles"** enabled) are present and the line segment from `start` to `end` intersects a blocker polygon's edges, it computes a safe detour vertex (`[bboxCornerLat, bboxCornerLon]` buffered by `0.0015` degrees outside the blocker polygon) and generates a 2-leg interpolated path (`start -> detourVertex -> end`).
    - If "Auto-Deflect" is disabled, it generates a straight 1-leg interpolated path (`start -> end`) so the vehicle passes directly through the restricted zone and triggers a backend `restricted_zone` entry violation and critical WebSocket alert.
- **Simulation Loop (`useVehicleSimulator.ts`)**:
  - On each tick (`1200ms`), sends `POST /vehicles/location` with `{ vehicle_id, latitude, longitude, recorded_at: new Date().toISOString() }`.
  - Reads `response.data.current_geofences` and `response.data.transitions` to immediately update the vehicle's marker position and active geofence badges on the map.

---

### Page 2: Geofences & No-Entry Blockers Manager (`src/pages/Geofences/`) — Stitch Screen 3

- **Split-View Workspace (`GeofencesPage.tsx`)**:
  - **Left Column (60%)**: Category filter pills (`All`, `Delivery Zone`, `Restricted Zone / Blocker`, `Toll Zone`, `Customer Area`), `GeofencesTable`, and the **Inline Geofence Studio Panel** (for creating or viewing/editing a zone on the same page).
  - **Right Column (40%)**: Interactive `GeofencePreviewMap`.
- **Clear Definition of Table Row Actions (`GeofencesTable.tsx`)**:
  1. **`View` Action (Eye Icon)**:
     - Sets `selectedGeofenceId` in page state.
     - Highlights the polygon on the right-hand `GeofencePreviewMap`, calls `map.fitBounds(polygonBounds, { padding: [40, 40] })`, and opens a read-only summary card with a prominent **`"Configure Alert Rule ->"`** button (which navigates to `/alerts?geofence_id=${geofence.id}`) and an **`"Open in Command Center"`** button.
  2. **`Edit` Action (Pencil Icon)**:
     - Opens the **Inline Geofence Studio Panel** right on the same page populated with the selected geofence's `name`, `description`, `category`, and `coordinates`.
     - Puts the right-hand `GeofencePreviewMap` into **Interactive Vertex Edit Mode** so the user can modify vertices visually or via the coordinate table.
  3. **`Delete` Action (Trash Icon)**:
     - Opens a confirmation dialog and removes the geofence from the active state list (and calls `DELETE /geofences/{id}` if supported by the backend, or removes locally with toast confirmation).
- **How Boundary Coordinate Editing & `+ Add Point` Work (`GeofenceStudioPanel.tsx` & `GeofencePreviewMap.tsx`)**:
  - Users can define or edit polygon coordinates using **three synchronized methods**:
    1. **Interactive Map Clicking**: When the studio panel is open in *"Draw / Click Points on Map"* mode, every click on the right-hand `GeofencePreviewMap` appends `[lat, lon]` to the coordinate list and draws the live polygon wire-frame. Existing vertex markers on the preview map are **draggable** (`draggable={true}` on Leaflet markers)—dragging a vertex updates that row's `[lat, lon]` in real time.
    2. **Manual `+ Add Point` Button**: Clicking `+ Add Point` in the coordinate table appends a new editable `[latitude, longitude]` input row (seeded slightly offset from the previous vertex or map center so it is immediately visible on the preview map). Users can type exact decimal coordinates or click the row's trash icon to remove a vertex.
    3. **Paste Raw JSON Array & `"Auto-Close Polygon Loop"` Button**: Users can paste `[[lat, lon], ...]` JSON directly. If the first and last coordinate pairs are not identical, clicking **"Auto-Close Loop"** automatically appends `coordinates[0]` to the end of the array so `validatePolygonCoordinates` passes all 5 checks (`minPoints >= 4`, `validBounds`, `isClosed`, `hasUniqueVertices`, `noSelfIntersection`).
- **Path Blocker / Restricted Zone Toggle**:
  - Includes the **"Path Blocker (Restricted No-Entry Zone)"** switch in the studio panel:
    - Sets `category = 'restricted_zone'` (renders in dashed crimson on the map).
    - Exposes the **"Auto-Deflect Approaching Simulated Vehicles"** toggle (persisted in `useAppStore.autoDeflectBlockers[geofence.id]`), controlling whether `useVehicleSimulator` routes vehicles around this polygon or lets them breach it to trigger critical violation alerts.

---

### Page 3: Vehicle Fleet & Route Configuration (`src/pages/Vehicles/`) — Stitch Screen 4

- **No Detached Registration Modal — Inline Fleet Registration Bar / Drawer (`VehiclesPage.tsx`)**:
  - Because `GET /vehicles` already returns `last_latitude`, `last_longitude`, `last_updated_at`, `sim_start_coords`, `sim_end_coords`, and `active_geofences`, `useVehiclesPage.ts` only needs **one single call to `GET /vehicles`** on mount (no $N+1$ calls to `GET /vehicles/location/{id}` required for the table!).
  - **Inline Collapsible Registration Panel (`RegisterVehiclePanel.tsx`)**: Matching Stitch Screen 4, clicking `+ Register Vehicle` expands a sleek inline registration card at the top of the fleet table (or slide-over side panel) with fields for `vehicle_number`, `driver_name`, `vehicle_type` (`truck`, `car`, `van`, `motorcycle`), `phone`, and optional initial `sim_start_coords` / `sim_end_coords`.
- **`VehiclesTable.tsx` & `VehicleLocationRouteDrawer.tsx`**:
  - Displays `vehicle_number`, `driver_name`, `vehicle_type`, `phone`, `[last_latitude, last_longitude]`, `last_updated_at`, and `active_geofences` badges.
  - Clicking *"Update GPS / Route"* opens `VehicleLocationRouteDrawer` to:
    1. Dispatch an immediate manual GPS update via `POST /vehicles/location` (`{ vehicle_id, latitude, longitude, recorded_at }`) or view recent breadcrumb trail via `GET /vehicles/location/{vehicle_id}`.
    2. Edit `sim_start_coords` and `sim_end_coords` in `useAppStore.simulationRoutes[vehicle.id]` and click *"Simulate in Command Center"* (navigates to `/`).

---

### Page 4: Alert Configuration Rules (`src/pages/AlertRules/`) — Stitch Screen 5

- **Simplified & Clear Vehicle Scope Selector (`AlertRuleBuilderCard.tsx`)**:
  - Replaces the ambiguous `"Specific Group"` tab from Stitch Screen 5 with a clear two-mode **Vehicle Scope Control** that maps 1:1 to `ConfigureAlertRuleRequest` (`vehicle_id: string | null`):
    1. **Scope Mode Toggle**: Two radio pills:
       - **`All Vehicles (Global Fleet Rule)`** $\rightarrow$ sets `vehicle_id = null`.
       - **`Specific Vehicle`** $\rightarrow$ reveals a searchable **Vehicle Dropdown (`<select>`)** directly underneath.
    2. **Vehicle Dropdown (when `Specific Vehicle` is active)**: Lists all registered vehicles from `GET /vehicles` formatted as `"UP16-CZ-9999 — Ramesh Kumar (Truck)"` and binds its `veh_...` ID to `vehicle_id`.
  - **Geofence Dropdown**: Populated from `GET /geofences` showing zone name and category badge (`geofence_id`).
  - **Trigger Event Selector**: Radio cards for `entry`, `exit`, and `both` (`event_type`).
- **`AlertRulesTable.tsx`**:
  - Renders `alert.id` (note: field is `id`, not `alert_id`, per `API_CONTRACT.md`), `alert.geofence_name`, `alert.geofence_category`, `alert.vehicle_number ?? "All Vehicles (Global)"`, `alert.event_type`, `alert.status`, and `alert.created_at`.

---

### Page 5: Violation & Event History (`src/pages/Violations/`) — Stitch Screen 6

- **URL Query Parameter Sync (`useViolationsPage.ts`)**:
  - Reads initial `?vehicle_id=` and `?geofence_id=` from `useSearchParams()` (so clicking an alert in `LiveTelemetryDock` on Page 1 automatically filters the Violations table to that exact vehicle and geofence).
  - Calls `GET /violations/history` with `{ vehicle_id, geofence_id, start_date, end_date, limit, offset }`.
- **`ViolationsHistoryTable.tsx`**:
  - Uses exact fields from `ViolationRecord` in `API_CONTRACT.md`: `id`, `event_id`, `recorded_at` (note: `recorded_at`, not `timestamp`), `vehicle_number`, `driver_name`, `vehicle_type`, `geofence_name`, `geofence_category`, `event_type` (`entry` / `exit`), and `[latitude, longitude]`.
  - Clicking *"View on Map"* sets `focusedMapTarget` to `{ coordinates: [violation.latitude, violation.longitude], zoom: 16, label: violation.geofence_name }` and navigates to `/`.

  ## Stitch UI Reference Mapping & Refactoring Rules (`frontend/stitch-screens/`)

The raw Google Stitch React/Tailwind exports for all 6 screens are located in `frontend/stitch-screens/`. When building the application, you MUST read `code.html` and `screen.png` within each directory and map it as follows:

| Stitch Reference Folder(s) | Target Feature-Sliced Directory | Shared Layout Extraction |
| :--- | :--- | :--- |
| `stitch-screens/operator_sign_up` & `stitch-screens/operator_authentication` | `src/pages/Auth/` | None (Public standalone layout) |
| `stitch-screens/live_command_center_simulation_studio` | `src/pages/CommandCenter/` | Extract global `SidebarNav`, `TelemetryHeader`, and `LiveAlertDrawer` into `src/common/components/` |
| `stitch-screens/geofences_no_entry_blockers_manager` | `src/pages/Geofences/` | Reuse `AppShell` + `CategoryBadge` |
| `stitch-screens/vehicle_fleet_route_configuration` | `src/pages/Vehicles/` | Reuse `AppShell` + `CategoryBadge` |
| `stitch-screens/alert_configuration_rules` | `src/pages/AlertRules/` | Reuse `AppShell` + `CategoryBadge` |
| `stitch-screens/violation_event_history` | `src/pages/Violations/` | Reuse `AppShell` + `PaginationBar` |

### Strict Stitch-to-Production Transformation Rules:
1. **Decompose Monolithic Exports**: Do NOT copy-paste a Stitch file as a single 800-line component. Split each Stitch screen into the exact sub-components, custom hooks, and utilities defined in Section 4 of this plan (`components/`, `hooks/`, `utils/`).
2. **Deduplicate the Global Shell**: The Stitch screens repeat the sidebar and top telemetry header on every screen. Extract those once into `src/common/components/AppShell.tsx`, `SidebarNav.tsx`, and `TelemetryHeader.tsx`.
3. **Replace Static Mock Elements**:
   - Replace static map placeholder `<div>` or `<img>` tags in `01-command-center-screen.tsx` and `02-geofences-screen.tsx` with live `react-leaflet` `<MapContainer>` + `@geoman-io/leaflet-geoman-free` instances.
   - Replace all hardcoded table rows, static badges, and dummy stats with live Zustand state and Axios calls matching `API_CONTRACT.md`.
   - Apply the intentional UI overrides specified in Section 4 (e.g., collapsible `SimulationStudioPanel` & `LiveTelemetryDock`, `All Vehicles` vs `Specific Vehicle` dropdown on `04-alert-rules-screen.tsx`, and inline coordinate studio on `02-geofences-screen.tsx`).