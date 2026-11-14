package controllers

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
)

// SystemController serves the two PUBLIC diagnostic endpoints used to check
// that the server and database are alive. No login is required for these.
type SystemController struct {
	model *models.SystemModel // the model that knows how to ping the DB
}

// NewSystemController is a constructor function. Go has no `class` or
// `constructor` keyword, so by convention we write `NewXxx` functions that
// build the struct and return a pointer to it.
// TS equivalent: `new SystemController(model)`.
func NewSystemController(model *models.SystemModel) *SystemController {
	return &SystemController{model: model}
}

// HealthCheck handles GET /api/health.
//
// Purpose: lets load balancers, Docker, or a developer confirm the API is up
// AND can reach Neon DB with PostGIS enabled.
//
// Example response (200):
//
//	{"status":"ok","database":"connected","postgis_version":"3.5 ...","timestamp":"...","time_ns":"81234"}
//
// Every Go HTTP handler has the signature `(w http.ResponseWriter, r *http.Request)`:
// `r` is the incoming request (Express `req`), `w` is how we write the reply (Express `res`).
func (c *SystemController) HealthCheck(w http.ResponseWriter, r *http.Request) {
	// Step 1: ask the model to ping the DB and read the PostGIS version.
	// r.Context() is passed so the DB call is cancelled if the client disconnects.
	postgisVersion, err := c.model.CheckDatabase(r.Context())
	if err != nil {
		// DB unreachable → 503 Service Unavailable.
		views.WriteError(w, r, http.StatusServiceUnavailable, err.Error())
		return // IMPORTANT: Go doesn't stop automatically after writing a response; `return` ends the handler.
	}

	// Step 2: everything is fine → 200 OK with diagnostic details.
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"status":          "ok",
		"database":        "connected",
		"postgis_version": postgisVersion,
		"timestamp":       time.Now().UTC().Format(time.RFC3339Nano),
	})
}

// Ping handles POST /api/ping.
//
// Purpose: an end-to-end "echo" test. The client sends an optional JSON body
// like {"message":"hi","client":"web"} and the server echoes it back along
// with DB status — proving JSON parsing, the DB, and JSON responses all work.
func (c *SystemController) Ping(w http.ResponseWriter, r *http.Request) {
	// Step 1: decode the OPTIONAL body. Unlike other endpoints, an empty body
	// is allowed here, so we treat io.EOF (no body) as "not an error".
	var req models.PingRequest
	if r.Body != nil {
		if err := json.NewDecoder(io.LimitReader(r.Body, maxBodyBytes)).Decode(&req); err != nil && !errors.Is(err, io.EOF) {
			views.WriteError(w, r, http.StatusBadRequest, "invalid JSON payload")
			return
		}
	}

	// Step 2: default the message if none was sent.
	msg := strings.TrimSpace(req.Message)
	if msg == "" {
		msg = "Hello from client"
	}

	// Step 3: verify the database is reachable.
	postgisVersion, err := c.model.CheckDatabase(r.Context())
	if err != nil {
		views.WriteError(w, r, http.StatusServiceUnavailable, err.Error())
		return
	}

	// Step 4: echo everything back.
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"pong":             "Hello, World! Go + PostGIS backend is operational.",
		"received_message": msg,
		"client":           strings.TrimSpace(req.Client),
		"database":         "connected",
		"postgis_version":  postgisVersion,
		"server_time":      time.Now().UTC().Format(time.RFC3339Nano),
	})
}
