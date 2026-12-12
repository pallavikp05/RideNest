-- RideNest PostgreSQL Schema (Neon Serverless)
-- Run this schema once in your Neon SQL editor or let src/server/db.ts apply it on startup.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'both' CHECK (role IN ('rider', 'driver', 'both')),
  phone TEXT NOT NULL DEFAULT '',
  location_label TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  location_lat DOUBLE PRECISION,
  location_lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS village_clusters (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  villages TEXT[] NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  market_days INTEGER[] NOT NULL,
  corridors TEXT[] NOT NULL
);

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('bike', 'auto', 'car', 'xl')),
  vehicle_number TEXT NOT NULL,
  seat_capacity INTEGER NOT NULL CHECK (seat_capacity >= 1),
  current_cluster_id TEXT NOT NULL REFERENCES village_clusters(id),
  current_lat DOUBLE PRECISION NOT NULL,
  current_lng DOUBLE PRECISION NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  likely_empty_return BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rides (
  id TEXT PRIMARY KEY,
  rider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  driver_id TEXT REFERENCES drivers(id) ON DELETE SET NULL,
  cluster_id TEXT NOT NULL REFERENCES village_clusters(id),
  corridor TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('north', 'south', 'east', 'west')),
  pickup_label TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION NOT NULL,
  pickup_lng DOUBLE PRECISION NOT NULL,
  drop_label TEXT NOT NULL,
  drop_lat DOUBLE PRECISION NOT NULL,
  drop_lng DOUBLE PRECISION NOT NULL,
  distance_km NUMERIC(8, 2) NOT NULL,
  duration_min INTEGER NOT NULL,
  route_polyline TEXT NOT NULL DEFAULT '',
  route_source TEXT NOT NULL CHECK (route_source IN ('osm_osrm', 'haversine_estimate', 'google_directions', 'demo_haversine_estimate')),
  ride_tier TEXT NOT NULL CHECK (ride_tier IN ('bike', 'auto', 'car', 'xl')),
  seats_requested INTEGER NOT NULL DEFAULT 1 CHECK (seats_requested >= 1 AND seats_requested <= 6),
  booking_type TEXT NOT NULL CHECK (booking_type IN ('instant', 'advance')),
  scheduled_for TIMESTAMPTZ NOT NULL,
  hours_ahead INTEGER CHECK (hours_ahead IS NULL OR (hours_ahead >= 2 AND hours_ahead <= 24)),
  is_pooled BOOLEAN NOT NULL DEFAULT FALSE,
  pool_group_id TEXT,
  pooling_explanation TEXT NOT NULL DEFAULT '',
  fare_inr INTEGER NOT NULL CHECK (fare_inr > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('stripe', 'cash')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending', 'paid', 'failed')),
  ride_status TEXT NOT NULL DEFAULT 'requested' CHECK (ride_status IN ('requested', 'pooled', 'accepted', 'in_progress', 'completed', 'cancelled')),
  start_otp TEXT,
  driver_phone TEXT NOT NULL DEFAULT '',
  cancel_reason TEXT,
  rating INTEGER CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  rating_comment TEXT,
  match_score INTEGER NOT NULL DEFAULT 0,
  match_explanation TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rides_rider_user_id ON rides(rider_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rides_status_cluster ON rides(ride_status, cluster_id, booking_type);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  booking_id TEXT NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  rider_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'stripe',
  stripe_session_id TEXT UNIQUE,
  stripe_payment_intent_id TEXT UNIQUE,
  amount_inr INTEGER NOT NULL CHECK (amount_inr > 0),
  currency TEXT NOT NULL DEFAULT 'inr',
  status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'requires_action', 'succeeded', 'failed')),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_tasks (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  ride_id TEXT REFERENCES rides(id) ON DELETE SET NULL,
  cluster_id TEXT NOT NULL REFERENCES village_clusters(id),
  task_type TEXT NOT NULL CHECK (task_type IN ('parcel_delivery', 'shared_return_ride')),
  origin_label TEXT NOT NULL,
  destination_label TEXT NOT NULL,
  distance_km NUMERIC(8, 2) NOT NULL,
  detour_km NUMERIC(8, 2) NOT NULL,
  earning_inr INTEGER NOT NULL CHECK (earning_inr > 0),
  route_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'accepted', 'completed', 'skipped')),
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
