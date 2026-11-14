package middleware

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/MicahParks/keyfunc/v3"
	"github.com/golang-jwt/jwt/v5"

	"geofencing-system/backend/internal/config"
	"geofencing-system/backend/internal/reqctx"
	"geofencing-system/backend/internal/views"
)

// ---------------------------------------------------------------------------
// AWS Cognito RS256 JWT verification
//
// Node.js equivalent:
//
//	import { CognitoJwtVerifier } from "aws-jwt-verify";
//	const verifier = CognitoJwtVerifier.create({ userPoolId, tokenUse: "access", clientId });
//	const payload = await verifier.verify(token);
//
// or, lower level, `jsonwebtoken.verify(token, getKeyFromJwks, { algorithms: ["RS256"], issuer })`
// with `jwks-rsa`. Here:
//   - `keyfunc` plays the role of `jwks-rsa`: downloads Cognito's public keys
//     (JWKS), caches them, and refreshes in a background goroutine.
//   - `golang-jwt/jwt` plays the role of `jsonwebtoken`: checks the RS256
//     signature, `exp`, and `iss`.
//   - We then check the Cognito-specific claims (`token_use`, `client_id`)
//     ourselves, which `aws-jwt-verify` does for you.
// ---------------------------------------------------------------------------

// CognitoAccessTokenClaims describes the JWT payload.
//
// Struct tags (`json:"token_use"`) tell the JSON decoder which key maps to
// which field — like declaring a TypeScript interface `{ token_use: string }`
// but with idiomatic Go field names. Embedding `jwt.RegisteredClaims` (no
// field name) "mixes in" its fields (sub, iss, exp, iat, aud) and methods,
// similar to `interface X extends RegisteredClaims {}`.
type CognitoAccessTokenClaims struct {
	jwt.RegisteredClaims
	TokenUse string `json:"token_use"`
	ClientID string `json:"client_id"`
	Username string `json:"username"`
	Scope    string `json:"scope"`
}

// CognitoAuthMiddleware verifies `Authorization: Bearer <token>` headers.
type CognitoAuthMiddleware struct {
	cfg       *config.Config // pointer: shared config, not a copy
	issuerURL string
	jwks      keyfunc.Keyfunc // nil when Cognito is not configured
}

// ErrUnauthorized is returned when a token is missing or fails verification.
var ErrUnauthorized = errors.New("invalid or expired Cognito access token")

// NewCognitoAuthMiddleware builds the verifier. When Cognito is configured it
// fetches the JWKS and keeps it fresh in the background until `ctx` is
// cancelled (Node analogy: a `setInterval` refresh you clear on shutdown).
func NewCognitoAuthMiddleware(ctx context.Context, cfg *config.Config) (*CognitoAuthMiddleware, error) {
	m := &CognitoAuthMiddleware{cfg: cfg}

	if !cfg.CognitoConfigured() {
		if cfg.AuthBypassAllowDefault {
			log.Printf("auth: Cognito NOT configured — AUTH_BYPASS_ALLOW_DEFAULT=true, falling back to X-User-ID / %q", config.DefaultUserID)
		} else {
			log.Printf("auth: Cognito NOT configured and AUTH_BYPASS_ALLOW_DEFAULT=false — protected routes will return 401")
		}
		return m, nil
	}

	m.issuerURL = fmt.Sprintf("https://cognito-idp.%s.amazonaws.com/%s", cfg.AWSRegion, cfg.CognitoUserPoolID)
	jwksURL := m.issuerURL + "/.well-known/jwks.json"

	jwks, err := keyfunc.NewDefaultCtx(ctx, []string{jwksURL})
	if err != nil {
		return nil, fmt.Errorf("initialise Cognito JWKS from %s: %w", jwksURL, err)
	}
	m.jwks = jwks
	log.Printf("auth: Cognito JWT verification enabled (issuer %s)", m.issuerURL)
	return m, nil
}

// Strict reports whether real Cognito verification is enforced.
func (m *CognitoAuthMiddleware) Strict() bool {
	return m.jwks != nil
}

