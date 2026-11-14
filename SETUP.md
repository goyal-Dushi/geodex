# Local Setup Instructions

## Prerequisites

- **Docker Desktop** (with Docker Compose v2)
- **Node.js** 20+ and **npm** 10+
- *(Optional, for running Go outside Docker)* **Go** 1.24+

---

## 1. Configure Environment Variables

Copy the example environment files:

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

Default values in `.env.example` connect the Go backend to the `db` PostGIS container on port `5432`, expose the API on port `8080`, and allow Vite dev origins (`http://localhost:5173`).

---

## 2. Start PostGIS & Go Backend (Docker + Air Hot-Reload)

From the repository root:

```bash
docker compose up --build
```

This starts:
- `geofencing-db`: PostgreSQL + PostGIS (`localhost:5432`)
- `geofencing-backend`: Go MVC server with Air hot-reload (`http://localhost:8080`)

Verify the backend health endpoint:

```bash
curl http://localhost:8080/api/health
```

Verify the ping endpoint:

```bash
curl -X POST http://localhost:8080/api/ping \
  -H "Content-Type: application/json" \
  -d '{"message":"Hello from curl","client":"cli"}'
```

---

## 3. Start the Frontend (Vite Dev Server)

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser and click **Test POST /api/ping** to verify full-stack connectivity and inspect the returned JSON payload and `time_ns` execution time.

---

## 4. Production Backend Image

To build the production multi-stage Alpine Docker image for the Go server:

```bash
docker build -t geofencing-backend:prod ./backend
```

