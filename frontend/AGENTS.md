# GEODEX Frontend — Agent & Contributor Guide

## Tech Stack
- **Framework**: React 19 + Vite + TypeScript (`strict: true`)
- **Styling**: Tailwind CSS v4 (`@theme` tokens in `src/index.css`, derived from `DESIGN.md`)
- **Maps**: Leaflet + React-Leaflet v5 + `@geoman-io/leaflet-geoman-free`
- **State & Networking**: Zustand (`src/store/`), Axios (`src/common/utils/apiClient.ts`), WebSockets (`src/common/hooks/useAlertSocket.ts`)
- **Auth & Feedback**: AWS Amplify v6 (`aws-amplify/auth`), Sonner (`sonner`), Lucide React (`lucide-react`)

## Commands
- `npm run dev` — Start Vite development server (`http://localhost:5173`)
- `npx tsc --noEmit` — Run strict TypeScript typecheck
- `npm run build` — Run `tsc -b && vite build`

## Strict Architectural Rules
1. **Max 200 Lines per File**: No component, hook, store, or utility file may exceed `200` lines. Split complex modules into focused sub-components, helper hooks, or utility files.
2. **One Component per File**: Never declare a second React component inside another component's file. Always extract into its own `.tsx` file and import it.
3. **Feature-Sliced Structure**:
   - `src/common/{components,hooks,utils,types}/` — Modules reused across 2+ pages.
   - `src/pages/<PageName>/{<PageName>Page.tsx,components,hooks,utils}/` — Page-scoped modules (`Auth`, `CommandCenter`, `Geofences`, `Vehicles`, `AlertRules`, `Violations`).
   - `src/store/` — Global Zustand stores (`useAuthStore.ts`, `useAppStore.ts`).
4. **Documentation & Comments**: Every utility function, hook, and component must include clear JSDoc comments (with `@example` blocks on non-trivial flows) for first-time contributors.
5. **Prop Spreading for Multi-Property Objects**: Whenever passing multiple properties or callbacks from the same object (e.g. a custom hook return value, form state, or domain object) down to a child component, spread the object (e.g. `<Child {...form} />` or `<Child {...simulator} />`) instead of forwarding each property individually. Type the child component's props using `Pick<ReturnType<typeof useHook>, ...>` (or the shared object type) so props stay strongly typed and JSX remains concise. Never spread uncurated objects onto native HTML/DOM elements.

## Spatial & API Contracts (`API_CONTRACT.md`)
- **Coordinate Order**: Strictly `[latitude, longitude]` (`LatLonTuple`) everywhere on the frontend and in REST payloads. Never send `[lon, lat]`.
- **Polygon Closure**: Every geofence polygon requires `>= 4` coordinate pairs with `coordinates[0]` strictly equal to `coordinates[coordinates.length - 1]`.
- **Auth Headers & WebSocket**: Axios attaches `Authorization: Bearer <accessToken>` and `X-User-ID: <cognito_sub>` via middleware. WebSockets pass `?token=...&user_id=...` on the WS URL. Never add Cognito bypasses or mock auth.
- **No Seed/Dummy Data**: Never fabricate client-side sample records. Always display `"No data available"` when backend data is empty or unreachable.