// ValidateToken cryptographically verifies a raw JWT string and returns the
// authoritative user ID (`sub`). Used by both the HTTP middleware and the
// WebSocket handler (which receives the token via `?token=`).
func (m *CognitoAuthMiddleware) ValidateToken(tokenStr string) (string, error) {
	if !m.Strict() {
		return "", fmt.Errorf("%w: Cognito is not configured", ErrUnauthorized)
	}

	claims := &CognitoAccessTokenClaims{}
	// ParseWithClaims checks the signature using the JWKS key whose `kid`
	// matches the token header, then validates `alg`, `iss`, and `exp`.
	_, err := jwt.ParseWithClaims(
		tokenStr,
		claims,
		m.jwks.Keyfunc,
		jwt.WithValidMethods([]string{"RS256"}),
		jwt.WithIssuer(m.issuerURL),
		jwt.WithExpirationRequired(),
		jwt.WithLeeway(30*time.Second), // tolerate small clock skew
	)
	if err != nil {
		return "", fmt.Errorf("%w: %v", ErrUnauthorized, err)
	}

	// Cognito-specific checks (what aws-jwt-verify does for you in Node).
	switch claims.TokenUse {
	case "access":
		// Access tokens carry `client_id` (they have no `aud`).
		if claims.ClientID != m.cfg.CognitoClientID {
			return "", fmt.Errorf("%w: token issued for a different app client", ErrUnauthorized)
		}
	case "id":
		// ID tokens carry the app client ID in `aud` instead.
		if !slices.Contains(claims.Audience, m.cfg.CognitoClientID) {
			return "", fmt.Errorf("%w: token audience mismatch", ErrUnauthorized)
		}
	default:
		return "", fmt.Errorf("%w: unexpected token_use %q", ErrUnauthorized, claims.TokenUse)
	}

	if strings.TrimSpace(claims.Subject) == "" {
		return "", fmt.Errorf("%w: missing sub claim", ErrUnauthorized)
	}
	return claims.Subject, nil
}

// fallbackUserID returns X-User-ID or "default_user". Only ever used when
// Cognito is unconfigured AND AUTH_BYPASS_ALLOW_DEFAULT=true.
func fallbackUserID(headerValue string) string {
	if v := strings.TrimSpace(headerValue); v != "" {
		return v
	}
	return config.DefaultUserID
}

// VerifyToken is the route-protecting middleware (Express: `router.use(requireAuth)`).
//
// On success it stores the user ID in `r.Context()` — Go's replacement for
// `req.user = payload` — then calls `next.ServeHTTP` (≈ `next()`).
// On failure it responds 401 through `views.WriteError` (so `time_ns` is
// still present) and simply returns WITHOUT calling next — the chain stops.
func (m *CognitoAuthMiddleware) VerifyToken(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var userID string

		if m.Strict() {
			authHeader := r.Header.Get("Authorization")
			tokenStr, found := strings.CutPrefix(authHeader, "Bearer ")
			if !found || strings.TrimSpace(tokenStr) == "" {
				views.WriteError(w, r, http.StatusUnauthorized, "Missing Bearer access token")
				return
			}

			sub, err := m.ValidateToken(strings.TrimSpace(tokenStr))
			// Go has no exceptions: errors are ordinary return values you check
			// explicitly, instead of `try { verify() } catch (e) { ... }`.
			if err != nil {
				log.Printf("auth: rejected token: %v", err)
				views.WriteError(w, r, http.StatusUnauthorized, "Invalid or expired Cognito access token")
				return
			}

			// The verified `sub` is authoritative; an X-User-ID header that
			// disagrees is ignored (never trusted over the signed token).
			if hdr := strings.TrimSpace(r.Header.Get("X-User-ID")); hdr != "" && hdr != sub {
				log.Printf("auth: ignoring X-User-ID %q that does not match token sub", hdr)
			}
			userID = sub
		} else {
			if !m.cfg.AuthBypassAllowDefault {
				views.WriteError(w, r, http.StatusUnauthorized, "Authentication is not configured on this server")
				return
			}
			userID = fallbackUserID(r.Header.Get("X-User-ID"))
		}

		ctx := reqctx.WithUserID(r.Context(), userID)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

// ResolveWebSocketUser authenticates a WebSocket upgrade request. Browsers'
// `new WebSocket(url)` cannot send an Authorization header, so the token comes
// from `?token=`. `?user_id=` is honoured ONLY in bypass mode (Cognito
// unconfigured + AUTH_BYPASS_ALLOW_DEFAULT=true); otherwise anyone could
// subscribe to another user's alerts.
func (m *CognitoAuthMiddleware) ResolveWebSocketUser(r *http.Request) (string, error) {
	query := r.URL.Query()

	if m.Strict() {
		token := strings.TrimSpace(query.Get("token"))
		if token == "" {
			return "", fmt.Errorf("%w: missing ?token= query parameter", ErrUnauthorized)
		}
		return m.ValidateToken(token)
	}

	if !m.cfg.AuthBypassAllowDefault {
		return "", fmt.Errorf("%w: authentication is not configured", ErrUnauthorized)
	}
	return fallbackUserID(query.Get("user_id")), nil
}

// GetUserID returns the authenticated user ID that VerifyToken stored in the
// request context (Express: reading `req.user.sub`). VerifyToken already
// applied the bypass rules (X-User-ID / "default_user" only when Cognito is
// unconfigured), so protected handlers can trust this value. Returns "" for
// requests that never passed through VerifyToken.
func GetUserID(r *http.Request) string {
	return reqctx.UserID(r.Context())
}
