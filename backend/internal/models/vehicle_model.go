package models

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// ValidVehicleTypes is the allowed set of vehicle_type values.
var ValidVehicleTypes = map[string]bool{
	"truck":      true,
	"car":        true,
	"van":        true,
	"motorcycle": true,
}

// CreateVehicleRequest is the POST /vehicles body.
type CreateVehicleRequest struct {
	VehicleNumber string `json:"vehicle_number"`
	DriverName    string `json:"driver_name"`
	VehicleType   string `json:"vehicle_type"`
	Phone         string `json:"phone"`
}

// Vehicle is the API representation of a vehicle.
//
// Pointer fields (`*float64`, `*string`) model NULLable columns: a nil pointer
// encodes as JSON `null`, similar to TypeScript's `number | null`. A plain
// `float64` can never be "missing" — its zero value is 0, a valid latitude!
type Vehicle struct {
	ID            string   `json:"id"`
	VehicleNumber string   `json:"vehicle_number"`
	DriverName    string   `json:"driver_name"`
	VehicleType   string   `json:"vehicle_type"`
	Phone         string   `json:"phone"`
	Status        string   `json:"status"`
	LastLatitude  *float64 `json:"last_latitude"`
	LastLongitude *float64 `json:"last_longitude"`
	LastUpdatedAt *string  `json:"last_updated_at"`
	CreatedAt     string   `json:"created_at"`
}

// CurrentLocation is the last known GPS fix of a vehicle.
type CurrentLocation struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Timestamp string  `json:"timestamp"`
}

// CurrentGeofence describes a geofence the vehicle is currently inside.
type CurrentGeofence struct {
	GeofenceID   string `json:"geofence_id"`
	GeofenceName string `json:"geofence_name"`
	Category     string `json:"category"`
	Status       string `json:"status"` // always "inside"
	EnteredAt    string `json:"entered_at,omitempty"`
}

// VehicleLocationStatus is the GET /vehicles/location/{vehicle_id} payload.
type VehicleLocationStatus struct {
	VehicleID        string            `json:"vehicle_id"`
	VehicleNumber    string            `json:"vehicle_number"`
	CurrentLocation  *CurrentLocation  `json:"current_location"` // null until the first location update
	CurrentGeofences []CurrentGeofence `json:"current_geofences"`
}

// ValidateCreateVehicle checks required fields and the vehicle_type enum.
func ValidateCreateVehicle(req CreateVehicleRequest) error {
	switch {
	case req.VehicleNumber == "":
		return newValidationError("vehicle_number is required")
	case req.DriverName == "":
		return newValidationError("driver_name is required")
	case req.Phone == "":
		return newValidationError("phone is required")
	case !ValidVehicleTypes[req.VehicleType]:
		return newValidationError("vehicle_type must be one of: truck, car, van, motorcycle")
	}
	return nil
}

// CreateVehicle validates and inserts a vehicle. A duplicate vehicle_number
// for the same user maps to ErrConflict (→ 409) instead of a raw DB error.
func CreateVehicle(ctx context.Context, pool *pgxpool.Pool, userID string, req CreateVehicleRequest) (*Vehicle, error) {
	req.VehicleNumber = strings.TrimSpace(req.VehicleNumber)
	req.DriverName = strings.TrimSpace(req.DriverName)
	req.Phone = strings.TrimSpace(req.Phone)
	req.VehicleType = strings.TrimSpace(req.VehicleType)
	if err := ValidateCreateVehicle(req); err != nil {
		return nil, err
	}

	v := &Vehicle{
		ID:            newID("veh_"),
		VehicleNumber: req.VehicleNumber,
		DriverName:    req.DriverName,
		VehicleType:   req.VehicleType,
		Phone:         req.Phone,
	}
	var createdAt time.Time

	err := pool.QueryRow(ctx, `
		INSERT INTO vehicles (id, user_id, vehicle_number, driver_name, vehicle_type, phone)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING status, created_at`,
		v.ID, userID, v.VehicleNumber, v.DriverName, v.VehicleType, v.Phone,
	).Scan(&v.Status, &createdAt)
	if err != nil {
		if isUniqueViolation(err) {
			return nil, fmt.Errorf("%w: vehicle_number %q already exists", ErrConflict, v.VehicleNumber)
		}
		return nil, fmt.Errorf("insert vehicle: %w", err)
	}
	v.CreatedAt = formatTime(createdAt)
	return v, nil
}

