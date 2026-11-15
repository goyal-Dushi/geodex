// Package views renders every HTTP response. All handlers MUST respond through
// WriteJSON / WriteError so the mandatory `time_ns` field is always injected.
//
// Node.js analogy: a tiny `res.json()` wrapper used by every Express route.
package views

import (
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"geofencing-system/backend/internal/reqctx"
)

// WriteJSON injects `time_ns` (nanoseconds since the request started, as a
// base-10 STRING) into `data`, then encodes it as the JSON response body.
//
// `map[string]any` ≈ TypeScript `Record<string, unknown>`. Values may be any
// type, including structs — `encoding/json` uses their `json:"..."` tags.
func WriteJSON(w http.ResponseWriter, r *http.Request, statusCode int, data map[string]any) {
	if data == nil {
		data = map[string]any{} // writing to a nil map panics in Go, so initialise it
	}

	elapsedNs := "0"
	if start, ok := reqctx.StartTime(r.Context()); ok {
		elapsedNs = strconv.FormatInt(time.Since(start).Nanoseconds(), 10)
	}
	data["time_ns"] = elapsedNs

	// Headers must be set BEFORE WriteHeader — same rule as Node's
	// `res.setHeader()` before `res.writeHead()`.
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(statusCode)
	if err := json.NewEncoder(w).Encode(data); err != nil {
		// Headers are already sent, so all we can do is log.
		log.Printf("views: failed to encode JSON response: %v", err)
	}
}

// WriteError renders `{"error": message, "status": "error", "time_ns": "..."}`.
func WriteError(w http.ResponseWriter, r *http.Request, statusCode int, message string) {
	WriteJSON(w, r, statusCode, map[string]any{
		"error":  message,
		"status": "error",
	})
}

// WriteErrorWithCode renders `{"error": message, "status": "error", "code": code, "time_ns": "..."}`.
// Node.js comparison: res.status(statusCode).json({ status: "error", error: message, code, time_ns: "..." }).
func WriteErrorWithCode(w http.ResponseWriter, r *http.Request, statusCode int, code string, message string) {
	resp := map[string]any{
		"error":  message,
		"status": "error",
	}
	if code != "" {
		resp["code"] = code
	}
	WriteJSON(w, r, statusCode, resp)
}
