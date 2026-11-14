package controllers

import (
	"net/http"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
)

// ViolationController exposes the history of geofence entry/exit events.
// A "violation" row is written every time a vehicle crosses a geofence
// boundary (see models.ProcessVehicleLocationUpdate).
type ViolationController struct {
	pool *pgxpool.Pool // shared DB connection pool
}

// NewViolationController builds a ViolationController (constructor function).
func NewViolationController(pool *pgxpool.Pool) *ViolationController {
	return &ViolationController{pool: pool}
}

// GetViolationsHistory handles GET /violations/history → 200 OK.
//
// All query parameters are optional:
//
//	vehicle_id  – only events for this vehicle
//	geofence_id – only events for this geofence
//	start_date  – events at/after this time  (RFC3339 or YYYY-MM-DD)
//	end_date    – events at/before this time (RFC3339 or YYYY-MM-DD = whole day)
//	limit       – max rows to return (default 50, capped at 500)
//
// Example: /violations/history?vehicle_id=veh_1a2b3c4d&start_date=2025-09-01&limit=20
// Response: {"violations":[...],"total_count":134,"time_ns":"..."}
// (total_count is the number of matches BEFORE the limit is applied — handy for pagination UIs.)
func (c *ViolationController) GetViolationsHistory(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): collect the simple string filters.
	q := r.URL.Query()
	filters := models.ViolationFilters{
		VehicleID:  strings.TrimSpace(q.Get("vehicle_id")),
		GeofenceID: strings.TrimSpace(q.Get("geofence_id")),
	}

	// Step 1b: parse start_date into a time.Time. We store a POINTER (&t) in
	// the filters so "not provided" (nil) is distinguishable from a real date.
	// Note `if x := ...; cond {}` — Go lets you declare a variable scoped to the if-block.
	if raw := strings.TrimSpace(q.Get("start_date")); raw != "" {
		t, err := models.ParseFlexibleTime(raw, false)
		if err != nil {
			respondModelError(w, r, err) // bad date format → 400
			return
		}
		filters.StartDate = &t
	}

	// Step 1c: parse end_date. `true` = a plain date means "until the END of that day".
	if raw := strings.TrimSpace(q.Get("end_date")); raw != "" {
		t, err := models.ParseFlexibleTime(raw, true)
		if err != nil {
			respondModelError(w, r, err)
			return
		}
		filters.EndDate = &t
	}

	// Step 1d: parse limit. strconv.Atoi ≈ parseInt, but returns an error
	// instead of NaN when the text isn't a number.
	if raw := strings.TrimSpace(q.Get("limit")); raw != "" {
		limit, err := strconv.Atoi(raw)
		if err != nil || limit < 1 {
			views.WriteError(w, r, http.StatusBadRequest, "limit must be a positive integer")
			return
		}
		filters.Limit = limit // the model caps it at 500
	}

	// Steps 2 + 3 (IDENTIFY + DELEGATE): run the filtered query for this user.
	violations, total, err := models.GetViolationsHistory(r.Context(), c.pool, middleware.GetUserID(r), filters)
	if err != nil {
		respondModelError(w, r, err)
		return
	}

	// Step 4 (RESPOND).
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"violations":  violations,
		"total_count": total,
	})
}
