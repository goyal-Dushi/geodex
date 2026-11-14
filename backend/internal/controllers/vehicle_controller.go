package controllers

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
	"geofencing-system/backend/internal/ws"
)

// VehicleController handles vehicle registration and live GPS updates.
type VehicleController struct {
	pool *pgxpool.Pool // shared DB connection pool
	hub  *ws.Hub       // WebSocket hub used to push real-time alerts to browsers
}

// NewVehicleController builds a VehicleController (constructor function).
func NewVehicleController(pool *pgxpool.Pool, hub *ws.Hub) *VehicleController {
	return &VehicleController{pool: pool, hub: hub}
}

// CreateVehicle handles POST /vehicles → 201 Created.
//
// Example request body:
//
//	{"vehicle_number":"KA-01-AB-1234","driver_name":"John Doe","vehicle_type":"truck","phone":"+1-555-0123"}
//
// Returns 409 Conflict if this user already registered the same vehicle_number.
func (c *VehicleController) CreateVehicle(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): decode the JSON body.
	var req models.CreateVehicleRequest
	if err := decodeJSON(w, r, &req); err != nil {
		respondModelError(w, r, err)
		return
	}

	// Steps 2 + 3 (IDENTIFY + DELEGATE): validate and insert for the logged-in user.
	vehicle, err := models.CreateVehicle(r.Context(), c.pool, middleware.GetUserID(r), req)
	if err != nil {
		respondModelError(w, r, err) // 400 invalid input, 409 duplicate, 500 DB error
		return
	}

	// Step 4 (RESPOND): 201 Created with the new vehicle.
	views.WriteJSON(w, r, http.StatusCreated, map[string]any{
		"id":             vehicle.ID,
		"vehicle_number": vehicle.VehicleNumber,
		"driver_name":    vehicle.DriverName,
		"vehicle_type":   vehicle.VehicleType,
		"phone":          vehicle.Phone,
		"status":         vehicle.Status,
		"created_at":     vehicle.CreatedAt,
	})
}

// GetVehicles handles GET /vehicles → 200 OK.
// Returns every vehicle owned by the logged-in user, including its last known position.
func (c *VehicleController) GetVehicles(w http.ResponseWriter, r *http.Request) {
	// Steps 2 + 3: no input to parse, just load this user's vehicles.
	vehicles, err := models.GetVehicles(r.Context(), c.pool, middleware.GetUserID(r))
	if err != nil {
		respondModelError(w, r, err)
		return
	}

	// Step 4 (RESPOND).
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"vehicles": vehicles,
		"count":    len(vehicles),
	})
}

// UpdateVehicleLocation handles POST /vehicles/location → 200 OK.
//
// This is the heart of the system. A vehicle (or the simulator) reports its
// GPS position; the model then:
//   - saves the position,
//   - works out which geofences the vehicle just ENTERED or EXITED,
//   - logs those events as violations,
//   - returns the alerts that should be pushed to the dashboard.
//
// Example request body:
//
//	{"vehicle_id":"veh_1a2b3c4d","latitude":37.775,"longitude":-122.4195,"timestamp":"2025-09-25T10:30:00Z"}
//
// After responding, matching alerts are pushed over WebSocket in the background.
func (c *VehicleController) UpdateVehicleLocation(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE).
	var req models.LocationUpdateRequest
	if err := decodeJSON(w, r, &req); err != nil {
		respondModelError(w, r, err)
		return
	}

	// Step 2 (IDENTIFY).
	userID := middleware.GetUserID(r)

	// Step 3 (DELEGATE): run the spatial engine inside one DB transaction.
	// Go functions can return several values: here the HTTP result, the list
	// of alerts to broadcast, and an error.
	result, alerts, err := models.ProcessVehicleLocationUpdate(r.Context(), c.pool, userID, req)
	if err != nil {
		respondModelError(w, r, err) // 400 bad coords, 404 unknown vehicle, 500 DB error
		return
	}

	// Step 3b: push alerts to connected dashboards WITHOUT making the HTTP
	// client wait. `go func() {...}()` launches a goroutine — a lightweight
	// background task, similar to `setImmediate(() => emitter.emit(...))` in
	// Node, except it may truly run in parallel on another CPU core.
	// userID and alerts are passed as arguments so the goroutine gets its own
	// copies rather than sharing variables with this (soon finished) handler.
	if len(alerts) > 0 {
		go func(userID string, alerts []models.AlertEvent) {
			for _, alert := range alerts { // `for _, x := range list` ≈ `for (const x of list)`
				c.hub.Broadcast(userID, alert)
			}
		}(userID, alerts)
	}

	// Step 4 (RESPOND): current geofences + any entry/exit events detected.
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"vehicle_id":        result.VehicleID,
		"location_updated":  result.LocationUpdated,
		"timestamp":         result.Timestamp,
		"current_geofences": result.CurrentGeofences,
		"events":            result.Events,
		"alerts_triggered":  len(alerts),
	})
}

// GetVehicleLocation handles GET /vehicles/location/{vehicle_id} → 200 OK.
//
// Returns the vehicle's last reported position and the geofences it is
// currently inside. `current_location` is null if no update was ever sent.
func (c *VehicleController) GetVehicleLocation(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): read the {vehicle_id} segment from the URL path.
	// Express equivalent: `req.params.vehicle_id` for route `/vehicles/location/:vehicle_id`.
	vehicleID := strings.TrimSpace(chi.URLParam(r, "vehicle_id"))

	// Steps 2 + 3: load the status, scoped to the logged-in user.
	status, err := models.GetVehicleLocationStatus(r.Context(), c.pool, middleware.GetUserID(r), vehicleID)
	if err != nil {
		respondModelError(w, r, err) // 404 if the vehicle doesn't exist / isn't yours
		return
	}

	// Step 4 (RESPOND).
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"vehicle_id":        status.VehicleID,
		"vehicle_number":    status.VehicleNumber,
		"current_location":  status.CurrentLocation,
		"current_geofences": status.CurrentGeofences,
	})
}
