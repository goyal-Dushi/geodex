// Package routes is the single place where URLs are mapped to controllers.
package routes

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"

	"geofencing-system/backend/internal/config"
	"geofencing-system/backend/internal/controllers"
	"geofencing-system/backend/internal/middleware"
)

// Controllers groups every controller the router needs (a plain struct used
// like a TypeScript options object, so NewRouter's signature stays short).
type Controllers struct {
	System    *controllers.SystemController
	Geofence  *controllers.GeofenceController
	Vehicle   *controllers.VehicleController
	Alert     *controllers.AlertController
	Violation *controllers.ViolationController
	WebSocket *controllers.WebSocketController
}

// NewRouter builds the Chi router. Chi's `r.Use(mw)` ≈ Express `app.use(mw)`,
// and `r.Group(fn)` ≈ an `express.Router()` with its own middleware stack.
func NewRouter(cfg *config.Config, auth *middleware.CognitoAuthMiddleware, c Controllers) http.Handler {
	r := chi.NewRouter()

	// Global middleware, in order. The timer goes FIRST so `time_ns` covers everything.
	r.Use(middleware.RequestTimerMiddleware)
	r.Use(chiMiddleware.RequestID)
	r.Use(chiMiddleware.RealIP)
	r.Use(chiMiddleware.Logger)
	r.Use(chiMiddleware.Recoverer) // ≈ an Express error handler that turns panics into 500s
	r.Use(middleware.CORS(cfg.AllowedOrigins))

	// ---- Public routes (no JWT) ----
	r.Get("/api/health", c.System.HealthCheck)
	r.Post("/api/ping", c.System.Ping)
	r.Get("/ws/alerts", c.WebSocket.HandleAlerts) // authenticates ?token= itself

	// ---- Protected routes (Cognito Bearer token required) ----
	r.Group(func(r chi.Router) {
		r.Use(auth.VerifyToken)

		r.Post("/geofences", c.Geofence.CreateGeofence)
		r.Get("/geofences", c.Geofence.GetGeofences)
		r.Put("/geofences/{id}", c.Geofence.UpdateGeofence)
		r.Delete("/geofences/{id}", c.Geofence.DeleteGeofence)

		r.Post("/vehicles", c.Vehicle.CreateVehicle)
		r.Get("/vehicles", c.Vehicle.GetVehicles)
		r.Post("/vehicles/location", c.Vehicle.UpdateVehicleLocation)
		r.Get("/vehicles/location/{vehicle_id}", c.Vehicle.GetVehicleLocation) // {vehicle_id} ≈ Express `:vehicle_id`

		r.Post("/alerts/configure", c.Alert.ConfigureAlert)
		r.Get("/alerts", c.Alert.GetAlerts)
		r.Put("/alerts/{id}", c.Alert.UpdateAlertRule)
		r.Delete("/alerts/{id}", c.Alert.DeleteAlertRule)

		r.Get("/violations/history", c.Violation.GetViolationsHistory)
	})

	return r
}
