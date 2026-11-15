package models

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ValidGeofenceCategories is a set: Go has no `Set<string>`, so a
// `map[string]bool` (or map[string]struct{}) is the idiomatic stand-in.
var ValidGeofenceCategories = map[string]bool{
	"delivery_zone":   true,
	"restricted_zone": true,
	"toll_zone":       true,
	"customer_area":   true,
}

// ValidEntityStatuses defines the permitted lifecycle states for geofences and alerts.
var ValidEntityStatuses = map[string]bool{
	"active":   true,
	"inactive": true,
}

// CreateGeofenceRequest is the POST /geofences body.
// `[][]float64` ≈ TypeScript `number[][]` — here `[[lat, lon], ...]`.
type CreateGeofenceRequest struct {
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Coordinates [][]float64 `json:"coordinates"`
	Category    string      `json:"category"`
}

// UpdateGeofenceRequest is the PUT /geofences/{id} body.
// In TypeScript: interface UpdateGeofenceRequest { name: string; description?: string; category: GeofenceCategory; coordinates: LatLonTuple[]; status?: EntityStatus; }
type UpdateGeofenceRequest struct {
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Category    string      `json:"category"`
	Coordinates [][]float64 `json:"coordinates"`
	Status      string      `json:"status"`
}

// Geofence is the API representation of a stored geofence.
type Geofence struct {
	ID          string      `json:"id"`
	UserID      string      `json:"user_id,omitempty"`
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Category    string      `json:"category"`
	Coordinates [][]float64 `json:"coordinates"`
	Status      string      `json:"status"`
	CreatedAt   string      `json:"created_at"`
}

// validatePolygonCoordinates performs validation on coordinate array vertices.
// Node.js comparison: A validator helper like joi/zod refine() checking array length, coordinate boundaries,
// and ensuring the polygon ring closes on itself.
func validatePolygonCoordinates(coords [][]float64) error {
	if len(coords) < 4 {
		return newValidationError("coordinates must contain at least 4 points (3 unique vertices + closing point)")
	}

	for i, pt := range coords {
		if len(pt) != 2 {
			return newValidationError("coordinates[%d] must be a [latitude, longitude] pair", i)
		}
		lat, lon := pt[0], pt[1]
		if lat < -90 || lat > 90 {
			return newValidationError("coordinates[%d]: latitude %v out of range [-90, 90]", i, lat)
		}
		if lon < -180 || lon > 180 {
			return newValidationError("coordinates[%d]: longitude %v out of range [-180, 180]", i, lon)
		}
	}

	last := len(coords) - 1
	if coords[0][0] != coords[last][0] || coords[0][1] != coords[last][1] {
		// UNCLOSED_POLYGON code specifically checked by the frontend API contract
		return newCodedValidationError("UNCLOSED_POLYGON", "polygon must be closed: first and last coordinates must be identical")
	}

	// Count distinct vertices (excluding the closing point).
	distinct := make(map[[2]float64]struct{})
	for _, pt := range coords[:last] {
		distinct[[2]float64{pt[0], pt[1]}] = struct{}{}
	}
	if len(distinct) < 3 {
		return newValidationError("polygon must have at least 3 distinct vertices")
	}
	return nil
}

// ValidateCreateGeofence checks the request and returns a *ValidationError
// describing the first problem found, or nil when valid.
func ValidateCreateGeofence(req CreateGeofenceRequest) error {
	if strings.TrimSpace(req.Name) == "" {
		return newValidationError("name is required")
	}
	if !ValidGeofenceCategories[req.Category] {
		return newValidationError("category must be one of: delivery_zone, restricted_zone, toll_zone, customer_area")
	}
	return validatePolygonCoordinates(req.Coordinates)
}

// ValidateUpdateGeofence checks the PUT /geofences/{id} request fields.
func ValidateUpdateGeofence(req *UpdateGeofenceRequest) error {
	req.Name = strings.TrimSpace(req.Name)
	req.Description = strings.TrimSpace(req.Description)
	req.Category = strings.TrimSpace(req.Category)
	req.Status = strings.TrimSpace(req.Status)

	if req.Name == "" {
		return newValidationError("name is required")
	}
	if !ValidGeofenceCategories[req.Category] {
		return newValidationError("category must be one of: delivery_zone, restricted_zone, toll_zone, customer_area")
	}
	if req.Status == "" {
		req.Status = "active"
	}
	if !ValidEntityStatuses[req.Status] {
		return newValidationError("status must be one of: active, inactive")
	}
	return validatePolygonCoordinates(req.Coordinates)
}

