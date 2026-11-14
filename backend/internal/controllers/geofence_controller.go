package controllers

import (
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
)

// GeofenceController handles the /geofences endpoints.
//
// A geofence is a virtual boundary (polygon) drawn on a map, e.g. a
// "Downtown Delivery Zone". Vehicles are later checked against these polygons.
type GeofenceController struct {
	// pool is the shared database connection pool. It's a pointer (`*`) so all
	// controllers share ONE pool instead of each getting a copy.
	pool *pgxpool.Pool
}

// NewGeofenceController builds a GeofenceController (constructor function).
func NewGeofenceController(pool *pgxpool.Pool) *GeofenceController {
	return &GeofenceController{pool: pool}
}

// CreateGeofence handles POST /geofences → 201 Created.
//
// Example request body (coordinates are [latitude, longitude] and the polygon
// must be closed, i.e. the first point is repeated at the end):
//
//	{
//	  "name": "Downtown Delivery Zone",
//	  "description": "Main delivery area",
//	  "category": "delivery_zone",
//	  "coordinates": [[37.77,-122.42],[37.78,-122.42],[37.78,-122.41],[37.77,-122.41],[37.77,-122.42]]
//	}
//
// Example response: {"id":"geo_1a2b3c4d","name":"...","status":"active",...,"time_ns":"..."}
func (c *GeofenceController) CreateGeofence(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): decode the JSON body into a typed struct.
	// `var req T` declares a variable with T's "zero value" (empty strings, nil slices).
	var req models.CreateGeofenceRequest
	if err := decodeJSON(w, r, &req); err != nil {
		respondModelError(w, r, err) // malformed JSON → 400
		return
	}

	// Step 2 (IDENTIFY): get the logged-in user's ID (the Cognito `sub`), which
	// the VerifyToken middleware stored in the request context.
	// Express equivalent: `const userID = req.user.sub`.
	userID := middleware.GetUserID(r)

	// Step 3 (DELEGATE): the model validates the polygon and inserts it.
	geofence, err := models.CreateGeofence(r.Context(), c.pool, userID, req)
	if err != nil {
		respondModelError(w, r, err) // 400 for invalid polygon, 500 for DB failures
		return
	}

	// Step 4 (RESPOND): 201 Created with the stored geofence.
	views.WriteJSON(w, r, http.StatusCreated, map[string]any{
		"id":          geofence.ID,
		"name":        geofence.Name,
		"description": geofence.Description,
		"category":    geofence.Category,
		"coordinates": geofence.Coordinates,
		"status":      geofence.Status,
		"created_at":  geofence.CreatedAt,
	})
}

// GetGeofences handles GET /geofences → 200 OK.
//
// Optional query parameter: ?category=delivery_zone (filters the list).
// Example response: {"geofences":[{...},{...}],"count":2,"time_ns":"..."}
func (c *GeofenceController) GetGeofences(w http.ResponseWriter, r *http.Request) {
	// Step 1 (PARSE): read the optional filter. Express: `req.query.category`.
	// Get returns "" if the parameter is absent, meaning "no filter".
	category := strings.TrimSpace(r.URL.Query().Get("category"))

	// Steps 2 + 3 (IDENTIFY + DELEGATE): fetch only THIS user's geofences.
	geofences, err := models.GetGeofences(r.Context(), c.pool, middleware.GetUserID(r), category)
	if err != nil {
		respondModelError(w, r, err) // unknown category → 400
		return
	}

	// Step 4 (RESPOND).
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"geofences": geofences,
		"count":     len(geofences), // len() ≈ `.length`
	})
}

// UpdateGeofence handles PUT /geofences/{id} → 200 OK.
//
// Updates a geofence's polygon vertices, category, or status.
// Node.js comparison:
//
//	app.put('/geofences/:id', async (req, res) => {
//	  const id = req.params.id;
//	  const userId = req.user.sub;
//	  const updated = await updateGeofence(userId, id, req.body);
//	  res.json({ status: 'success', data: updated });
//	});
func (c *GeofenceController) UpdateGeofence(w http.ResponseWriter, r *http.Request) {
	// Step 1: extract path parameter {id} (Express: req.params.id)
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		views.WriteErrorWithCode(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "geofence id is required")
		return
	}

	// Step 2: decode JSON body
	var req models.UpdateGeofenceRequest
	if err := decodeJSON(w, r, &req); err != nil {
		respondCodedModelError(w, r, err)
		return
	}

	// Step 3: extract authenticated user from context (Express: req.user.sub)
	userID := middleware.GetUserID(r)

	// Step 4: delegate mutation to model layer
	geofence, err := models.UpdateGeofence(r.Context(), c.pool, userID, id, req)
	if err != nil {
		respondCodedModelError(w, r, err)
		return
	}

	// Step 5: respond with standard success envelope
	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"status": "success",
		"data":   geofence,
	})
}

// DeleteGeofence handles DELETE /geofences/{id} → 200 OK.
//
// Atomically cleans up dependent rules and history, then deletes the geofence.
// Node.js comparison:
//
//	app.delete('/geofences/:id', async (req, res) => {
//	  await deleteGeofence(req.user.sub, req.params.id);
//	  res.json({ status: 'success', data: { id: req.params.id, deleted: true } });
//	});
func (c *GeofenceController) DeleteGeofence(w http.ResponseWriter, r *http.Request) {
	id := strings.TrimSpace(chi.URLParam(r, "id"))
	if id == "" {
		views.WriteErrorWithCode(w, r, http.StatusBadRequest, "VALIDATION_ERROR", "geofence id is required")
		return
	}

	userID := middleware.GetUserID(r)

	if err := models.DeleteGeofence(r.Context(), c.pool, userID, id); err != nil {
		respondCodedModelError(w, r, err)
		return
	}

	views.WriteJSON(w, r, http.StatusOK, map[string]any{
		"status": "success",
		"data": map[string]any{
			"id":      id,
			"deleted": true,
		},
	})
}
