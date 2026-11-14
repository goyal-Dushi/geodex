// Package reqctx holds the typed context keys shared by middleware and views.
//
// Why a separate package?
// Go forbids import cycles at compile time (Node.js tolerates circular
// `require`s, though they often yield half-initialised modules). `middleware`
// needs `views` (to write 401 errors) and `views` needs the request start time
// that `middleware` stores. Moving the shared keys into this tiny leaf package
// breaks the cycle: middleware -> views -> reqctx and middleware -> reqctx.
package reqctx

import (
	"context"
	"time"
)

// contextKey is an unexported type, so no other package can create a colliding
// key. In Express you'd just do `req.startTime = Date.now()` and hope nobody
// else uses the same property name; Go's context uses typed keys instead.
type contextKey int

const (
	startTimeKey contextKey = iota // iota is Go's auto-incrementing enum counter (0, 1, ...)
	userIDKey
)

// WithStartTime returns a NEW context carrying the request start time.
// Contexts are immutable: like `{...req, startTime}` rather than mutating `req`.
func WithStartTime(ctx context.Context, start time.Time) context.Context {
	return context.WithValue(ctx, startTimeKey, start)
}

// StartTime reads the request start time. The second return value (`ok`) is
// Go's "comma ok" idiom — like checking `value !== undefined` in TypeScript.
func StartTime(ctx context.Context) (time.Time, bool) {
	start, ok := ctx.Value(startTimeKey).(time.Time) // type assertion ≈ `as Date`, but checked at runtime
	return start, ok
}

// WithUserID stores the authenticated user ID (Cognito `sub`) in the context.
func WithUserID(ctx context.Context, userID string) context.Context {
	return context.WithValue(ctx, userIDKey, userID)
}

// UserID reads the authenticated user ID, returning "" when absent.
func UserID(ctx context.Context) string {
	userID, _ := ctx.Value(userIDKey).(string) // `_` discards the "ok" boolean
	return userID
}
