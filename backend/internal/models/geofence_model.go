package models

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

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

// CreateGeofenceRequest is the POST /geofences body.
// `[][]float64` ≈ TypeScript `number[][]` — here `[[lat, lon], ...]`.
type CreateGeofenceRequest struct {
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Coordinates [][]float64 `json:"coordinates"`
	Category    string      `json:"category"`
}

// Geofence is the API representation of a stored geofence.
type Geofence struct {
	ID          string      `json:"id"`
	Name        string      `json:"name"`
	Description string      `json:"description"`
	Category    string      `json:"category"`
	Coordinates [][]float64 `json:"coordinates"`
	Status      string      `json:"status"`
	CreatedAt   string      `json:"created_at"`
}

// ValidateCreateGeofence checks the request and returns a *ValidationError
// describing the first problem found, or nil when valid.
//
// Note the value receiver (`req CreateGeofenceRequest`, no `*`): the function
// gets its own COPY of the struct, so it cannot accidentally mutate the caller's data.
func ValidateCreateGeofence(req CreateGeofenceRequest) error {
	if strings.TrimSpace(req.Name) == "" {
		return newValidationError("name is required")
	}
	if !ValidGeofenceCategories[req.Category] {
		return newValidationError("category must be one of: delivery_zone, restricted_zone, toll_zone, customer_area")
	}

	coords := req.Coordinates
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
		return newValidationError("polygon must be closed: first and last coordinates must be identical")
	}

	// Count distinct vertices (excluding the closing point). A struct with
	// comparable fields can be a map key; `[2]float64` (fixed-size array) works too.
	distinct := make(map[[2]float64]struct{})
	for _, pt := range coords[:last] {
		distinct[[2]float64{pt[0], pt[1]}] = struct{}{}
	}
	if len(distinct) < 3 {
		return newValidationError("polygon must have at least 3 distinct vertices")
	}
	return nil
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