// GetVehicles returns all vehicles owned by userID, newest first.
func GetVehicles(ctx context.Context, pool *pgxpool.Pool, userID string) ([]Vehicle, error) {
	rows, err := pool.Query(ctx, `
		SELECT id, vehicle_number, driver_name, vehicle_type, phone, status,
		       last_latitude, last_longitude, last_updated_at, created_at
		FROM vehicles
		WHERE user_id = $1
		ORDER BY created_at DESC`,
		userID,
	)
	if err != nil {
		return nil, fmt.Errorf("query vehicles: %w", err)
	}
	defer rows.Close()

	vehicles := make([]Vehicle, 0)
	for rows.Next() {
		var v Vehicle
		var lastUpdated *time.Time // pointer target: pgx sets it to nil for SQL NULL
		var createdAt time.Time
		if err := rows.Scan(&v.ID, &v.VehicleNumber, &v.DriverName, &v.VehicleType, &v.Phone, &v.Status,
			&v.LastLatitude, &v.LastLongitude, &lastUpdated, &createdAt); err != nil {
			return nil, fmt.Errorf("scan vehicle: %w", err)
		}
		if lastUpdated != nil {
			s := formatTime(*lastUpdated) // `*lastUpdated` dereferences the pointer (reads the value it points to)
			v.LastUpdatedAt = &s          // `&s` takes the address of s to store a pointer
		}
		v.CreatedAt = formatTime(createdAt)
		vehicles = append(vehicles, v)
	}
	return vehicles, rows.Err()
}

// GetVehicleLocationStatus returns the vehicle's last known location and the
// geofences it is currently inside (from the vehicle_active_geofences snapshot).
func GetVehicleLocationStatus(ctx context.Context, pool *pgxpool.Pool, userID, vehicleID string) (*VehicleLocationStatus, error) {
	status := &VehicleLocationStatus{VehicleID: vehicleID, CurrentGeofences: make([]CurrentGeofence, 0)}

	var lat, lon *float64
	var updatedAt *time.Time
	err := pool.QueryRow(ctx, `
		SELECT vehicle_number, last_latitude, last_longitude, last_updated_at
		FROM vehicles
		WHERE id = $1 AND user_id = $2`,
		vehicleID, userID,
	).Scan(&status.VehicleNumber, &lat, &lon, &updatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("%w: vehicle %q", ErrNotFound, vehicleID)
		}
		return nil, fmt.Errorf("query vehicle location: %w", err)
	}

	if lat != nil && lon != nil && updatedAt != nil {
		status.CurrentLocation = &CurrentLocation{Latitude: *lat, Longitude: *lon, Timestamp: formatTime(*updatedAt)}
	}

	rows, err := pool.Query(ctx, `
		SELECT g.id, g.name, g.category, vag.entered_at
		FROM vehicle_active_geofences vag
		JOIN geofences g ON g.id = vag.geofence_id
		WHERE vag.vehicle_id = $1
		ORDER BY vag.entered_at`,
		vehicleID,
	)
	if err != nil {
		return nil, fmt.Errorf("query current geofences: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var cg CurrentGeofence
		var enteredAt time.Time
		if err := rows.Scan(&cg.GeofenceID, &cg.GeofenceName, &cg.Category, &enteredAt); err != nil {
			return nil, fmt.Errorf("scan current geofence: %w", err)
		}
		cg.Status = "inside"
		cg.EnteredAt = formatTime(enteredAt)
		status.CurrentGeofences = append(status.CurrentGeofences, cg)
	}
	return status, rows.Err()
}
