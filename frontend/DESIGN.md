---
name: Fleet Command & Geofence Intelligence
colors:
  surface: '#0c1322'
  surface-dim: '#0c1322'
  surface-bright: '#323949'
  surface-container-lowest: '#070e1d'
  surface-container-low: '#141b2b'
  surface-container: '#191f2f'
  surface-container-high: '#232a3a'
  surface-container-highest: '#2e3545'
  on-surface: '#dce2f7'
  on-surface-variant: '#c7c4d7'
  inverse-surface: '#dce2f7'
  inverse-on-surface: '#293040'
  outline: '#908fa0'
  outline-variant: '#464554'
  surface-tint: '#c0c1ff'
  primary: '#c0c1ff'
  on-primary: '#1000a9'
  primary-container: '#8083ff'
  on-primary-container: '#0d0096'
  inverse-primary: '#494bd6'
  secondary: '#adc6ff'
  on-secondary: '#002e6a'
  secondary-container: '#0566d9'
  on-secondary-container: '#e6ecff'
  tertiary: '#4edea3'
  on-tertiary: '#003824'
  tertiary-container: '#00885d'
  on-tertiary-container: '#000703'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c0c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2f2ebe'
  secondary-fixed: '#d8e2ff'
  secondary-fixed-dim: '#adc6ff'
  on-secondary-fixed: '#001a42'
  on-secondary-fixed-variant: '#004395'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#0c1322'
  on-background: '#dce2f7'
  surface-variant: '#2e3545'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 22px
  body-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.02em
  label-sm:
    fontFamily: Inter
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 12px
    letterSpacing: 0.04em
  mono-lg:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
  mono-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  mono-sm:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '400'
    lineHeight: 14px
    letterSpacing: -0.01em
  mono-xs:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '400'
    lineHeight: 12px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 0.75rem
  gutter-desktop: 1rem
  margin: 1rem
  margin-desktop: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system defines an ultra-focused, high-density telemetry and route simulation console designed for logistics operators, dispatchers, and automated fleet supervisors. It synthesizes the clean, micro-engineered density of Linear, the refined minimalism of Vercel, and the robust spatial clarity of Samsara into an authoritative command interface.

### Aesthetic Persona & Tone
- **Precision Engineering:** Every coordinate, millisecond latency marker, and vehicle telemetry node feels deliberate, machined, and mathematically accurate.
- **Controlled Density:** Maximizes viewable spatial data without visual fatigue. Whitespace is calibrated tightly, trading decorative breathing room for structural efficiency and instant situational awareness.
- **Glassmorphic Cartography:** Floating telemetry heads-up displays (HUDs) and overlay inspectors detach gracefully from vector basemaps via muted frosted-glass treatments and razor-sharp border strokes.
- **Signal-to-Noise Purity:** Deep obsidian backgrounds drop away, allowing critical operational vectors—such as geofence incursions, route anomalies, and telemetry alerts—to seize immediate optical priority.

## Colors

The palette operates in a calibrated dark-mode hierarchy engineered for continuous 24/7 mission-critical monitoring, high-glare environments, and map contrast.

### Foundation & Surfaces
- **Canvas Base (`#090D16`):** Deep Obsidian Slate providing maximum background absorption, establishing high contrast for spatial layers and vector polylines.
- **Surface / Card Background (`#111827`):** Slate 900 container tier providing structural separation from the canvas.
- **Surface Stroke (`#1F2937`):** 1px structural hairline border for clean component containment.
- **HUD Glass Surface (`rgba(17, 24, 39, 0.88)`): Backdrop blur overlay for map-relative heads-up panels, inspectors, and modal drawers.

### Typography & Content
- **Text Primary (`#F9FAFB`):** High-readability white for critical readouts, headings, active states, and coordinates.
- **Text Secondary (`#9CA3AF`):** Subdued gray for telemetry labels, timestamps, metadata, and inactive tabs.
- **Text Muted / Code (`#6B7280`):** Low-prominence gray for technical identifiers, entity prefixes, and inactive track indicators.

