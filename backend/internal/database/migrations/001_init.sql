-- ============================================================================
-- 001_init.sql
-- Idempotent PostgreSQL + PostGIS schema for the Geofencing & Real-Time Alert
-- System. Executed automatically on every server boot (see database/db.go).
-- ============================================================================

-- 1. Enable PostGIS Extension on Neon DB
CREATE EXTENSION IF NOT EXISTS postgis;

-- 2. Geofences Table
CREATE TABLE IF NOT EXISTS geofences (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    name VARCHAR(255) NOT NULL,
    description TEXT DEFAULT '',
    category VARCHAR(50) NOT NULL CHECK (
        category IN ('delivery_zone', 'restricted_zone', 'toll_zone', 'customer_area')
    ),
    -- Original API [[lat, lon], ...] array, returned as-is by GET /geofences
    coordinates JSONB NOT NULL,
    -- WGS84 polygon (PostGIS stores LON LAT order internally)
    boundary GEOGRAPHY(Polygon, 4326) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- GIST spatial index used by ST_Covers point-in-polygon lookups
CREATE INDEX IF NOT EXISTS idx_geofences_boundary_gist
    ON geofences USING GIST (boundary);

CREATE INDEX IF NOT EXISTS idx_geofences_user_category
    ON geofences (user_id, category, created_at DESC);

-- 3. Vehicles Table
CREATE TABLE IF NOT EXISTS vehicles (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_number VARCHAR(100) NOT NULL,
    driver_name VARCHAR(255) NOT NULL,
    vehicle_type VARCHAR(50) NOT NULL CHECK (
        vehicle_type IN ('truck', 'car', 'van', 'motorcycle')
    ),
    phone VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    last_latitude DOUBLE PRECISION NULL CHECK (last_latitude IS NULL OR (last_latitude >= -90 AND last_latitude <= 90)),
    last_longitude DOUBLE PRECISION NULL CHECK (last_longitude IS NULL OR (last_longitude >= -180 AND last_longitude <= 180)),
    last_point GEOGRAPHY(Point, 4326) NULL,
    last_updated_at TIMESTAMPTZ NULL,
    sim_start_coords JSONB NULL,
    sim_end_coords JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_vehicles_user_number UNIQUE (user_id, vehicle_number)
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user_created
    ON vehicles (user_id, created_at DESC);

-- 4. Vehicle Locations History Table
CREATE TABLE IF NOT EXISTS vehicle_locations (
    id BIGSERIAL PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
    point GEOGRAPHY(Point, 4326) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vehicle_locations_vid_time
    ON vehicle_locations (vehicle_id, recorded_at DESC);

-- 5. Vehicle Active Geofences Table (Live state snapshot for Entry/Exit diffing)
CREATE TABLE IF NOT EXISTS vehicle_active_geofences (
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    entered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (vehicle_id, geofence_id)
);

-- 6. Alert Rules Table
CREATE TABLE IF NOT EXISTS alert_rules (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    -- NULL vehicle_id = global rule (applies to all of the user's vehicles)
    vehicle_id VARCHAR(64) NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('entry', 'exit', 'both')),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alert_rules_evaluation
    ON alert_rules (user_id, geofence_id, status);

CREATE UNIQUE INDEX IF NOT EXISTS uq_alert_rules_config
    ON alert_rules (user_id, geofence_id, COALESCE(vehicle_id, 'ALL_VEHICLES'), event_type);

-- 7. Violations / Triggered Events History Table
CREATE TABLE IF NOT EXISTS violations (
    id VARCHAR(64) PRIMARY KEY,
    event_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(128) NOT NULL DEFAULT 'default_user',
    vehicle_id VARCHAR(64) NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    geofence_id VARCHAR(64) NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('entry', 'exit')),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_violations_history_query
    ON violations (user_id, recorded_at DESC, vehicle_id, geofence_id);