// buildPolygonWKT converts API `[latitude, longitude]` pairs into PostGIS
// Well-Known Text: `POLYGON((lon1 lat1, lon2 lat2, ...))`.
//
// WHY LONGITUDE FIRST? WKT/GeoJSON and PostGIS follow the mathematical (X, Y)
// convention: X = east-west = longitude, Y = north-south = latitude. Humans
// (and our API) usually say "lat, lon", so we MUST swap here — otherwise a
// point in San Francisco (37.7, -122.4) would be read as lon 37.7 / lat -122.4,
// which is invalid (|lat| > 90) or silently lands somewhere else entirely.
func buildPolygonWKT(coords [][]float64) string {
	// strings.Builder ≈ pushing to an array then `.join("")` — efficient concatenation.
	var b strings.Builder
	b.WriteString("POLYGON((")
	for i, pt := range coords {
		if i > 0 {
			b.WriteString(", ")
		}
		b.WriteString(strconv.FormatFloat(pt[1], 'f', -1, 64)) // longitude (X)
		b.WriteString(" ")
		b.WriteString(strconv.FormatFloat(pt[0], 'f', -1, 64)) // latitude (Y)
	}
	b.WriteString("))")
	return b.String()
}

// CreateGeofence validates and inserts a geofence, returning the stored row.
//
// `ctx context.Context` is always the first parameter in Go I/O functions: it
// carries cancellation/deadlines (≈ passing an AbortSignal to fetch). If the
// HTTP client disconnects, the in-flight SQL query is cancelled too.
func CreateGeofence(ctx context.Context, pool *pgxpool.Pool, userID string, req CreateGeofenceRequest) (*Geofence, error) {
	req.Name = strings.TrimSpace(req.Name)
	req.Description = strings.TrimSpace(req.Description)
	if err := ValidateCreateGeofence(req); err != nil {
		return nil, err
	}

	wkt := buildPolygonWKT(req.Coordinates)

	// Reject self-intersecting ("bow-tie") polygons, which GEOGRAPHY accepts
	// silently but which make point-in-polygon results meaningless.
	var valid bool
	var reason string
	if err := pool.QueryRow(ctx,
		`SELECT ST_IsValid(g), ST_IsValidReason(g) FROM (SELECT ST_GeomFromText($1, 4326) AS g) s`,
		wkt,
	).Scan(&valid, &reason); err != nil {
		return nil, newValidationError("invalid polygon geometry: %v", err)
	}
	if !valid {
		return nil, newValidationError("invalid polygon geometry: %s", reason)
	}

	coordsJSON, err := json.Marshal(req.Coordinates) // ≈ JSON.stringify
	if err != nil {
		return nil, fmt.Errorf("marshal coordinates: %w", err)
	}

	g := &Geofence{
		ID:          newID("geo_"),
		Name:        req.Name,
		Description: req.Description,
		Category:    req.Category,
		Coordinates: req.Coordinates,
	}
	var createdAt time.Time

	err = pool.QueryRow(ctx, `
		INSERT INTO geofences (id, user_id, name, description, category, boundary, coordinates)
		VALUES ($1, $2, $3, $4, $5, ST_GeogFromText($6), $7::jsonb)
		RETURNING status, created_at`,
		g.ID, userID, g.Name, g.Description, g.Category, wkt, string(coordsJSON),
	).Scan(&g.Status, &createdAt)
	if err != nil {
		return nil, fmt.Errorf("insert geofence: %w", err)
	}
	g.CreatedAt = formatTime(createdAt)
	return g, nil
}

// GetGeofences lists the user's geofences, optionally filtered by category.
func GetGeofences(ctx context.Context, pool *pgxpool.Pool, userID, categoryFilter string) ([]Geofence, error) {
	if categoryFilter != "" && !ValidGeofenceCategories[categoryFilter] {
		return nil, newValidationError("invalid category filter %q", categoryFilter)
	}

	// `$2 = ''` short-circuits the filter when no category was supplied, so a
	// single parameterised statement covers both cases (no string concatenation → no SQL injection).
	rows, err := pool.Query(ctx, `
		SELECT id, name, COALESCE(description, ''), category, coordinates, status, created_at
		FROM geofences
		WHERE user_id = $1 AND ($2 = '' OR category = $2)
		ORDER BY created_at DESC`,
		userID, categoryFilter,
	)
	if err != nil {
		return nil, fmt.Errorf("query geofences: %w", err)
	}
	// `defer` schedules rows.Close() to run when this function returns —
	// like a `finally { rows.close() }` block, but declared right where the resource is opened.
	defer rows.Close()

	geofences := make([]Geofence, 0) // non-nil so JSON renders [] instead of null
	for rows.Next() {
		var g Geofence
		var createdAt time.Time
		// pgx decodes the JSONB column straight into [][]float64.
		if err := rows.Scan(&g.ID, &g.Name, &g.Description, &g.Category, &g.Coordinates, &g.Status, &createdAt); err != nil {
			return nil, fmt.Errorf("scan geofence: %w", err)
		}
		g.CreatedAt = formatTime(createdAt)
		geofences = append(geofences, g)
	}
	return geofences, rows.Err()
}

