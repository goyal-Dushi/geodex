# Complete Backend Implementation Plan: Go MVC + Neon DB (PostGIS) + AWS Cognito JWT Auth + WebSocket Hub

Act as a Senior Go Backend & Spatial Database Architect. Implement the complete Go MVC backend inside `backend/` connected to our **Neon DB (PostgreSQL + PostGIS)** instance and secured with **AWS Cognito Bearer Access Token validation** configured via `backend/.env`.

## 0. Core Architectural & Commenting Rules (READ FIRST)
1. **Strict MVC Separation (`backend/AGENTS.md`)**:
   - `internal/models/`: Struct definitions, DTOs, validation helpers, and all `pgxpool` PostgreSQL/PostGIS SQL queries. **Never** import `net/http` inside `models/`.
   - `internal/views/`: Standardized JSON response builders (`WriteJSON` and `WriteError`). **Every** HTTP response must pass through `views` so `"time_ns"` (measured in nanoseconds from request start and formatted as a **string**) is automatically injected.
   - `internal/controllers/`: HTTP request parsing (`json.NewDecoder`), reading authenticated user ID from context, calling `models`, dispatching non-blocking goroutines (`go func()`) to the WebSocket Hub, and calling `views`. Keep SQL out of controllers.
   - `internal/routes/`: Chi router URL registration (`routes.go`) matching the exact README paths.
   - `internal/ws/`: Concurrent Gorilla WebSocket Hub (`hub.go`) managing connected clients and broadcasting real-time entry/exit alerts.
2. **Mandatory Node.js/TypeScript-to-Go Explanatory Comments**:
   - The developer is an experienced Node.js/TypeScript engineer who is new to Go.
   - In **every Go file**, write clear, educational comments comparing Go concepts to Node.js/TypeScript equivalents:
     - Explain structs & struct tags (`json:"..."`) vs. TypeScript interfaces.
     - Explain pointers (`*`) vs. pass-by-value.
     - Explain `r.Context()` (`context.Context`) vs. Express `req.user` & middleware chaining (`next()`).
     - Explain Go's explicit `if err != nil` vs. `try / catch`.
     - Explain `pgxpool` transactions (`tx.Commit`, `defer tx.Rollback`) and goroutines/channels (`go func()`, `chan`, `sync.RWMutex`) vs. Node's single-threaded event loop & `EventEmitter`.
     - Explain how Cognito RS256 JWKS signature verification in Go compares to `aws-jwt-verify` / `jsonwebtoken` in Node.js.

---

## 1. Go Dependencies (`backend/go.mod`)

Ensure the following packages are installed inside `backend/`:
```bash
go get [github.com/go-chi/chi/v5](https://github.com/go-chi/chi/v5)
go get [github.com/go-chi/cors](https://github.com/go-chi/cors)
go get [github.com/jackc/pgx/v5/pgxpool](https://github.com/jackc/pgx/v5/pgxpool)
go get [github.com/gorilla/websocket](https://github.com/gorilla/websocket)
go get [github.com/google/uuid](https://github.com/google/uuid)
go get [github.com/joho/godotenv](https://github.com/joho/godotenv)
go get [github.com/golang-jwt/jwt/v5](https://github.com/golang-jwt/jwt/v5)
go get [github.com/MicahParks/keyfunc/v3](https://github.com/MicahParks/keyfunc/v3)
go get [github.com/aws/aws-sdk-go-v2/config](https://github.com/aws/aws-sdk-go-v2/config)
```

---

## 2. Environment Configuration (`internal/config/config.go` & `backend/.env`)

Load the following environment variables from `backend/.env`:
- `PORT` (default `8080`)
- `DATABASE_URL` (Neon DB PostGIS connection string with `sslmode=require`)
- `ALLOWED_ORIGINS` (default `http://localhost:5173,http://127.0.0.1:5173`)
- `AWS_REGION` (e.g., `ap-south-1`)
- `AWS_COGNITO_USER_POOL_ID` (e.g., `ap-south-1_xxxxxxxxx`)
- `AWS_COGNITO_CLIENT_ID` (App Client ID used by `aws-amplify` on the frontend)
- `AUTH_BYPASS_ALLOW_DEFAULT` (`true` or `false`, optional flag so automated evaluator curl tests without a Bearer token can optionally fallback to `"default_user"` if `AWS_COGNITO_USER_POOL_ID` is placeholder/unconfigured, while enforcing strict 401 JWT validation whenever a real Cognito User Pool is configured).

---

## 3. Database Migration & Auto-Runner (`internal/database/`)

### 3.1 `backend/internal/database/migrations/001_init.sql`
Create this exact idempotent SQL file:

