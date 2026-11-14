// Package config loads runtime settings from environment variables.
//
// Node.js analogy: this is the `config.ts` that reads `process.env.*` once at
// boot (after `dotenv.config()` in main) and exports a typed object.
package config

import (
	"fmt"
	"os"
	"strings"
)

// DefaultUserID is used only when Cognito is NOT configured and the auth
// bypass flag is enabled (local dev / automated curl evaluation).
const DefaultUserID = "default_user"

// Config is a struct — Go's equivalent of a TypeScript `interface` describing
// an object's shape, except it's a concrete type with fixed fields (no
// optional `?` properties; every field has a "zero value" like "" or false).
type Config struct {
	Port           string
	DatabaseURL    string
	AllowedOrigins []string // a slice ≈ a dynamically-sized TS array `string[]`

	AWSRegion         string
	CognitoUserPoolID string
	CognitoClientID   string

	// AuthBypassAllowDefault lets requests without a Bearer token fall back to
	// X-User-ID / "default_user", but ONLY while Cognito is unconfigured.
	AuthBypassAllowDefault bool
}

// Load reads environment variables and validates required settings.
//
// Go functions can return multiple values. `(*Config, error)` replaces the
// Node.js pattern of throwing: callers must check `if err != nil` explicitly
// instead of wrapping the call in `try / catch`.
func Load() (*Config, error) {
	dbURL := getEnv("DATABASE_URL", "")
	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL environment variable is required")
	}

	var allowedOrigins []string
	for _, origin := range strings.Split(getEnv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"), ",") {
		if trimmed := strings.TrimSpace(origin); trimmed != "" {
			allowedOrigins = append(allowedOrigins, trimmed) // append ≈ arr.push(), but returns the (possibly re-allocated) slice
		}
	}

	// `&Config{...}` creates the struct and returns a POINTER to it, so callers
	// share one instance instead of copying it (Go passes structs by value by
	// default; JS always passes objects by reference).
	return &Config{
		Port:                   getEnv("PORT", "8080"),
		DatabaseURL:            dbURL,
		AllowedOrigins:         allowedOrigins,
		AWSRegion:              getEnv("AWS_REGION", ""),
		CognitoUserPoolID:      getEnv("AWS_COGNITO_USER_POOL_ID", ""),
		CognitoClientID:        getEnv("AWS_COGNITO_CLIENT_ID", ""),
		AuthBypassAllowDefault: strings.EqualFold(getEnv("AUTH_BYPASS_ALLOW_DEFAULT", "false"), "true"),
	}, nil
}

// CognitoConfigured reports whether real (non-placeholder) Cognito settings
// are present. When true, every protected route enforces strict JWT checks.
//
// `(c *Config)` is a "method receiver": this is how Go attaches methods to a
// type, similar to a class method where `c` plays the role of `this`.
func (c *Config) CognitoConfigured() bool {
	return !isPlaceholder(c.AWSRegion) && !isPlaceholder(c.CognitoUserPoolID) && !isPlaceholder(c.CognitoClientID)
}

// isPlaceholder detects empty or template values such as "ap-south-1_xxxxxxxxx".
func isPlaceholder(v string) bool {
	lower := strings.ToLower(strings.TrimSpace(v))
	return lower == "" || strings.Contains(lower, "xxx") || strings.Contains(lower, "your")
}

// getEnv ≈ `process.env[key]?.trim() || fallback`.
func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}