### Accent & Semantic Geofence Roles
- **Primary Brand / Action Accent (`#6366F1`):** Indigo 500 for selected routes, interactive focal points, focus rings, and primary execution controls.
- **Restricted Zone / Blocker Alert (`#EF4444`):** Crimson Red fill (20% opacity / `rgba(239, 68, 68, 0.20)`) with a 2px dashed border (`#EF4444`) for no-entry zones, speed limit violations, and immediate collision alerts.
- **Delivery Zone (`#3B82F6`):** Royal Blue fill (20% opacity / `rgba(59, 130, 246, 0.20)`) with a 2px solid border (`#3B82F6`) for scheduled dispatch dropoffs and staging terminals.
- **Toll Zone / Dynamic Surcharge (`#F59E0B`):** Amber Gold fill (20% opacity / `rgba(245, 158, 11, 0.20)`) with a 2px solid border (`#F59E0B`) for fee gates, congestion perimeters, and cautionary waypoints.
- **Customer Area / Safe Sector (`#10B981`):** Emerald Green fill (20% opacity / `rgba(16, 185, 129, 0.20)`) with a 2px solid border (`#10B981`) for completed deliveries, client geocells, and authorized resting hubs.

## Typography

The typographic hierarchy balances rapid human scanning with machine-precision data outputs.

- **Primary UI Typeface (Inter):** Deployed for all structural interfaces, form controls, navigation headers, and analytical charts. Features tabular numbers (`tnum`) enabled globally to align values vertically across fleet data grids.
- **Telemetry & Identity Typeface (JetBrains Mono):** Mandated for all hardware identifiers (`geo_`, `veh_`, `viol_`), GIS coordinate strings (`[37.7749, -122.4194]`), network ping, throughput latencies (`12ms`), and route timestamps.
- **Visual Rhythm & Density:** Font sizes sit primarily in the compact 11px–13px range to support dense operational workflows, reserving large headlines solely for system status diagnostics and incident overviews.

## Layout & Spacing

The layout model is built around a full-bleed operational canvas supporting floating telemetry HUD overlays and collapsible multi-pane sidebars.

### Spatial Architecture
- **Desktop & Multi-Display Consoles (≥1280px):** Employs an edge-to-edge interactive GIS viewport. Fixed collapsible panels anchor to the left (280px or 360px width for live fleet list and geofence manager) and right (400px width for telemetry inspector, route simulation parameters, and alert triggers).
- **Floating Heads-Up Displays:** Central simulation controls (play/pause timeline, scrub scrubber, speed multiplier) hover 24px above the bottom viewport edge, maintaining clear line of sight to map vectors.
- **Tablet & Compact (768px – 1279px):** Inspector panels transform into off-canvas sliding overlays; map keeps primary view.
- **Mobile (<768px):** Telemetry cards snap to full-width bottom sheets with swipe-to-expand behavior; timeline controls condense to minimal iconography.

### Density & Spacing Rules
Component interior padding defaults to `space-sm` (8px) and `space-md` (12px), eliminating superfluous vertical bulk while preserving legible click and drag targets for GIS path-editing nodes.

## Elevation & Depth

Visual separation relies on dark tonal shifts, backdrop diffusion, and hairline border structures rather than diffuse dropshadows.

### Layering Model
- **Base Canvas (Level 0):** `#090D16` – Vector tile map, satellite layer, or low-contrast night mode base.
- **Docked Panels & Data Tables (Level 1):** `#111827` background bounded by a crisp `1px solid #1F2937` border.
- **Floating Map HUDs & Popovers (Level 2):** Background `rgba(17, 24, 39, 0.88)` with `backdrop-filter: blur(12px)` and a `1px solid rgba(255, 255, 255, 0.08)` hairline border. Ambient shadow is strictly tinted and ultra-diffused: `0 8px 32px -4px rgba(0, 0, 0, 0.60)`.
- **Active Modals & Critical Incident Focus (Level 3):** Solid `#111827` surface with an intensified Indigo or Crimson highlight border (`1px solid #6366F1` or `1px solid #EF4444`) complemented by a subtle directional glow: `0 0 24px rgba(99, 102, 241, 0.15)`.

