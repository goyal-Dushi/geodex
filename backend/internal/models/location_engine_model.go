package models

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// LocationUpdateRequest is the POST /vehicles/location body.
// Latitude/Longitude are pointers so we can tell "missing" (nil) apart from a
// legitimate 0.0 (the equator / prime meridian).
type LocationUpdateRequest struct {
	VehicleID  string   `json:"vehicle_id"`
	Latitude   *float64 `json:"latitude"`
	Longitude  *float64 `json:"longitude"`
	Timestamp  string   `json:"timestamp"`
	RecordedAt string   `json:"recorded_at"` // Client alternative tag for timestamp
}

// GeofenceTransition is one entry/exit event detected for this update.
type GeofenceTransition struct {
	EventID      string `json:"event_id"`
	EventType    string `json:"event_type"` // "entry" | "exit"
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
	AlertSent    bool   `json:"alert_triggered"`
}

// LocationUpdateResponse is the POST /vehicles/location payload.
type LocationUpdateResponse struct {
	VehicleID        string               `json:"vehicle_id"`
	LocationUpdated  bool                 `json:"location_updated"`
	Timestamp        string               `json:"timestamp"`
	CurrentGeofences []CurrentGeofence    `json:"current_geofences"`
	Events           []GeofenceTransition `json:"events"`
}

// AlertEvent is the real-time alert pushed over WebSocket (`/ws/alerts`).
// The ws package re-exports it as `ws.WsAlertMessage` so models never has to
// import the WebSocket layer (which depends on net/http).
type AlertEvent struct {
	EventID   string        `json:"event_id"`
	EventType string        `json:"event_type"`
	Timestamp string        `json:"timestamp"`
	Vehicle   AlertVehicle  `json:"vehicle"`
	Geofence  AlertGeofence `json:"geofence"`
	Location  AlertLocation `json:"location"`
}

// AlertVehicle is the nested "vehicle" object inside AlertEvent.
type AlertVehicle struct {
	VehicleID     string `json:"vehicle_id"`
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
}

// AlertGeofence is the nested "geofence" object inside AlertEvent.
type AlertGeofence struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
}

// AlertLocation is the nested "location" object inside AlertEvent.
type AlertLocation struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// geofenceRef is an internal (lower-case = unexported, i.e. module-private) helper struct.
type geofenceRef struct {
	ID       string
	Name     string
	Category string
}

// ValidateLocationUpdate checks presence and ranges of the GPS fix.
func ValidateLocationUpdate(req LocationUpdateRequest) error {
	if strings.TrimSpace(req.VehicleID) == "" {
		return newValidationError("vehicle_id is required")
	}
	if req.Latitude == nil || req.Longitude == nil {
		return newValidationError("latitude and longitude are required")
	}
	if *req.Latitude < -90 || *req.Latitude > 90 {
		return newValidationError("latitude must be between -90 and 90")
	}
	if *req.Longitude < -180 || *req.Longitude > 180 {
		return newValidationError("longitude must be between -180 and 180")
	}
	return nil
}

