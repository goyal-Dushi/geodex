// Package database owns the Neon DB (PostgreSQL + PostGIS) connection pool
// and the boot-time auto-migration runner.
package database

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"log"
	"sort"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// migrationFiles embeds every SQL file under migrations/ INTO the compiled
// binary at build time. Node.js would `fs.readFileSync(path.join(__dirname,
// 'migrations/001_init.sql'))` at runtime; `//go:embed` means the binary never
// depends on the working directory or on the files being copied alongside it.
//
//go:embed migrations/*.sql
var migrationFiles embed.FS

// Connect creates a pgxpool connection pool tuned for Neon, runs migrations,
// and verifies PostGIS. It returns the pool and the PostGIS version string.
//
// pgxpool.Pool ≈ `new Pool()` from `pg` (node-postgres): a set of reusable
// connections that is safe to share across all goroutines (concurrent requests).
func Connect(ctx context.Context, databaseURL string) (*pgxpool.Pool, string, error) {
	poolCfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		// fmt.Errorf with %w "wraps" the error, like `new Error(msg, { cause })`.
		return nil, "", fmt.Errorf("parse database url: %w", err)
	}

	// Neon-friendly pool sizing: small warm pool, recycled connections so
	// Neon's serverless compute can scale down cleanly.
	poolCfg.MaxConns = 15
	poolCfg.MinConns = 2
	poolCfg.MaxConnLifetime = 30 * time.Minute
	poolCfg.MaxConnIdleTime = 5 * time.Minute

	pool, err := pgxpool.NewWithConfig(ctx, poolCfg)
	if err != nil {
		return nil, "", fmt.Errorf("create pgx pool: %w", err)
	}

	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, "", fmt.Errorf("ping database: %w", err)
	}

	if err := RunMigrations(ctx, pool); err != nil {
		pool.Close()
		return nil, "", err
	}

	postgisVersion, err := VerifyPostGIS(ctx, pool)
	if err != nil {
		pool.Close()
		return nil, "", err
	}

	return pool, postgisVersion, nil
}

// RunMigrations executes every embedded migrations/*.sql file in lexical order
// (001_, 002_, ...). Each file must be idempotent (IF NOT EXISTS everywhere)
// because it runs on every boot.
func RunMigrations(ctx context.Context, pool *pgxpool.Pool) error {
	names, err := fs.Glob(migrationFiles, "migrations/*.sql")
	if err != nil {
		return fmt.Errorf("list migrations: %w", err)
	}
	sort.Strings(names)

	for _, name := range names {
		sqlBytes, err := migrationFiles.ReadFile(name)
		if err != nil {
			return fmt.Errorf("read migration %s: %w", name, err)
		}

		// Exec with NO bind arguments makes pgx use Postgres' "simple query"
		// protocol, which permits multiple `;`-separated statements in one call.
		if _, err := pool.Exec(ctx, string(sqlBytes)); err != nil {
			return fmt.Errorf("apply migration %s: %w", name, err)
		}
		log.Printf("Applied migration %s", name)
	}
	return nil
}

// VerifyPostGIS ensures the PostGIS extension is enabled and returns its version string.
func VerifyPostGIS(ctx context.Context, pool *pgxpool.Pool) (string, error) {
	if _, err := pool.Exec(ctx, "CREATE EXTENSION IF NOT EXISTS postgis"); err != nil {
		return "", fmt.Errorf("enable postgis extension: %w", err)
	}

	var version string
	// `&version` passes a POINTER so Scan can write into our local variable —
	// Go is pass-by-value, so without `&` Scan would only receive a copy.
	if err := pool.QueryRow(ctx, "SELECT PostGIS_Version()").Scan(&version); err != nil {
		return "", fmt.Errorf("query postgis version: %w", err)
	}
	return version, nil
}
