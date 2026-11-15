// Package models owns domain structs, DTOs, validation, and ALL SQL/PostGIS
// queries. It must never import net/http — controllers translate model errors
// into HTTP status codes.
package models

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgconn"
)

// Sentinel errors — Go's answer to custom Error subclasses. Instead of
// `catch (e) { if (e instanceof NotFoundError) ... }`, controllers call
// `errors.Is(err, models.ErrNotFound)`, which also sees through wrapped errors.
var (
	ErrNotFound = errors.New("not found")
	ErrConflict = errors.New("conflict")
)

// ValidationError carries a user-facing message for 400 Bad Request responses.
// It can optionally hold an error code (e.g. "UNCLOSED_POLYGON", "VALIDATION_ERROR").
// Controllers detect it with `errors.As(err, &vErr)` (≈ `instanceof` + cast).
type ValidationError struct {
	Message string
	Code    string
}

// Error makes *ValidationError satisfy Go's built-in `error` interface.
// Go interfaces are implemented implicitly: any type with an `Error() string`
// method IS an error — no `implements` keyword needed.
func (e *ValidationError) Error() string { return e.Message }

// newValidationError is a small constructor (Go has no `new Class()` constructors).
func newValidationError(format string, args ...any) error {
	return &ValidationError{Message: fmt.Sprintf(format, args...)}
}

// newCodedValidationError attaches a specific error code (like "UNCLOSED_POLYGON") to the validation error.
func newCodedValidationError(code string, format string, args ...any) error {
	return &ValidationError{
		Message: fmt.Sprintf(format, args...),
		Code:    code,
	}
}

// isUniqueViolation reports whether err is a Postgres unique-constraint error (SQLSTATE 23505).
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

// newID builds short prefixed IDs such as "geo_1a2b3c4d".
func newID(prefix string) string {
	return prefix + uuid.NewString()[:8]
}

// formatTime renders timestamps as RFC 3339 UTC with nanosecond precision.
func formatTime(t time.Time) string {
	return t.UTC().Format(time.RFC3339Nano)
}

// ParseFlexibleTime accepts RFC 3339 timestamps ("2025-09-25T10:30:00Z") or
// plain dates ("2025-09-25"). `endOfDay` turns a plain date into 23:59:59.999…
// so `end_date=2025-09-25` includes that whole day.
func ParseFlexibleTime(value string, endOfDay bool) (time.Time, error) {
	value = strings.TrimSpace(value)
	if t, err := time.Parse(time.RFC3339Nano, value); err == nil {
		return t.UTC(), nil
	}
	if t, err := time.Parse("2006-01-02", value); err == nil { // Go layouts use the reference date Jan 2 2006
		if endOfDay {
			t = t.Add(24*time.Hour - time.Nanosecond)
		}
		return t.UTC(), nil
	}
	return time.Time{}, newValidationError("invalid timestamp %q: use RFC3339 (e.g. 2025-09-25T10:30:00Z) or YYYY-MM-DD", value)
}