```sql
-- 1. Enable PostGIS Extension on Neon DB
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Geofences Table
CREATE TABLE IF NOT EXISTS geofences (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    name VARCHAR(255) NOT NULL,
    description TEXT DEFAULT '',
    category VARCHAR(50) NOT NULL CHECK (
        category IN ('delivery_zone', 'restricted_zone', 'toll_zone', 'customer_area')
    ),
    coordinates JSONB NOT NULL,
    boundary GEOGRAPHY(Polygon, 4326) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_geofences_boundary_gist
    ON geofences USING GIST (boundary);

CREATE INDEX IF NOT EXISTS idx_geofences_user_category
    ON geofences (user_id, category, created_at DESC);

-- 3. Vehicles Table
CREATE TABLE IF NOT EXISTS vehicles (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_number VARCHAR(100) NOT NULL,
    driver_name VARCHAR(255) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL CHECK (
        vehicle_type IN ('truck', 'car', 'van', 'motorcycle')
    ),
    phone VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    last_latitude DOUBLE PRECISION NULL CHECK (last_latitude IS NULL OR (last_latitude >= -90 AND last_latitude <= 90)),
    last_longitude DOUBLE PRECISION NULL CHECK (last_longitude IS NULL OR (last_longitude >= -180 AND last_longitude <= 180)),
    last_point GEOGRAPHY(Point, 4326) NULL,
    last_updated_at TIMESTAMPTZ NULL,
    sim_start_coords JSONB NULL,
    sim_end_coords JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_vehicles_user_number UNIQUE (user_id, vehicle_number)
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user_created
    ON vehicles (user_id, created_at DESC);

-- 4. Vehicle Locations History Table
CREATE TABLE IF NOT EXISTS vehicle_locations (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
    point GEOGRAPHY(Point, 4326) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicle_locations_vid_time
    ON vehicle_locations (vehicle_id, recorded_at DESC);

-- 5. Vehicle Active Geofences Table (Live state snapshot for Entry/Exit diffing)
CREATE TABLE IF NOT EXISTS vehicle_active_geofences (
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (vehicle_id, geofence_id)
);

-- 6. Alert Rules Table
CREATE TABLE IF NOT EXISTS alert_rules (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    vehicle_id VARCHAR(64) NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('entry', 'exit', 'both')),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_rules_evaluation
    ON alert_rules (user_id, geofence_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_alert_rules_config
    ON alert_rules (user_id, geofence_id, COALESCE(vehicle_id, 'ALL_VEHICLES'), event_type);

-- 7. Violations / Triggered Events History Table
CREATE TABLE IF NOT EXISTS violations (
    id VARCHAR(64) PRIMARY KEY,
    event_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('entry', 'exit')),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_violations_history_query
    ON violations (user_id, recorded_at DESC, vehicle_id, geofence_id);
```

### 3.2 `backend/internal/database/db.go`
- Connect to Neon DB using `pgxpool.New(ctx, databaseURL)`.
- Configure pool settings appropriate for Neon DB (`MaxConns = 15`, `MinConns = 2`, `MaxConnLifetime = 30 * time.Minute`).
- Read `internal/database/migrations/001_init.sql` and execute `pool.Exec(ctx, sqlString)` automatically on boot so Neon DB always has the PostGIS extension, tables, and indexes ready.

---

## 4. Middleware & Views Layer (`internal/middleware/` & `internal/views/`)

### 4.1 `backend/internal/middleware/timer.go`
- `RequestTimerMiddleware`: Captures `start := time.Now()` at the beginning of every HTTP request and attaches it to `r.Context()` using a typed context key.

### 4.2 `backend/internal/middleware/cognito_auth.go` *(AWS Cognito Access Token Validator)*
Implement a production-grade AWS Cognito JWT verifier that validates the `Authorization: Bearer <access_token>` sent by `aws-amplify`:
1. **JWKS Initialization (`NewCognitoAuthMiddleware`)**:
   - Construct the official AWS Cognito Issuer URL and JWKS URL using `AWS_REGION` and `AWS_COGNITO_USER_POOL_ID`:
     - `issuerURL := fmt.Sprintf("https://cognito-idp.%s.amazonaws.com/%s", cfg.AWSRegion, cfg.CognitoUserPoolID)`
     - `jwksURL := issuerURL + "/.well-known/jwks.json"`
   - Initialize `keyfunc.NewDefaultCtx(ctx, []string{jwksURL})` (from `github.com/MicahParks/keyfunc/v3`), which automatically fetches, caches, and rotates AWS Cognito's RS256 public keys in the background.
