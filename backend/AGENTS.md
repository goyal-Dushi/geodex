# AGENTS.md — Backend (Go MVC + Neon PostGIS + Cognito)

Rules for anyone (human or AI) changing code in `backend/`. See the root `../AGENTS.md` for monorepo-wide conventions.

## Layout & layer rules

| Path | Owns | Must NOT |
|---|---|---|
| `cmd/server/main.go` | Boot: `.env`, config, DB + migrations, Cognito JWKS, WS hub, router, graceful shutdown | Contain business logic |
| `internal/config/` | Env vars → `Config` | — |
| `internal/database/` | `pgxpool` setup, embedded migration runner (`migrations/NNN_*.sql`) | — |
| `internal/reqctx/` | Typed context keys (start time, user ID) shared by middleware & views | Import other internal packages |
| `internal/middleware/` | Request timer, CORS, Cognito JWT verification (`VerifyToken`, `GetUserID`) | Query the DB |
| `internal/models/` | Structs/DTOs, validation, **all** SQL/PostGIS queries, sentinel errors | Import `net/http`, `views`, `controllers`, `ws` |
| `internal/views/` | `WriteJSON` / `WriteError` (inject `time_ns`) | Know about domain logic |
| `internal/controllers/` | Decode requests, read user ID from context, call models, `go` broadcast to hub, render via views | Write SQL or raw `w.Write` |
| `internal/routes/routes.go` | Every URL + middleware registration (Chi) | — |
| `internal/ws/` | Gorilla WebSocket hub, client pumps, `WsAlertMessage` | Query the DB |

## Non-negotiables

1. **Every** HTTP response goes through `views.WriteJSON` / `views.WriteError`; `time_ns` is a **string** of nanoseconds. `middleware.RequestTimerMiddleware` stays mounted first.
2. Responses are flat JSON objects (`{"geofences": [...], "time_ns": "..."}`); errors are `{"error": "...", "status": "error", "time_ns": "..."}`.
3. Models return `*models.ValidationError` (400), `models.ErrNotFound` (404), `models.ErrConflict` (409); controllers map them with `respondModelError`.
4. Every query is scoped by `user_id` (the verified Cognito `sub`). Use `$n` placeholders only — never concatenate user input into SQL.
5. PostGIS is **longitude-first**: `ST_MakePoint(lon, lat)`, WKT `POLYGON((lon lat, ...))`. The API uses `[lat, lon]`.
6. Multi-step writes use a transaction with `defer tx.Rollback(ctx)`; broadcast WebSocket alerts only **after** `tx.Commit`.
7. Migrations are embedded, run on every boot, and must be idempotent (`IF NOT EXISTS`). Add new files as `002_*.sql`, never edit applied ones destructively.
8. Auth: real Cognito config ⇒ strict RS256 JWT validation (401 on failure). `AUTH_BYPASS_ALLOW_DEFAULT=true` falls back to `X-User-ID` / `default_user` **only** while Cognito values are placeholders.
9. Every Go file carries brief comments explaining Go concepts in Node.js/TypeScript terms (the maintainer is new to Go).

## Endpoints

Public: `GET /api/health`, `POST /api/ping`, `GET /ws/alerts?token=…` (`?user_id=` only in bypass mode).
Protected: `POST|GET /geofences`, `POST|GET /vehicles`, `POST /vehicles/location`, `GET /vehicles/location/{vehicle_id}`, `POST /alerts/configure`, `GET /alerts`, `GET /violations/history`.

## Commands

```bash
docker compose up --build          # dev server with Air hot reload on :8080
go build ./... && go vet ./...     # compile + static checks
gofmt -l .                          # must print nothing
```
