# Missing Backend API Endpoints Specification

> **Purpose**: Prompt-ready API specification for endpoints used by the `GEODEX` frontend (`frontend/`) that are not yet defined in `API_CONTRACT.md`.  
> **Backend Stack**: Go (`go-chi/chi`), `pgxpool`, PostGIS, AWS Cognito JWT Middleware.  
> **Coordinate Standard**: Strictly `[latitude, longitude]` (`LatLonTuple`) in all JSON payloads; convert to `lon, lat` (`ST_MakePoint(lon, lat)`) internally for PostGIS `GEOGRAPHY(Polygon, 4326)`.

---

## Global Requirements (Same as `API_CONTRACT.md`)

1. **Mandatory Auth Headers**: Every endpoint below requires:
   - `Authorization: Bearer <cognito_access_token>` (RS256 JWT verified via Cognito JWKS)
   - `X-User-ID: <cognito_sub>` (Must match JWT `sub` claim; all SQL queries scoped by `user_id = $user_id`)
2. **Mandatory Response Envelope (`time_ns`)**:
   - Success: `{ "status": "success", "data": <payload>, "time_ns": "<duration_ns_string>" }`
   - Error: `{ "status": "error", "error": "<message>", "code": "<ERROR_CODE>", "time_ns": "<duration_ns_string>" }`
3. **Standard Error Codes**:
   - `400 Bad Request` (`INVALID_PAYLOAD` / `UNCLOSED_POLYGON`)
   - `401 Unauthorized` (`UNAUTHORIZED`)
   - `404 Not Found` (`NOT_FOUND` — record does not exist or belongs to another `user_id`)
   - `500 Internal Server Error` (`INTERNAL_ERROR`)

---

## 1. `PUT /geofences/{id}` — Update an Existing Geofence

Updates a geofence's metadata, status, or polygon vertices and recomputes its PostGIS `boundary` column.

- **URL Path Parameter**: `id` (e.g., `geo_8f9d2a1b4c`)
- **Validation Rules**:
  - At least one updatable field (`name`, `description`, `category`, `coordinates`, `status`) must be valid.
  - If `coordinates` is provided: minimum length `4`, valid lat (`[-90, 90]`) & lon (`[-180, 180]`), and `coordinates[0]` must strictly equal `coordinates[coordinates.length - 1]`.
  - If `category` is provided: must be `'delivery_zone' | 'restricted_zone' | 'toll_zone' | 'customer_area'`.
  - If `status` is provided: must be `'active' | 'inactive'`.

### Request Body
```json
{
  "name": "Restricted Airspace North",
  "description": "Updated exclusion perimeter during peak operations",
  "category": "restricted_zone",
  "coordinates": [
    [28.5670, 77.3210],
    [28.5730, 77.3210],
    [28.5730, 77.3290],
    [28.5670, 77.3290],
    [28.5670, 77.3210]
  ],
  "status": "active"
}
```

### Response (`200 OK`)
Returns the full updated `Geofence` object matching `API_CONTRACT.md`:
```json
{
  "status": "success",
  "data": {
    "id": "geo_8f9d2a1b4c",
    "user_id": "d4c8a4b8-7011-7054-9f32-123456789abc",
    "name": "Restricted Airspace North",
    "description": "Updated exclusion perimeter during peak operations",
    "category": "restricted_zone",
    "coordinates": [
      [28.5670, 77.3210],
      [28.5730, 77.3210],
      [28.5730, 77.3290],
      [28.5670, 77.3290],
      [28.5670, 77.3210]
    ],
    "status": "active",
    "created_at": "2026-11-14T14:20:00Z"
  },
  "time_ns": "3120400"
}
```

---

## 2. `DELETE /geofences/{id}` — Delete a Geofence

Deletes a geofence owned by `X-User-ID` and cleans up dependent records (`vehicle_active_geofences` and `alert_rules` referencing `geofence_id`, or `ON DELETE CASCADE` in Postgres).

- **URL Path Parameter**: `id` (e.g., `geo_8f9d2a1b4c`)
- **Database Behavior**: Execute `DELETE FROM geofences WHERE id = $1 AND user_id = $2 RETURNING id`. Return `404 NOT_FOUND` if zero rows affected.

### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "id": "geo_8f9d2a1b4c",
    "deleted": true
  },
  "time_ns": "1840200"
}
```

---

## 3. `PUT /alerts/{id}` — Update or Pause/Resume an Alert Rule

Updates an existing alert rule's `geofence_id`, `vehicle_id` (`null` for global), `event_type` (`'entry' | 'exit' | 'both'`), or `status` (`'active' | 'inactive'`).

- **URL Path Parameter**: `id` (e.g., `alert_7p4q1r8s2t`)
- **Validation Rules**:
  - Verify rule ownership (`WHERE id = $1 AND user_id = $2`).
  - If `geofence_id` changes, verify geofence belongs to `user_id`.
  - If `vehicle_id` is non-null, verify vehicle belongs to `user_id`.

### Request Body
```json
{
  "geofence_id": "geo_8f9d2a1b4c",
  "vehicle_id": null,
  "event_type": "entry",
  "status": "inactive"
}
```

### Response (`200 OK`)
Returns the joined `AlertRule` object matching `GET /alerts` in `API_CONTRACT.md`:
```json
{
  "status": "success",
  "data": {
    "id": "alert_7p4q1r8s2t",
    "user_id": "d4c8a4b8-7011-7054-9f32-123456789abc",
    "geofence_id": "geo_8f9d2a1b4c",
    "geofence_name": "Sector 18 Commercial Hub",
    "geofence_category": "delivery_zone",
    "vehicle_id": null,
    "vehicle_number": null,
    "event_type": "entry",
    "status": "inactive",
    "created_at": "2026-11-14T14:27:00Z"
  },
  "time_ns": "1950100"
}
```

---

## 4. `DELETE /alerts/{id}` — Delete an Alert Rule

Removes an alert rule belonging to `X-User-ID`.

- **URL Path Parameter**: `id` (e.g., `alert_7p4q1r8s2t`)
- **Database Behavior**: Execute `DELETE FROM alert_rules WHERE id = $1 AND user_id = $2 RETURNING id`. Return `404 NOT_FOUND` if zero rows affected.

### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "id": "alert_7p4q1r8s2t",
    "deleted": true
  },
  "time_ns": "1420300"
}
```

---

## 5. `DELETE /vehicles/{id}` *(Recommended for Fleet Lifecycle)*

Removes a registered vehicle belonging to `X-User-ID` (cascading or cleaning up `vehicle_active_geofences`, `vehicle_locations`, and `alert_rules` referencing `vehicle_id`).

- **URL Path Parameter**: `id` (e.g., `veh_3a7c9e2d1f`)

### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "id": "veh_3a7c9e2d1f",
    "deleted": true
  },
  "time_ns": "1730900"
}
```

