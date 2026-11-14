# Geofencing & Real-time Alert System

Foundational monorepo scaffold for a full-stack **Geofencing & Real-time Alert System** built with:

- **Backend**: Go (`chi`, `pgx/v5`, MVC architecture, `time_ns` nanosecond response timing)
- **Database**: PostgreSQL + PostGIS (`imresamu/postgis:16-3.5-alpine`)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Zustand

## Repository Structure

- [`backend/`](./backend) — Go MVC API server (`GET /api/health`, `POST /api/ping`) with Docker + Air hot-reload
- [`frontend/`](./frontend) — React + Vite + Tailwind CSS v4 application
- [`docker-compose.yml`](./docker-compose.yml) — Orchestrates PostGIS (`db`) and Go API (`backend`)
- [`AGENTS.md`](./AGENTS.md) — Architectural rules and file-placement conventions
- [`SETUP.md`](./SETUP.md) — Local development and verification guide