2. **Custom Claims Struct (`CognitoAccessTokenClaims`)**:
   - Embed `jwt.RegisteredClaims` (`sub`, `iss`, `exp`, `iat`).
   - Add Cognito-specific access token fields:
     - `TokenUse string` (`json:"token_use"`)
     - `ClientID string` (`json:"client_id"`)
     - `Username string` (`json:"username"`)
     - `Scope string` (`json:"scope"`)
3. **Middleware Verification Flow (`VerifyToken(next http.Handler) http.Handler`)**:
   - Extract `Authorization` header and strip `"Bearer "` prefix.
   - Parse and cryptographically verify the JWT using `jwt.ParseWithClaims(tokenStr, &CognitoAccessTokenClaims{}, jwks.Keyfunc, jwt.WithValidMethods([]string{"RS256"}), jwt.WithIssuer(issuerURL), jwt.WithExpirationRequired())`.
   - Validate Cognito Access Token claims:
     - Verify `claims.TokenUse == "access"` (reject ID tokens if an access token is expected, or allow `"id"` if `aud` matches `cfg.CognitoClientID`).
     - Verify `claims.ClientID == cfg.CognitoClientID` (ensuring the token was issued specifically for our Amplify frontend app client).
     - Verify `claims.Subject` (`sub`) is non-empty.
   - Cross-check with optional `X-User-ID` header: The verified `claims.Subject` (`sub`) is the authoritative `userID`. Store `claims.Subject` in `r.Context()` under `UserIDContextKey`.
   - If the token is missing, expired, or invalid, return `401 Unauthorized` via `views.WriteError(w, r, http.StatusUnauthorized, "Invalid or expired Cognito access token")` (which still includes `"time_ns"`!).
   - Provide helper `GetUserID(r *http.Request) string` that reads the verified Cognito `sub` from `r.Context()`, falling back to `X-User-ID` or `"default_user"` only if Cognito env vars are not configured in local testing.