// UpdateGeofence updates an existing geofence polygon and metadata in Neon DB.
// PostGIS coordinates are recomputed into a WGS84 spheroid polygon (longitude-first).
//
// Node.js comparison:
//
//	const res = await pool.query(
//	  `UPDATE geofences SET name = $1, ... WHERE id = $7 AND user_id = $8 RETURNING *`,
//	  [name, desc, category, JSON.stringify(coords), wkt, status, id, userId]
//	);
//	if (res.rows.length === 0) throw new NotFoundError();
func UpdateGeofence(ctx context.Context, pool *pgxpool.Pool, userID string, geofenceID string, req UpdateGeofenceRequest) (*Geofence, error) {
	if err := ValidateUpdateGeofence(&req); err != nil {
		return nil, err
	}

	wkt := buildPolygonWKT(req.Coordinates)

	// Validate polygon geometry using PostGIS ST_IsValid to prevent self-intersecting polygons
	var valid bool
	var reason string
	if err := pool.QueryRow(ctx,
		`SELECT ST_IsValid(g), ST_IsValidReason(g) FROM (SELECT ST_GeomFromText($1, 4326) AS g) s`,
		wkt,
	).Scan(&valid, &reason); err != nil {
		return nil, newValidationError("invalid polygon geometry: %v", err)
	}
	if !valid {
		return nil, newValidationError("invalid polygon geometry: %s", reason)
	}

	coordsJSON, err := json.Marshal(req.Coordinates)
	if err != nil {
		return nil, fmt.Errorf("marshal coordinates: %w", err)
	}

	g := &Geofence{}
	var createdAt time.Time

	err = pool.QueryRow(ctx, `
		UPDATE geofences
		SET name = $1, description = $2, category = $3, coordinates = $4::jsonb, boundary = ST_GeogFromText($5), status = $6
		WHERE id = $7 AND user_id = $8
		RETURNING id, user_id, name, description, category, coordinates, status, created_at`,
		req.Name, req.Description, req.Category, string(coordsJSON), wkt, req.Status, geofenceID, userID,
	).Scan(&g.ID, &g.UserID, &g.Name, &g.Description, &g.Category, &g.Coordinates, &g.Status, &createdAt)

	if err != nil {
		// errors.Is is Go's way of checking error identity, similar to `err instanceof NotFoundError` in TS.
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("%w: geofence %q", ErrNotFound, geofenceID)
		}
		return nil, fmt.Errorf("update geofence: %w", err)
	}

	g.CreatedAt = formatTime(createdAt)
	return g, nil
}

// DeleteGeofence atomically removes a geofence and its associated active tracks, alert rules,
// and violation history.
//
// Node.js comparison:
//
//	const client = await pool.connect();
//	try {
//	  await client.query('BEGIN');
//	  await client.query('DELETE FROM vehicle_active_geofences WHERE geofence_id = $1', [id]);
//	  ...
//	  await client.query('COMMIT');
//	} catch (e) {
//	  await client.query('ROLLBACK');
//	  throw e;
//	} finally { client.release(); }
//
// In Go, `defer tx.Rollback(ctx)` handles the catch/finally rollback automatically.
func DeleteGeofence(ctx context.Context, pool *pgxpool.Pool, userID string, geofenceID string) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin delete geofence tx: %w", err)
	}
	defer tx.Rollback(ctx)

	// Clean up child dependencies to satisfy foreign key constraints before deleting parent
	if _, err := tx.Exec(ctx, `
		DELETE FROM vehicle_active_geofences
		WHERE geofence_id = $1 AND EXISTS (SELECT 1 FROM geofences WHERE id = $1 AND user_id = $2)`,
		geofenceID, userID,
	); err != nil {
		return fmt.Errorf("delete vehicle_active_geofences: %w", err)
	}

	if _, err := tx.Exec(ctx, `
		DELETE FROM alert_rules
		WHERE geofence_id = $1 AND user_id = $2`,
		geofenceID, userID,
	); err != nil {
		return fmt.Errorf("delete alert_rules: %w", err)
	}

	if _, err := tx.Exec(ctx, `
		DELETE FROM violations
		WHERE geofence_id = $1 AND user_id = $2`,
		geofenceID, userID,
	); err != nil {
		return fmt.Errorf("delete violations: %w", err)
	}

	cmdTag, err := tx.Exec(ctx, `
		DELETE FROM geofences
		WHERE id = $1 AND user_id = $2`,
		geofenceID, userID,
	)
	if err != nil {
		return fmt.Errorf("delete geofence: %w", err)
	}

	// cmdTag.RowsAffected() == 0 means no record matched the id + user_id filter (404 Not Found)
	if cmdTag.RowsAffected() == 0 {
		return fmt.Errorf("%w: geofence %q", ErrNotFound, geofenceID)
	}

	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit delete geofence tx: %w", err)
	}
	return nil
}
