// Command server is the API entry point (≈ `src/index.ts` that calls `app.listen`).
package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/joho/godotenv"

	"geofencing-system/backend/internal/config"
	"geofencing-system/backend/internal/controllers"
	"geofencing-system/backend/internal/database"
	"geofencing-system/backend/internal/middleware"
	"geofencing-system/backend/internal/models"
	"geofencing-system/backend/internal/routes"
	"geofencing-system/backend/internal/ws"
)

func main() {
	// ≈ `import 'dotenv/config'`. Missing .env is fine (Docker injects env vars).
	_ = godotenv.Load()

	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("failed to load configuration: %v", err) // log.Fatalf = log + process.exit(1)
	}

	// appCtx lives for the whole process and is cancelled on SIGINT/SIGTERM.
	// Background workers (JWKS refresh, WebSocket hub) stop when it's cancelled
	// — Go's explicit replacement for Node's `process.on('SIGTERM', ...)` cleanup.
	appCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	// Neon may need a few seconds to wake a suspended compute, so allow 30s.
	connectCtx, cancelConnect := context.WithTimeout(appCtx, 30*time.Second)
	pool, postgisVersion, err := database.Connect(connectCtx, cfg.DatabaseURL)
	cancelConnect()
	if err != nil {
		log.Fatalf("failed to connect to Neon DB (PostgreSQL/PostGIS): %v", err)
	}
	defer pool.Close()
	log.Printf("Connected to Neon DB (PostGIS %s); migrations applied", postgisVersion)

	auth, err := middleware.NewCognitoAuthMiddleware(appCtx, cfg)
	if err != nil {
		log.Fatalf("failed to initialise Cognito auth: %v", err)
	}

	hub := ws.NewHub()
	go hub.Run(appCtx) // `go` starts the hub's event loop concurrently

	router := routes.NewRouter(cfg, auth, routes.Controllers{
		System:    controllers.NewSystemController(models.NewSystemModel(pool)),
		Geofence:  controllers.NewGeofenceController(pool),
		Vehicle:   controllers.NewVehicleController(pool, hub),
		Alert:     controllers.NewAlertController(pool),
		Violation: controllers.NewViolationController(pool),
		WebSocket: controllers.NewWebSocketController(hub, auth),
	})

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second, // WebSocket pumps set their own deadlines after upgrade
		IdleTimeout:       60 * time.Second,
	}

	// ListenAndServe blocks, so run it in a goroutine and wait for a signal below.
	go func() {
		log.Printf("Go MVC server listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server error: %v", err)
		}
	}()

	<-appCtx.Done() // block until SIGINT / SIGTERM (receiving from a channel waits)
	log.Println("Shutting down server gracefully...")

	shutdownCtx, cancelShutdown := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancelShutdown()
	// Stops accepting new connections and waits for in-flight requests to finish.
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("graceful shutdown error: %v", err)
	}
}
