package middleware

import (
	"net/http"

	"github.com/go-chi/cors"
)

// CORS returns a Chi-compatible CORS middleware — the Go counterpart of the
// `cors` npm package: `app.use(cors({ origin: [...], credentials: true }))`.
//
// `[]string{...}` is a slice literal, i.e. a TypeScript `string[]` value.
func CORS(allowedOrigins []string) func(http.Handler) http.Handler {
	return cors.Handler(cors.Options{
		AllowedOrigins:   allowedOrigins,
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-User-ID"},
		AllowCredentials: false,
		MaxAge:           300, // seconds browsers may cache the preflight response
	})
}
