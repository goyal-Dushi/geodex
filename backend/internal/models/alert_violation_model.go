package models

import (
	"context"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ValidAlertEventTypes is the allowed set of alert rule event types.
var ValidAlertEventTypes = map[string]bool{"entry": true, "exit": true, "both": true}

// ConfigureAlertRequest is the POST /alerts/configure body. VehicleID is
// optional: omitted/null means "all of my vehicles" (a global rule).
type ConfigureAlertRequest struct {
	GeofenceID string  `json:"geofence_id"`
	VehicleID  *string `json:"vehicle_id"` // *string ≈ `string | null | undefined`
	EventType  string  `json:"event_type"`
}

// AlertRule is the API representation of a configured alert rule.
type AlertRule struct {
	AlertID       string  `json:"alert_id"`
	GeofenceID    string  `json:"geofence_id"`
	GeofenceName  string  `json:"geofence_name"`
	VehicleID     *string `json:"vehicle_id"`
	VehicleNumber *string `json:"vehicle_number"`
	EventType     string  `json:"event_type"`
	Status        string  `json:"status"`
	CreatedAt     string  `json:"created_at"`
}

// ViolationFilters are the optional GET /violations/history query filters.
type ViolationFilters struct {
	VehicleID  string
	GeofenceID string
	StartDate  *time.Time
	EndDate    *time.Time
	Limit      int
}

// Violation is one row of the violations history.
type Violation struct {
	ID            string  `json:"id"`
	EventID       string  `json:"event_id"`
	VehicleID     string  `json:"vehicle_id"`
	VehicleNumber string  `json:"vehicle_number"`
	GeofenceID    string  `json:"geofence_id"`
	GeofenceName  string  `json:"geofence_name"`
	EventType     string  `json:"event_type"`
	Latitude      float64 `json:"latitude"`
	Longitude     float64 `json:"longitude"`
	Timestamp     string  `json:"timestamp"`
}

const (
	DefaultViolationLimit = 50
	MaxViolationLimit     = 500
)

// ConfigureAlertRule validates and stores a new alert rule.
func ConfigureAlertRule(ctx context.Context, pool *pgxpool.Pool, userID string, req ConfigureAlertRequest) (*AlertRule, error) {
	req.GeofenceID = strings.TrimSpace(req.GeofenceID)
	req.EventType = strings.TrimSpace(req.EventType)
	if req.VehicleID != nil {
		trimmed := strings.TrimSpace(*req.VehicleID)
		if trimmed == "" {
			req.VehicleID = nil // treat "" like null → global rule
		} else {
			req.VehicleID = &trimmed
		}
	}

	if req.GeofenceID == "" {
		return nil, newValidationError("geofence_id is required")
	}
	if !ValidAlertEventTypes[req.EventType] {
		return nil, newValidationError("event_type must be one of: entry, exit, both")
	}

	rule := &AlertRule{
		AlertID:    newID("alert_"),
		GeofenceID: req.GeofenceID,
		VehicleID:  req.VehicleID,
		EventType:  req.EventType,
	}

	// The geofence (and optional vehicle) must exist AND belong to this user.
	err := pool.QueryRow(ctx,
		`SELECT name FROM geofences WHERE id = $1 AND user_id = $2`,
		req.GeofenceID, userID,
	).Scan(&rule.GeofenceName)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, fmt.Errorf("%w: geofence %q", ErrNotFound, req.GeofenceID)
	} else if err != nil {
		return nil, fmt.Errorf("lookup geofence: %w", err)
	}

	if req.VehicleID != nil {
		var vehicleNumber string
		err := pool.QueryRow(ctx,
			`SELECT vehicle_number FROM vehicles WHERE id = $1 AND user_id = $2`,
			*req.VehicleID, userID,
		).Scan(&vehicleNumber)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("%w: vehicle %q", ErrNotFound, *req.VehicleID)
		} else if err != nil {
			return nil, fmt.Errorf("lookup vehicle: %w", err)
		}
		rule.VehicleNumber = &vehicleNumber
	}

	var createdAt time.Time
	// pgx maps a nil *string to SQL NULL automatically.
	err = pool.QueryRow(ctx, `
		INSERT INTO alert_rules (id, user_id, geofence_id, vehicle_id, event_type)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING status, created_at`,
		rule.AlertID, userID, rule.GeofenceID, rule.VehicleID, rule.EventType,
	).Scan(&rule.Status, &createdAt)
	if err != nil {
		if isUniqueViolation(err) {
			return nil, fmt.Errorf("%w: an identical alert rule already exists", ErrConflict)
		}
		return nil, fmt.Errorf("insert alert rule: %w", err)
	}
	rule.CreatedAt = formatTime(createdAt)
	return rule, nil
}