### 4.3 `backend/internal/middleware/cors.go`
- Configure `github.com/go-chi/cors`:
  - `AllowedOrigins`: Parse comma-separated `ALLOWED_ORIGINS` from env (defaulting to `http://localhost:5173`, `http://127.0.0.1:5173`).
  - `AllowedMethods`: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`.
  - `AllowedHeaders`: `Accept`, `Authorization`, `Content-Type`, `X-User-ID`.
  - `AllowCredentials`: `true`.

### 4.4 `backend/internal/views/response_view.go`
- `WriteJSON(w http.ResponseWriter, r *http.Request, statusCode int, data map[string]any)`:
  - Extracts `start` time from `r.Context()`.
  - Calculates elapsed nanoseconds: `elapsedNs := strconv.FormatInt(time.Since(start).Nanoseconds(), 10)`.
  - Injects `data["time_ns"] = elapsedNs` into the map.
  - Sets `Content-Type: application/json`, writes `statusCode`, and encodes the map to JSON.
- `WriteError(w http.ResponseWriter, r *http.Request, statusCode int, message string)`:
  - Calls `WriteJSON` with `{"error": message, "status": "error"}` (plus `"time_ns"`).

---

## 5. WebSocket Real-Time Alert Hub (`internal/ws/hub.go`)

Implement a concurrent-safe WebSocket Hub using `gorilla/websocket`:
- **`Client` struct**: Holds `*websocket.Conn`, `userID string`, and a buffered `send chan []byte`.
- **`Hub` struct**:
  - `clients map[*Client]bool`
  - `broadcast chan AlertBroadcast` (where `AlertBroadcast` contains `UserID string` and `Payload WsAlertMessage`)
  - `register chan *Client`
  - `unregister chan *Client`
  - `mu sync.RWMutex`
- **`WsAlertMessage` struct** (Must match README WebSocket schema):
  ```json
  {
    "event_id": "evt_999",
    "event_type": "entry",
    "timestamp": "2025-09-25T10:30:05.123Z",
    "vehicle": {
      "vehicle_id": "veh_456",
      "vehicle_number": "KA-01-AB-1234",
      "driver_name": "John Doe"
    },
    "geofence": {
      "geofence_id": "geo_123",
      "geofence_name": "Restricted Area",
      "category": "restricted_zone"
    },
    "location": {
      "latitude": 37.7750,
      "longitude": -122.4195
    }
  }
  ```
- **Endpoint `GET /ws/alerts`**:
  - Because browser `new WebSocket(url)` cannot set custom `Authorization` headers, support reading `?token=<access_token>` (validated via the Cognito verifier) or `?user_id=<sub_id>` from query parameters.
  - Upgrades HTTP connection (`CheckOrigin: func(r *http.Request) bool { return true }`).
  - Runs `writePump` (with periodic ping/pong keepalives every 30s) and `readPump` goroutines.

---

## 6. Models Layer (`internal/models/`) — Data Structs, Validations & PostGIS Queries

Split models cleanly by domain:

### 6.1 `internal/models/geofence_model.go`
- **Validation Function `ValidateCreateGeofence(req CreateGeofenceRequest) error`**:
  - `name` must be non-empty.
  - `category` must be one of: `'delivery_zone'`, `'restricted_zone'`, `'toll_zone'`, `'customer_area'`.
  - `len(coordinates) >= 4` (at least 3 unique points + 1 closing point).
  - Every `[lat, lon]` pair must have `len == 2`, `lat >= -90 && lat <= 90`, `lon >= -180 && lon <= 180`.
  - **Closed Polygon Check**: First point must equal last point (`coords[0][0] == coords[last][0]` and `coords[0][1] == coords[last][1]`).
  - At least 3 distinct vertices must exist.
- **Coordinate-to-WKT Helper (`buildPolygonWKT(coords [][]float64) string`)**:
  - Converts API `[latitude, longitude]` pairs into PostGIS WKT `POLYGON((lon1 lat1, lon2 lat2, ...))` — **explicitly comment why Longitude comes first in PostGIS!**
- **DB Methods**:
  - `CreateGeofence(ctx, pool, userID, req)`: Generates `id := "geo_" + uuid.NewString()[:8]`, marshals `coordinates` to JSONB, inserts into `geofences` using `ST_GeogFromText($6)`, returns created status.
  - `GetGeofences(ctx, pool, userID, categoryFilter)`: Queries `geofences` (filtering by `category` if non-empty), unmarshals `coordinates` JSONB directly into `[][]float64`, returns slice.

### 6.2 `internal/models/vehicle_model.go`
- **Validation**:
  - `vehicle_number`, `driver_name`, `phone` non-empty; `vehicle_type` in `{'truck', 'car', 'van', 'motorcycle'}`.
- **DB Methods**:
  - `CreateVehicle(ctx, pool, userID, req)`: Generates `id := "veh_" + uuid.NewString()[:8]`, inserts into `vehicles`, handles unique constraint violation (`23505`) gracefully with a clear error message.
  - `GetVehicles(ctx, pool, userID)`: Returns all vehicles for `userID`.
  - `GetVehicleLocationStatus(ctx, pool, userID, vehicleID)`: Fetches `last_latitude`, `last_longitude`, `last_updated_at`, `vehicle_number` from `vehicles`, and joins `vehicle_active_geofences` + `geofences` to return `current_geofences`.

### 6.3 `internal/models/location_engine_model.go` *(Core Spatial & State-Diffing Engine)*
Implement `ProcessVehicleLocationUpdate(ctx, pool, userID, req LocationUpdateRequest)` inside a database transaction (`tx, err := pool.Begin(ctx)`):
1. **Verify Vehicle Exists** and fetch `vehicle_number`, `driver_name`, and `user_id` from `vehicles WHERE id = $1 AND user_id = $2`.
2. **Parse Timestamp**: Parse `req.Timestamp` (`time.RFC3339` / `time.RFC3339Nano`), defaulting to `time.Now().UTC()` if empty.
3. **Update `vehicles` & Insert `vehicle_locations`**:
   - Update `last_latitude`, `last_longitude`, `last_point = ST_SetSRID(ST_MakePoint($2, $1), 4326)::geography`, `last_updated_at` on `vehicles` (Note: `$2` = lon, `$1` = lat).
   - Insert telemetry row into `vehicle_locations`.
4. **Fetch Previous Active Geofences (`prevMap`)**:
   ```sql
   SELECT g.id, g.name, g.category
   FROM vehicle_active_geofences vag
   JOIN geofences g ON g.id = vag.geofence_id
   WHERE vag.vehicle_id = $1;
   ```
5. **Query Current Containing Geofences via PostGIS GIST Index (`currMap`)**:
   ```sql
   SELECT id, name, category
   FROM geofences
   WHERE user_id = $1
     AND status = 'active'
     AND ST_Covers(boundary, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography);
   ```
   *(Where `$1` = vehicle's `user_id`, `$2` = `longitude`, `$3` = `latitude`).*
6. **Diff `prevMap` vs. `currMap`**:
   - **Entries (`in currMap` but `NOT in prevMap`)**:
     - `INSERT INTO vehicle_active_geofences (vehicle_id, geofence_id, entered_at) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`.
     - Record transition `{ Geofence, EventType: "entry" }`.
   - **Exits (`in prevMap` but `NOT in currMap`)**:
     - `DELETE FROM vehicle_active_geofences WHERE vehicle_id = $1 AND geofence_id = $2`.
     - Record transition `{ Geofence, EventType: "exit" }`.
7. **Record Violations & Match Alert Rules**:
   - For every transition (`entry` or `exit`):
     - Generate `violID := "viol_" + uuid.NewString()[:8]` and `eventID := "evt_" + uuid.NewString()[:8]`.
     - Insert into `violations` table (`id, event_id, user_id, vehicle_id, geofence_id, event_type, latitude, longitude, recorded_at`).
     - Query `alert_rules` to check if an active rule exists for this transition:
```sql
SELECT COUNT(1) FROM alert_rules
WHERE user_id = $1
  AND geofence_id = $2
  AND status = 'active'
  AND (vehicle_id IS NULL OR vehicle_id = $3)
  AND (event_type = $4 OR event_type = 'both');
