package controllers

import (
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"

	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
)

// AlertController manages alert RULES — user preferences that say
// "notify me when vehicle X (or any vehicle) enters/exits geofence Y".
// The rules are evaluated later, during POST /vehicles/location.
type AlertController struct {
	pool *pgxpool.Pool // shared DB connection pool
}

// NewAlertController builds an AlertController (constructor function).
func NewAlertController(pool *pgxpool.Pool) *AlertController {
	return &AlertController{pool: pool}
}

// ConfigureAlert handles POST /alerts/configure → 201 Created.
//
// Example request body (omit vehicle_id, or send null, for "all my vehicles"):
//
//	{"geofence_id":"geo_1a2b3c4d","vehicle_id":"veh_1a2b3c4d","event_type":"entry"}
//
// event_type must be "entry", "exit", or "both".
// Returns 404 if the geofence/vehicle doesn't exist, 409 if the identical rule exists.
func (c *AlertController) ConfigureAlert(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE).
	var req models.ConfigureAlertRequest
	if err := decodeJSON(w, r, &req); err != nil {
		respondModelError(w, r, err)
		return
	}

	// Steps 2 + 3 (IDENTIFY + DELEGATE): validate and save the rule.
	rule, err := models.ConfigureAlertRule(r.Context(), c.pool, middleware.GetUserID(r), req)
	if err != nil {
		respondModelError(w, r, err)
		return
	}

	// Step 4 (RESPOND): 201 Created with the saved rule.
	views.WriteJSON(w, r, http.StatusCreated, map[string]any{
		"alert_id":       rule.AlertID,
		"geofence_id":    rule.GeofenceID,
		"geofence_name":  rule.GeofenceName,
		"vehicle_id":     rule.VehicleID, // nil pointer → JSON null (global rule for all vehicles)
		"vehicle_number": rule.VehicleNumber,
		"event_type":     rule.EventType,
		"status":         rule.Status,
		"created_at":     rule.CreatedAt,
	})
}

// GetAlerts handles GET /alerts → 200 OK.
//
// Optional query filters: ?geofence_id=geo_...&vehicle_id=veh_...
// Each returned rule includes the human-readable geofence_name and vehicle_number.
func (c *AlertController) GetAlerts(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): read optional filters ("" means "don't filter").
	q := r.URL.Query()
	geofenceID := strings.TrimSpace(q.Get("geofence_id"))
	vehicleID := strings.TrimSpace(q.Get("vehicle_id"))

	// Steps 2 + 3: load matching rules for the logged-in user.
	rules, err := models.GetAlertRules(r.Context(), c.pool, middleware.GetUserID(r), geofenceID, vehicleID)
	if err != nil {
		respondModelError(w, r, err)
		return
	}

	// Step 4 (RESPOND).
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"alerts": rules,
		"count":  len(rules),
	})
}
