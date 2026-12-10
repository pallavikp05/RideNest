-- Apply to Neon PostgreSQL before enabling the server API.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_users (
  clerk_user_id text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('rider', 'driver', 'admin')),
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS village_clusters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  villages text[] NOT NULL DEFAULT '{}',
  market_days smallint[] NOT NULL DEFAULT '{1,4}',
  school_hours jsonb NOT NULL DEFAULT '[{"start":7,"end":9},{"start":14,"end":16}]'::jsonb
);
CREATE TABLE IF NOT EXISTS driver_presence (
  clerk_user_id text PRIMARY KEY REFERENCES app_users(clerk_user_id),
  cluster_id uuid REFERENCES village_clusters(id),
  latitude double precision,
  longitude double precision,
  available boolean NOT NULL DEFAULT false,
  vehicle_capacity smallint NOT NULL DEFAULT 4 CHECK(vehicle_capacity BETWEEN 1 AND 8),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id text NOT NULL REFERENCES app_users(clerk_user_id),
  driver_id text REFERENCES app_users(clerk_user_id),
  cluster_id uuid REFERENCES village_clusters(id),
  pickup_label text NOT NULL,
  dropoff_label text NOT NULL,
  pickup_lat double precision,
  pickup_lng double precision,
  dropoff_lat double precision,
  dropoff_lng double precision,
  route_distance_m integer CHECK(route_distance_m >= 0),
  fare_minor integer NOT NULL CHECK(fare_minor >= 0),
  currency char(3) NOT NULL DEFAULT 'INR',
  status text NOT NULL CHECK(status IN ('requested','matched','driver_arriving','in_progress','completed','cancelled')),
  booking_kind text NOT NULL CHECK(booking_kind IN ('instant','advance')),
  pickup_at timestamptz NOT NULL,
  pool_group uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rides_rider_created_idx ON rides(rider_id, created_at DESC);
CREATE INDEX IF NOT EXISTS rides_pool_idx ON rides(cluster_id, booking_kind, pickup_at) WHERE status='requested';
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL UNIQUE REFERENCES rides(id),
  stripe_payment_intent_id text UNIQUE,
  amount_minor integer NOT NULL CHECK(amount_minor >= 0),
  currency char(3) NOT NULL DEFAULT 'INR',
  status text NOT NULL CHECK(status IN ('requires_payment','processing','succeeded','failed','refunded')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS return_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid REFERENCES rides(id),
  type text NOT NULL CHECK(type IN ('parcel','shared_ride')),
  from_label text NOT NULL,
  to_label text NOT NULL,
  route_geometry jsonb,
  earning_minor integer NOT NULL CHECK(earning_minor >= 0),
  status text NOT NULL CHECK(status IN ('offered','accepted','completed','cancelled')),
  accepted_driver_id text REFERENCES app_users(clerk_user_id),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS booking_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL REFERENCES rides(id),
  actor_id text NOT NULL REFERENCES app_users(clerk_user_id),
  from_status text,
  to_status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Production API must set app.current_user with a verified Clerk subject inside
-- each transaction, then apply RLS policies before enabling direct table access.
ALTER TABLE rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_tasks ENABLE ROW LEVEL SECURITY;