```
     - If a matching rule exists (or if the geofence is a `restricted_zone` blocker), append a `WsAlertMessage` to the `triggeredAlerts` slice returned by the function.
8. **Commit Transaction (`tx.Commit(ctx)`)** and return the `LocationUpdateResponse` + `triggeredAlerts`.

### 6.4 `internal/models/alert_violation_model.go`
- `ConfigureAlertRule(ctx, pool, userID, req)`: Validates `event_type` in `{'entry', 'exit', 'both'}`, verifies `geofence_id` exists, inserts into `alert_rules` with `id := "alert_" + uuid.NewString()[:8]`, returns created rule details (`alert_id`, `geofence_id`, `vehicle_id`, `event_type`, `status`).
- `GetAlertRules(ctx, pool, userID, geofenceID, vehicleID)`: Joins `alert_rules` with `geofences` (`geofence_name`) and `LEFT JOIN vehicles` (`vehicle_number`), supporting optional `geofence_id` and `vehicle_id` filters.
- `GetViolationsHistory(ctx, pool, userID, filters)`:
  - Dynamically applies optional `vehicle_id`, `geofence_id`, `start_date` (`>=`), and `end_date` (`<=`) filters.
  - Computes `total_count`.
  - Applies `LIMIT` (default `50`, max `500`), joins `vehicles` and `geofences` to include `vehicle_number` and `geofence_name`, orders by `v.recorded_at DESC`.

---

## 7. Controllers & Routes Layer (`internal/controllers/` & `internal/routes/`)

In `internal/routes/routes.go`:
- **Public Routes** (No JWT required):
  - `GET /api/health`
  - `POST /api/ping`
  - `GET /ws/alerts` (validates `?token=` or `?user_id=` inside the WS handler)
- **Protected Routes** (Wrapped in `r.Group` with `cognitoMiddleware.VerifyToken`):
  1. `POST /geofences` (`GeofenceController.CreateGeofence` -> `201 Created`)
  2. `GET /geofences` (`GeofenceController.GetGeofences` -> `200 OK`)
  3. `POST /vehicles` (`VehicleController.CreateVehicle` -> `201 Created`)
  4. `GET /vehicles` (`VehicleController.GetVehicles` -> `200 OK`)
  5. `POST /vehicles/location` (`VehicleController.UpdateVehicleLocation` -> `200 OK` + async WebSocket broadcast)
  6. `GET /vehicles/location/{vehicle_id}` (`VehicleController.GetVehicleLocation` -> `200 OK`)
  7. `POST /alerts/configure` (`AlertController.ConfigureAlert` -> `201 Created`)
  8. `GET /alerts` (`AlertController.GetAlerts` -> `200 OK`)
  9. `GET /violations/history` (`ViolationController.GetViolationsHistory` -> `200 OK`)

---

## 8. Server Entry Point (`cmd/server/main.go`)

- Load `.env` if present (`godotenv.Load()`).
- Initialize config (`PORT`, `DATABASE_URL`, `ALLOWED_ORIGINS`, `AWS_REGION`, `AWS_COGNITO_USER_POOL_ID`, `AWS_COGNITO_CLIENT_ID`).
- Initialize `pgxpool` connection to Neon DB and execute `001_init.sql` auto-migration.
- Initialize `CognitoAuthMiddleware` with background JWKS key caching.
- Initialize and start the WebSocket Hub (`go hub.Run()`).
- Build Chi router with `RequestTimerMiddleware`, `cors`, logger middleware, and Cognito JWT route protection.
- Implement graceful shutdown listening for `SIGINT` / `SIGTERM` (`os.Interrupt`, `syscall.SIGTERM`).