## Shapes

The geometric framework favors controlled, low-radius softness (`0.25rem` / `4px`) to preserve a technical, instrument-grade impression.

### Geometric Conventions
- **Buttons, Inputs & Badges:** `rounded-sm` (4px). Avoids ballooned shapes, reinforcing the look of hard-edged console hardware.
- **Cards, Panels & Overlays:** `rounded-lg` (8px) for containers to neatly frame internal structural grids without intruding into corner data cells.
- **Geofence Map Vertices:** Distinctive vector handling:
  - Interactive handles: circular 8px points with a 2px high-contrast white stroke.
  - Active dragging nodes: expand to 10px with a vibrant `#6366F1` halo.
- **Status Indicators:** Strict 6px solid circular indicators with optional pulsing concentric rings for real-time telemetry heartbeats.

## Components

### Buttons & Interactive Controls
- **Primary Action:** Solid `#6366F1` fill, `#FFFFFF` text, 4px border-radius, font size 12px Inter semi-bold, height 32px. Hover: `#4F46E5`. Active: `#4338CA`. Focus: 2px ring offset with `#090D16` and ring `#6366F1`.
- **Secondary Action:** Solid `#111827` fill, 1px solid `#1F2937` border, `#F9FAFB` text. Hover: `#1F2937` background, border `#374151`.
- **Danger Action (Geofence Breach Trigger / Route Kill):** Solid `rgba(239, 68, 68, 0.12)`, 1px solid `#EF4444`, text `#EF4444`. Hover: background `rgba(239, 68, 68, 0.20)`.

### Chips & Semantic Status Badges
- Compact badges (height 20px, 4px border-radius, font JetBrains Mono 10px/12px).
- **Restricted / Blocker:** Background `rgba(239, 68, 68, 0.15)`, text `#EF4444`, border `1px solid rgba(239, 68, 68, 0.30)`.
- **Delivery Zone:** Background `rgba(59, 130, 246, 0.15)`, text `#60A5FA`, border `1px solid rgba(59, 130, 246, 0.30)`.
- **Toll Zone:** Background `rgba(245, 158, 11, 0.15)`, text `#FBBF24`, border `1px solid rgba(245, 158, 11, 0.30)`.
- **Customer Sector:** Background `rgba(16, 185, 129, 0.15)`, text `#34D399`, border `1px solid rgba(16, 185, 129, 0.30)`.

### Lists & Telemetry Data Grids
- **Header:** Height 32px, text `label-md` uppercase in `#6B7280`, bottom border `1px solid #1F2937`.
- **Rows:** Alternating transparent and subtle hover rows (`rgba(255, 255, 255, 0.02)`), 36px standard row height for compact view.
- **Identifiers:** Monospace font for telemetry nodes (`veh_984a-tx`, `geo_restricted_nw`), displayed in `#6B7280` with hover state brightening to `#F9FAFB`.

### Form Fields & Coordinate Inputs
- Height 32px, background `#090D16`, border `1px solid #1F2937`, 4px radius, typography `mono-sm` in `#F9FAFB`.
- **Focus State:** Border transitions to `#6366F1`, zero fuzzy glow, sharp 1px clean inner outline.
- **Prefix Labels:** Fixed monospaced labels (`LAT:`, `LON:`, `RAD:`) set in `#6B7280`.

### Cards & HUD Containers
- Background `#111827`, border `1px solid #1F2937`, padding `space-md` (12px).
- **HUD Floating Panels:** Background `rgba(17, 24, 39, 0.88)` with `backdrop-filter: blur(12px)`, border `1px solid rgba(255, 255, 255, 0.08)`.

### Route Simulation Timeline Controller
- Horizontal bar fixed at screen bottom-center. Glassmorphic HUD background.
- Scrubber track height 4px, background `#1F2937`, buffered progress `#374151`, simulated progress `#6366F1`.
- Thumb: 12px pill in `#F9FAFB` with instant tooltip reflecting `mono-xs` relative time offset (`+00:42:15.300`).