// ProcessVehicleLocationUpdate is the core spatial + state-diffing engine.
//
// Everything runs inside ONE database transaction so the location write, the
// active-geofence snapshot, and the violation log are all-or-nothing.
//
// Transactions vs. Node.js: with `pg` you'd write
//
//	const client = await pool.connect();
//	try { await client.query('BEGIN'); ...; await client.query('COMMIT'); }
//	catch (e) { await client.query('ROLLBACK'); throw e; }
//	finally { client.release(); }
//
// In Go, `defer tx.Rollback(ctx)` replaces the catch/finally: it ALWAYS runs
// when the function returns. After a successful `tx.Commit`, Rollback becomes
// a harmless no-op, so every early `return err` automatically rolls back.
//
// Returned alerts are pushed to WebSocket clients by the controller in a
// background goroutine, AFTER the commit — we never broadcast uncommitted data.
func ProcessVehicleLocationUpdate(ctx context.Context, pool *pgxpool.Pool, userID string, req LocationUpdateRequest) (*LocationUpdateResponse, []AlertEvent, error) {
	req.VehicleID = strings.TrimSpace(req.VehicleID)
	if err := ValidateLocationUpdate(req); err != nil {
		return nil, nil, err
	}
	lat, lon := *req.Latitude, *req.Longitude

	// 2. Parse the client timestamp (accepts "timestamp" or "recorded_at", defaults to "now").
	rawTimestamp := strings.TrimSpace(req.Timestamp)
	if rawTimestamp == "" {
		rawTimestamp = strings.TrimSpace(req.RecordedAt)
	}

	recordedAt := time.Now().UTC()
	if rawTimestamp != "" {
		t, err := time.Parse(time.RFC3339Nano, rawTimestamp) // RFC3339Nano also accepts RFC3339 without fractions
		if err != nil {
			return nil, nil, newValidationError("timestamp must be RFC3339, e.g. 2025-09-25T10:30:00Z")
		}
		recordedAt = t.UTC()
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, nil, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck // no-op after Commit

	// 1. Verify the vehicle exists and belongs to the user. `FOR UPDATE` locks
	// the vehicle row until commit, so two concurrent updates for the SAME
	// vehicle are processed one after another and can't both "enter" a zone.
	var vehicleNumber, driverName, ownerID string
	var lastUpdatedAt *time.Time
	err = tx.QueryRow(ctx, `
		SELECT vehicle_number, driver_name, user_id, last_updated_at
		FROM vehicles
		WHERE id = $1 AND user_id = $2
		FOR UPDATE`,
		req.VehicleID, userID,
	).Scan(&vehicleNumber, &driverName, &ownerID, &lastUpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil, fmt.Errorf("%w: vehicle %q", ErrNotFound, req.VehicleID)
		}
		return nil, nil, fmt.Errorf("lookup vehicle: %w", err)
	}

	// Always append the telemetry breadcrumb to vehicle_locations history for audit trails.
	if _, err := tx.Exec(ctx, `
		INSERT INTO vehicle_locations (user_id, vehicle_id, latitude, longitude, point, recorded_at)
		VALUES ($1, $2, $3::float8, $4::float8, ST_SetSRID(ST_MakePoint($4::float8, $3::float8), 4326)::geography, $5)`,
		ownerID, req.VehicleID, lat, lon, recordedAt,
	); err != nil {
		return nil, nil, fmt.Errorf("insert vehicle location: %w", err)
	}

	// Monotonicity guard: If this telemetry packet has a timestamp older than or
	// identical to the vehicle's last recorded position (e.g. from network races,
	// async dispatch jitter, or out-of-order simulation packets), we MUST NOT let a stale
	// historical point clobber the vehicle's live position or cause false entry/exit flapping.
	if lastUpdatedAt != nil && !recordedAt.After(*lastUpdatedAt) {
		// Retrieve current active geofences without diffing or modifying active state.
		activeMap, err := queryGeofenceSet(ctx, tx, `
			SELECT g.id, g.name, g.category
			FROM vehicle_active_geofences vag
			JOIN geofences g ON g.id = vag.geofence_id
			WHERE vag.vehicle_id = $1`,
			req.VehicleID,
		)
		if err != nil {
			return nil, nil, fmt.Errorf("query active geofences for stale telemetry: %w", err)
		}

		if err := tx.Commit(ctx); err != nil {
			return nil, nil, fmt.Errorf("commit stale location update: %w", err)
		}

		current := make([]CurrentGeofence, 0, len(activeMap))
		for _, geo := range activeMap {
			current = append(current, CurrentGeofence{
				GeofenceID:   geo.ID,
				GeofenceName: geo.Name,
				Category:     geo.Category,
				Status:       "inside",
			})
		}

		return &LocationUpdateResponse{
			VehicleID:        req.VehicleID,
			LocationUpdated:  true,
			Timestamp:        formatTime(recordedAt),
			CurrentGeofences: current,
			Events:           []GeofenceTransition{},
		}, nil, nil
	}

	// 3. Update the denormalised "last known position" with the new latest telemetry.
	// ST_MakePoint(X, Y) = ST_MakePoint(longitude, latitude) — PostGIS is lon-first!
	if _, err := tx.Exec(ctx, `
		UPDATE vehicles
		SET last_latitude = $1::float8,
		    last_longitude = $2::float8,
		    last_point = ST_SetSRID(ST_MakePoint($2::float8, $1::float8), 4326)::geography,
		    last_updated_at = $3
		WHERE id = $4`,
		lat, lon, recordedAt, req.VehicleID,
	); err != nil {
		return nil, nil, fmt.Errorf("update vehicle position: %w", err)
	}

	// 4. Previous snapshot: which geofences was the vehicle inside before?
	prevMap, err := queryGeofenceSet(ctx, tx, `
		SELECT g.id, g.name, g.category
		FROM vehicle_active_geofences vag
		JOIN geofences g ON g.id = vag.geofence_id
		WHERE vag.vehicle_id = $1`,
		req.VehicleID,
	)
	if err != nil {
		return nil, nil, fmt.Errorf("query previous geofences: %w", err)
	}

	// 5. Current containment via the GIST index. ST_Covers (unlike
	// ST_Contains) also counts points exactly on the boundary as inside.
	currMap, err := queryGeofenceSet(ctx, tx, `
		SELECT id, name, category
		FROM geofences
		WHERE user_id = $1
		  AND status = 'active'
		  AND ST_Covers(boundary, ST_SetSRID(ST_MakePoint($2::float8, $3::float8), 4326)::geography)`,
		ownerID, lon, lat,
	)
	if err != nil {
		return nil, nil, fmt.Errorf("query containing geofences: %w", err)
	}

	// 6. Diff the two sets.
	type transition struct {
		geo       geofenceRef
		eventType string
	}
	var transitions []transition

	for id, geo := range currMap {
		if _, wasInside := prevMap[id]; !wasInside {
			if _, err := tx.Exec(ctx, `
				INSERT INTO vehicle_active_geofences (vehicle_id, geofence_id, entered_at)
				VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
				req.VehicleID, id, recordedAt,
			); err != nil {
				return nil, nil, fmt.Errorf("record geofence entry: %w", err)
			}
			transitions = append(transitions, transition{geo: geo, eventType: "entry"})
		}
	}
	for id, geo := range prevMap {
		if _, stillInside := currMap[id]; !stillInside {
			if _, err := tx.Exec(ctx,
				`DELETE FROM vehicle_active_geofences WHERE vehicle_id = $1 AND geofence_id = $2`,
				req.VehicleID, id,
			); err != nil {
				return nil, nil, fmt.Errorf("record geofence exit: %w", err)
			}
			transitions = append(transitions, transition{geo: geo, eventType: "exit"})
		}
	}

	// 7. Log violations and evaluate alert rules for each transition.
	events := make([]GeofenceTransition, 0, len(transitions))
	var alerts []AlertEvent

	for _, t := range transitions {
		violID := newID("viol_")
		eventID := newID("evt_")

		if _, err := tx.Exec(ctx, `
			INSERT INTO violations (id, event_id, user_id, vehicle_id, geofence_id, event_type, latitude, longitude, recorded_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
			violID, eventID, ownerID, req.VehicleID, t.geo.ID, t.eventType, lat, lon, recordedAt,
		); err != nil {
			return nil, nil, fmt.Errorf("insert violation: %w", err)
		}

		var ruleCount int
		if err := tx.QueryRow(ctx, `
			SELECT COUNT(1) FROM alert_rules
			WHERE user_id = $1
			  AND geofence_id = $2
			  AND status = 'active'
			  AND (vehicle_id IS NULL OR vehicle_id = $3)
			  AND (event_type = $4 OR event_type = 'both')`,
			ownerID, t.geo.ID, req.VehicleID, t.eventType,
		).Scan(&ruleCount); err != nil {
			return nil, nil, fmt.Errorf("evaluate alert rules: %w", err)
		}

		// Restricted zones always alert (entry AND exit), even without an explicit rule.
		shouldAlert := ruleCount > 0 || t.geo.Category == "restricted_zone"
		if shouldAlert {
			alerts = append(alerts, AlertEvent{
				EventID:   eventID,
				EventType: t.eventType,
				Timestamp: formatTime(recordedAt),
				Vehicle:   AlertVehicle{VehicleID: req.VehicleID, VehicleNumber: vehicleNumber, DriverName: driverName},
				Geofence:  AlertGeofence{GeofenceID: t.geo.ID, GeofenceName: t.geo.Name, Category: t.geo.Category},
				Location:  AlertLocation{Latitude: lat, Longitude: lon},
			})
		}

		events = append(events, GeofenceTransition{
			EventID:      eventID,
			EventType:    t.eventType,
			GeofenceID:   t.geo.ID,
			GeofenceName: t.geo.Name,
			Category:     t.geo.Category,
			AlertSent:    shouldAlert,
		})
	}

	// 8. Commit. If this fails, the deferred Rollback undoes everything.
	if err := tx.Commit(ctx); err != nil {
		return nil, nil, fmt.Errorf("commit location update: %w", err)
	}

	current := make([]CurrentGeofence, 0, len(currMap))
	for _, geo := range currMap {
		current = append(current, CurrentGeofence{GeofenceID: geo.ID, GeofenceName: geo.Name, Category: geo.Category, Status: "inside"})
	}

	return &LocationUpdateResponse{
		VehicleID:        req.VehicleID,
		LocationUpdated:  true,
		Timestamp:        formatTime(recordedAt),
		CurrentGeofences: current,
		Events:           events,
	}, alerts, nil
}

// queryGeofenceSet runs a query returning (id, name, category) rows and
// collects them into a map keyed by geofence ID (our "set" for diffing).
// It accepts pgx.Tx so it participates in the caller's transaction.
func queryGeofenceSet(ctx context.Context, tx pgx.Tx, sql string, args ...any) (map[string]geofenceRef, error) {
	// `args ...any` is a variadic parameter (≈ `...args: unknown[]`), and
	// `args...` spreads it back out (≈ `fn(...args)`).
	rows, err := tx.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	set := make(map[string]geofenceRef)
	for rows.Next() {
		var g geofenceRef
		if err := rows.Scan(&g.ID, &g.Name, &g.Category); err != nil {
			return nil, err
		}
		set[g.ID] = g
	}
	return set, rows.Err()
}
