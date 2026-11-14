package middleware

import (
	"net/http"
	"time"

	"geofencing-system/backend/internal/reqctx"
)

// RequestTimerMiddleware captures `start := time.Now()` at the very beginning
// of every HTTP request and stores it in the request context, so the views
// layer can compute `time_ns` for every response.
//
// Go middleware shape vs. Express:
//
//	Express: (req, res, next) => { req.start = Date.now(); next(); }
//	Go:      func(next http.Handler) http.Handler — you receive the NEXT handler
//	         and return a new handler that wraps it. Calling
//	         `next.ServeHTTP(w, r)` is the equivalent of `next()`.
//
// Mount this FIRST on the router so the measurement covers all other middleware.
func RequestTimerMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// r.WithContext returns a shallow copy of the request with the new
		// context; Go requests are treated as immutable instead of mutated.
		ctx := reqctx.WithStartTime(r.Context(), time.Now())
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}