// GetAlertRules lists alert rules with geofence/vehicle names, optionally
// filtered by geofence_id and/or vehicle_id.
func GetAlertRules(ctx context.Context, pool *pgxpool.Pool, userID, geofenceID, vehicleID string) ([]AlertRule, error) {
	rows, err := pool.Query(ctx, `
		SELECT ar.id, ar.geofence_id, g.name, ar.vehicle_id, v.vehicle_number,
		       ar.event_type, ar.status, ar.created_at
		FROM alert_rules ar
		JOIN geofences g ON g.id = ar.geofence_id
		LEFT JOIN vehicles v ON v.id = ar.vehicle_id
		WHERE ar.user_id = $1
		  AND ($2 = '' OR ar.geofence_id = $2)
		  AND ($3 = '' OR ar.vehicle_id = $3)
		ORDER BY ar.created_at DESC`,
		userID, geofenceID, vehicleID,
	)
	if err != nil {
		return nil, fmt.Errorf("query alert rules: %w", err)
	}
	defer rows.Close()

	rules := make([]AlertRule, 0)
	for rows.Next() {
		var r AlertRule
		var createdAt time.Time
		if err := rows.Scan(&r.AlertID, &r.GeofenceID, &r.GeofenceName, &r.VehicleID, &r.VehicleNumber,
			&r.EventType, &r.Status, &createdAt); err != nil {
			return nil, fmt.Errorf("scan alert rule: %w", err)
		}
		r.CreatedAt = formatTime(createdAt)
		rules = append(rules, r)
	}
	return rules, rows.Err()
}

// GetViolationsHistory returns matching violations (newest first) plus the
// total number of matches ignoring LIMIT.
func GetViolationsHistory(ctx context.Context, pool *pgxpool.Pool, userID string, filters ViolationFilters) ([]Violation, int, error) {
	if filters.StartDate != nil && filters.EndDate != nil && filters.StartDate.After(*filters.EndDate) {
		return nil, 0, newValidationError("start_date must be before end_date")
	}

	limit := filters.Limit
	if limit <= 0 {
		limit = DefaultViolationLimit
	}
	if limit > MaxViolationLimit {
		limit = MaxViolationLimit
	}

	// Build the WHERE clause dynamically, but ONLY with placeholders ($n) —
	// user input never gets concatenated into SQL text.
	conditions := []string{"v.user_id = $1"}
	args := []any{userID}
	addFilter := func(clause string, value any) { // a closure, just like a JS arrow function capturing outer variables
		args = append(args, value)
		conditions = append(conditions, fmt.Sprintf(clause, len(args)))
	}
	if filters.VehicleID != "" {
		addFilter("v.vehicle_id = $%d", filters.VehicleID)
	}
	if filters.GeofenceID != "" {
		addFilter("v.geofence_id = $%d", filters.GeofenceID)
	}
	if filters.StartDate != nil {
		addFilter("v.recorded_at >= $%d", *filters.StartDate)
	}
	if filters.EndDate != nil {
		addFilter("v.recorded_at <= $%d", *filters.EndDate)
	}
	where := strings.Join(conditions, " AND ")

	var total int
	if err := pool.QueryRow(ctx, "SELECT COUNT(*) FROM violations v WHERE "+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count violations: %w", err)
	}

	args = append(args, limit)
	query := `
		SELECT v.id, v.event_id, v.vehicle_id, veh.vehicle_number, v.geofence_id, g.name,
		       v.event_type, v.latitude, v.longitude, v.recorded_at
		FROM violations v
		JOIN vehicles veh ON veh.id = v.vehicle_id
		JOIN geofences g ON g.id = v.geofence_id
		WHERE ` + where + `
		ORDER BY v.recorded_at DESC
		LIMIT $` + strconv.Itoa(len(args))

	rows, err := pool.Query(ctx, query, args...)
	if err != nil {
		return nil, 0, fmt.Errorf("query violations: %w", err)
	}
	defer rows.Close()

	violations := make([]Violation, 0)
	for rows.Next() {
		var vi Violation
		var recordedAt time.Time
		if err := rows.Scan(&vi.ID, &vi.EventID, &vi.VehicleID, &vi.VehicleNumber, &vi.GeofenceID, &vi.GeofenceName,
			&vi.EventType, &vi.Latitude, &vi.Longitude, &recordedAt); err != nil {
			return nil, 0, fmt.Errorf("scan violation: %w", err)
		}
		vi.Timestamp = formatTime(recordedAt)
		violations = append(violations, vi)
	}
	return violations, total, rows.Err()
}
