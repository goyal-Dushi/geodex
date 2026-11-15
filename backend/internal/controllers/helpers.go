// Package controllers is the "C" in MVC.
//
// A controller's job, for every endpoint, is always the same 4 steps:
//  1. PARSE   – read the JSON body / URL params / query string from the request.
//  2. IDENTIFY – read the logged-in user's ID that the auth middleware stored.
//  3. DELEGATE – call a function in `models` that validates input and talks to the DB.
//  4. RESPOND – turn the result (or error) into JSON via `views`.
//
// Controllers never contain SQL — that lives in `models`.
//
// This file holds two small helpers shared by every controller.
package controllers

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"

	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/views"
)

// maxBodyBytes caps request bodies at 1 MiB so a malicious client can't send
// a gigantic payload and exhaust server memory.
// `1 << 20` is a bit shift meaning 1 × 2²⁰ = 1,048,576 bytes.
const maxBodyBytes = 1 << 20

// decodeJSON reads the request body and fills the struct pointed to by `dst`.
//
// What it does, step by step:
//  1. Wraps the body in MaxBytesReader so reading more than 1 MiB fails.
//  2. Decodes the JSON into `dst` (field names matched via `json:"..."` tags).
//  3. Converts any decoding problem into a *models.ValidationError so the
//     caller can answer with 400 Bad Request.
//
// Why `dst any` must be a pointer: Go passes arguments by value (a copy). If we
// passed the struct itself, the decoder would fill the COPY and the caller
// would see nothing. Passing `&req` lets the decoder write into the original.
//
// Express comparison: `app.use(express.json({ limit: '1mb' }))` does this
// automatically and gives you `req.body`; in Go you call it explicitly.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	// Step 1: enforce the size limit.
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyBytes)

	// Step 2: parse JSON into dst.
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		// Step 3a: an empty body surfaces as io.EOF ("end of file").
		if errors.Is(err, io.EOF) {
			return &models.ValidationError{Message: "request body is required"}
		}
		// Step 3b: malformed JSON, wrong types (e.g. "latitude": "abc"), too large, etc.
		return &models.ValidationError{Message: "invalid JSON payload: " + err.Error()}
	}
	return nil // nil error = success (Go's version of "no exception was thrown")
}

// respondModelError translates an error returned by the models layer into the
// correct HTTP status code and writes it as JSON.
//
// Mapping:
//
//	*models.ValidationError → 400 Bad Request   (client sent bad input)
//	models.ErrNotFound      → 404 Not Found     (e.g. unknown vehicle_id)
//	models.ErrConflict      → 409 Conflict      (e.g. duplicate vehicle_number)
//	anything else           → 500 Internal Server Error (bug / DB outage)
//
// Express comparison: this is like a central error-handling middleware
// `(err, req, res, next) => {...}`, except Go has no exceptions, so each
// handler calls it explicitly right after `if err != nil`.
func respondModelError(w http.ResponseWriter, r *http.Request, err error) {
	var vErr *models.ValidationError
	switch {
	// errors.As checks "is this error (or anything it wraps) a *ValidationError?"
	// and, if so, stores it in vErr — similar to `if (err instanceof ValidationError)`.
	case errors.As(err, &vErr):
		views.WriteError(w, r, http.StatusBadRequest, vErr.Message)

	// errors.Is compares against a specific sentinel value, even through
	// wrapping done with fmt.Errorf("...: %w", ErrNotFound).
	case errors.Is(err, models.ErrNotFound):
		views.WriteError(w, r, http.StatusNotFound, err.Error())

	case errors.Is(err, models.ErrConflict):
		views.WriteError(w, r, http.StatusConflict, err.Error())

	default:
		// Unexpected failure: log full details for developers, but send the
		// client a generic message so we never leak SQL or internal details.
		log.Printf("internal error on %s %s: %v", r.Method, r.URL.Path, err)
		views.WriteError(w, r, http.StatusInternalServerError, "internal server error")
	}
}

// respondCodedModelError maps model errors to HTTP status codes with an explicit "code"
// attribute in the response envelope, matching the contract for missing mutation endpoints in MISSING_API.md.
// Node.js comparison: Express error middleware formatting { status: "error", code: "NOT_FOUND", error: ... }.
func respondCodedModelError(w http.ResponseWriter, r *http.Request, err error) {
	var vErr *models.ValidationError
	switch {
	case errors.As(err, &vErr):
		code := vErr.Code
		if code == "" {
			code = "VALIDATION_ERROR"
		}
		views.WriteErrorWithCode(w, r, http.StatusBadRequest, code, vErr.Message)

	case errors.Is(err, models.ErrNotFound):
		views.WriteErrorWithCode(w, r, http.StatusNotFound, "NOT_FOUND", err.Error())

	case errors.Is(err, models.ErrConflict):
		views.WriteErrorWithCode(w, r, http.StatusConflict, "CONFLICT", err.Error())

	default:
		log.Printf("internal error on %s %s: %v", r.Method, r.URL.Path, err)
		views.WriteErrorWithCode(w, r, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
	}
}
