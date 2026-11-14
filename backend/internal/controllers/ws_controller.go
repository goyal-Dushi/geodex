package controllers

import (
	"log"
	"net/http"

	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/views"
	"geofencing-system/backend/internal/ws"
)

// WebSocketController handles GET /ws/alerts — the endpoint browsers connect
// to (with `new WebSocket("ws://host/ws/alerts?token=...")`) to receive
// real-time entry/exit alerts without polling.
type WebSocketController struct {
	hub  *ws.Hub                           // keeps track of connected browsers
	auth *middleware.CognitoAuthMiddleware // verifies the ?token= query parameter
}

// NewWebSocketController builds a WebSocketController (constructor function).
func NewWebSocketController(hub *ws.Hub, auth *middleware.CognitoAuthMiddleware) *WebSocketController {
	return &WebSocketController{hub: hub, auth: auth}
}

// HandleAlerts authenticates the caller and then "upgrades" the HTTP request
// into a long-lived WebSocket connection.
//
// Why the token is in the URL: the browser WebSocket API cannot send custom
// headers like `Authorization`, so the frontend appends `?token=<access_token>`.
// (`?user_id=` is only accepted in local bypass mode, never with real Cognito.)
func (c *WebSocketController) HandleAlerts(w http.ResponseWriter, r *http.Request) {
	// Step 1: work out WHO is connecting. This happens BEFORE the upgrade so a
	// bad token gets a normal JSON 401 response instead of a broken socket.
	userID, err := c.auth.ResolveWebSocketUser(r)
	if err != nil {
		log.Printf("ws: rejected connection: %v", err)
		views.WriteError(w, r, http.StatusUnauthorized, "Invalid or expired Cognito access token")
		return
	}

	// Step 2: hand the connection to the hub, which upgrades it and will
	// deliver only this user's alerts to it from now on.
	c.hub.ServeWS(w, r, userID)
}
