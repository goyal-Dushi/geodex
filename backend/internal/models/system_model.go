package models

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

// PingRequest represents the optional JSON payload sent to POST /api/ping.
// The `json:"client,omitempty"` tag omits the key when empty, like leaving an
// optional TypeScript property `client?: string` undefined.
type PingRequest struct {
	Message string `json:"message"`
	Client  string `json:"client,omitempty"`
}

// SystemModel encapsulates database queries for health and connectivity checks.
// Holding the pool in a struct field is Go's version of dependency injection
// via a class constructor (`constructor(private db: Pool) {}`).
type SystemModel struct {
	db *pgxpool.Pool
}

// NewSystemModel constructs a SystemModel backed by the shared pool.
func NewSystemModel(db *pgxpool.Pool) *SystemModel {
	return &SystemModel{db: db}
}

// CheckDatabase verifies the PostgreSQL connection and returns the PostGIS version.
func (m *SystemModel) CheckDatabase(ctx context.Context) (string, error) {
	if err := m.db.Ping(ctx); err != nil {
		return "", fmt.Errorf("database ping failed: %w", err)
	}

	var postgisVersion string
	if err := m.db.QueryRow(ctx, "SELECT PostGIS_Version()").Scan(&postgisVersion); err != nil {
		return "", fmt.Errorf("postgis check failed: %w", err)
	}
	return postgisVersion, nil
}
