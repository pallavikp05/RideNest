import { neon } from '@neondatabase/serverless';

import {
  calculateParcelFareInr,
  calculateServerFareInr,
  calculateSharedReturnFareInr,
  type PaymentMethod,
  type RideTierId,
} from '@/constants/rides';
import {
  haversineKm,
  SEED_DRIVER_OFFSETS,
  VILLAGE_CLUSTERS,
  type CardinalDirection,
  type DriverProfile,
} from '@/constants/rural';

export type UserRole = 'rider' | 'driver' | 'both';

export type UserRecord = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone: string;
  locationLabel: string;
  address: string;
  locationLat: number | null;
  locationLng: number | null;
};

export type RideStatus =
  | 'requested'
  | 'pooled'
  | 'accepted'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed';

export type RideRecord = {
  id: string;
  riderUserId: string;
  driverId: string | null;
  driverName?: string;
  driverPhone?: string;
  vehicleNumber?: string;
  clusterId: string;
  corridor: string;
  direction: CardinalDirection;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  dropLabel: string;
  dropLat: number;
  dropLng: number;
  distanceKm: number;
  durationMin: number;
  routePolyline: string;
  routeSource: 'osm_osrm' | 'haversine_estimate' | 'google_directions' | 'demo_haversine_estimate';
  rideTier: RideTierId;
  seatsRequested: number;
  bookingType: 'instant' | 'advance';
  scheduledFor: string;
  hoursAhead: number | null;
  isPooled: boolean;
  poolGroupId: string | null;
  poolingExplanation: string;
  fareInr: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  rideStatus: RideStatus;
  startOtp?: string | null;
  cancelReason?: string | null;
  rating?: number | null;
  ratingComment?: string | null;
  matchScore: number;
  matchExplanation: string;
  createdAt: string;
};

export type ReturnTaskRecord = {
  id: string;
  driverId: string;
  rideId: string | null;
  clusterId: string;
  taskType: 'parcel_delivery' | 'shared_return_ride';
  originLabel: string;
  destinationLabel: string;
  distanceKm: number;
  detourKm: number;
  earningInr: number;
  routeNote: string;
  status: 'available' | 'accepted' | 'completed' | 'skipped';
  acceptedAt: string | null;
  completedAt: string | null;
};

export type PaymentRecord = {
  id: string;
  bookingId: string;
  riderUserId: string;
  provider: 'stripe';
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  amountInr: number;
  currency: 'inr';
  status: 'created' | 'requires_action' | 'succeeded' | 'failed';
  verifiedAt: string | null;
  createdAt: string;
};

type DevMemoryStore = {
  users: Map<string, UserRecord>;
  drivers: DriverProfile[];
  rides: RideRecord[];
  payments: PaymentRecord[];
  returnTasks: ReturnTaskRecord[];
};

const globalStoreHost = globalThis as typeof globalThis & {
  __rideNestDevStore?: DevMemoryStore;
};

function createInitialDevStore(): DevMemoryStore {
  const users = new Map<string, UserRecord>([
    [
      'seed_driver_ramesh',
      {
        id: 'seed_driver_ramesh',
        email: 'ramesh.driver@ridenest.local',
        fullName: 'Ramesh Kumar',
        role: 'driver',
        phone: '+91 98450 11223',
        locationLabel: 'Central Hub',
        address: 'Main Road, Rural Hub',
        locationLat: 12.9716,
        locationLng: 77.5946,
      },
    ],
  ]);

  const drivers: DriverProfile[] = [
    {
      id: 'drv_ramesh',
      name: 'Ramesh Kumar',
      phone: '+91 98450 11223',
      vehicleType: 'auto',
      vehicleNumber: 'KA 13 RN 4821',
      seatCapacity: 3,
      currentClusterId: 'central-zone',
      currentLat: 13.0072,
      currentLng: 76.0962,
      isAvailable: true,
      likelyEmptyReturn: true,
    },
    {
      id: 'drv_priya',
      name: 'Priya S',
      phone: '+91 98450 22334',
      vehicleType: 'bike',
      vehicleNumber: 'KA 13 RN 2194',
      seatCapacity: 1,
      currentClusterId: 'north-zone',
      currentLat: 13.0125,
      currentLng: 76.0918,
      isAvailable: true,
      likelyEmptyReturn: false,
    },
    {
      id: 'drv_anil',
      name: 'Anil Gowda',
      phone: '+91 98450 33445',
      vehicleType: 'car',
      vehicleNumber: 'KA 13 RN 6042',
      seatCapacity: 4,
      currentClusterId: 'south-zone',
      currentLat: 13.0015,
      currentLng: 76.1012,
      isAvailable: true,
      likelyEmptyReturn: true,
    },
    {
      id: 'drv_karthik',
      name: 'Karthik N.',
      phone: '+91 98450 44556',
      vehicleType: 'car',
      vehicleNumber: 'KA 13 RN 7710',
      seatCapacity: 4,
      currentClusterId: 'central-zone',
      currentLat: 13.009,
      currentLng: 76.1045,
      isAvailable: true,
      likelyEmptyReturn: true,
    },
  ];

  // No pre-seeded dummy ride requests: only rides booked from the Rider Dashboard appear.
  const rides: RideRecord[] = [];
  const returnTasks: ReturnTaskRecord[] = [];

  return { users, drivers, rides, payments: [], returnTasks };
}

function getDevStore(): DevMemoryStore {
  if (!globalStoreHost.__rideNestDevStore) {
    globalStoreHost.__rideNestDevStore = createInitialDevStore();
  }
  return globalStoreHost.__rideNestDevStore;
}

const BOOKING_COUNTER_BASE = 1042;
let bookingSequence = 0;

export function generateBookingId(): string {
  const num = BOOKING_COUNTER_BASE + bookingSequence;
  bookingSequence += 1;
  return `TRIP-RN-2026-${num}`;
}

export function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim() || '';
  return url && !url.includes('user:password@host.neon.tech') ? url : null;
}

export function isNeonConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export type PersistenceMode = 'neon_postgres' | 'dev_memory_fallback';

export function getPersistenceMode(): PersistenceMode {
  return isNeonConfigured() ? 'neon_postgres' : 'dev_memory_fallback';
}

let schemaBootstrapped = false;

async function getNeonSql() {
  const url = getDatabaseUrl();
  if (!url) return null;
  const sql = neon(url);

  if (!schemaBootstrapped) {
    await sql`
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
      )
    `;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS location_label TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS location_lat DOUBLE PRECISION`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS location_lng DOUBLE PRECISION`;
    await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS start_otp TEXT`;
    await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS driver_phone TEXT NOT NULL DEFAULT ''`;
    await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS cancel_reason TEXT`;
    await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS rating INTEGER`;
    await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS rating_comment TEXT`;
    await sql`
      CREATE TABLE IF NOT EXISTS village_clusters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        villages TEXT[] NOT NULL,
        center_lat DOUBLE PRECISION NOT NULL,
        center_lng DOUBLE PRECISION NOT NULL,
        market_days INTEGER[] NOT NULL,
        corridors TEXT[] NOT NULL
      )
    `;
    await sql`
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
      )
    `;
    await sql`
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
        seats_requested INTEGER NOT NULL DEFAULT 1,
        booking_type TEXT NOT NULL CHECK (booking_type IN ('instant', 'advance')),
        scheduled_for TIMESTAMPTZ NOT NULL,
        hours_ahead INTEGER,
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
        rating INTEGER,
        rating_comment TEXT,
        match_score INTEGER NOT NULL DEFAULT 0,
        match_explanation TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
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
      )
    `;
    await sql`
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
      )
    `;

    for (const cluster of VILLAGE_CLUSTERS) {
      await sql`
        INSERT INTO village_clusters (id, name, villages, center_lat, center_lng, market_days, corridors)
        VALUES (${cluster.id}, ${cluster.name}, ${[...cluster.villages]}, ${cluster.centerLat}, ${cluster.centerLng}, ${[...cluster.marketDays]}, ${[...cluster.corridors]})
        ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name
      `;
    }

    const seed = createInitialDevStore();
    for (const u of seed.users.values()) {
      await sql`
        INSERT INTO users (id, email, full_name, role)
        VALUES (${u.id}, ${u.email}, ${u.fullName}, ${u.role})
        ON CONFLICT (id) DO NOTHING
      `;
    }
    for (const d of seed.drivers) {
      await sql`
        INSERT INTO drivers (id, name, phone, vehicle_type, vehicle_number, seat_capacity, current_cluster_id, current_lat, current_lng, is_available, likely_empty_return)
        VALUES (${d.id}, ${d.name}, ${d.phone}, ${d.vehicleType}, ${d.vehicleNumber}, ${d.seatCapacity}, ${d.currentClusterId}, ${d.currentLat}, ${d.currentLng}, ${d.isAvailable}, ${d.likelyEmptyReturn})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          phone = EXCLUDED.phone,
          vehicle_type = EXCLUDED.vehicle_type,
          vehicle_number = EXCLUDED.vehicle_number,
          seat_capacity = EXCLUDED.seat_capacity
      `;
    }
    for (const t of seed.returnTasks) {
      await sql`
        INSERT INTO return_tasks (id, driver_id, ride_id, cluster_id, task_type, origin_label, destination_label, distance_km, detour_km, earning_inr, route_note, status)
        VALUES (${t.id}, ${t.driverId}, ${t.rideId}, ${t.clusterId}, ${t.taskType}, ${t.originLabel}, ${t.destinationLabel}, ${t.distanceKm}, ${t.detourKm}, ${t.earningInr}, ${t.routeNote}, ${t.status})
        ON CONFLICT (id) DO NOTHING
      `;
    }

    schemaBootstrapped = true;
  }

  return sql;
}

function mapRideRow(row: Record<string, unknown>): RideRecord {
  return {
    id: String(row.id),
    riderUserId: String(row.rider_user_id),
    driverId: row.driver_id ? String(row.driver_id) : null,
    driverName: row.driver_name ? String(row.driver_name) : undefined,
    driverPhone: row.driver_phone ? String(row.driver_phone) : undefined,
    vehicleNumber: row.vehicle_number ? String(row.vehicle_number) : undefined,
    clusterId: String(row.cluster_id),
    corridor: String(row.corridor),
    direction: row.direction as CardinalDirection,
    pickupLabel: String(row.pickup_label),
    pickupLat: Number(row.pickup_lat),
    pickupLng: Number(row.pickup_lng),
    dropLabel: String(row.drop_label),
    dropLat: Number(row.drop_lat),
    dropLng: Number(row.drop_lng),
    distanceKm: Number(row.distance_km),
    durationMin: Number(row.duration_min),
    routePolyline: String(row.route_polyline ?? ''),
    routeSource: row.route_source as RideRecord['routeSource'],
    rideTier: row.ride_tier as RideTierId,
    seatsRequested: Number(row.seats_requested),
    bookingType: row.booking_type as 'instant' | 'advance',
    scheduledFor: new Date(String(row.scheduled_for)).toISOString(),
    hoursAhead: row.hours_ahead !== null && row.hours_ahead !== undefined ? Number(row.hours_ahead) : null,
    isPooled: Boolean(row.is_pooled),
    poolGroupId: row.pool_group_id ? String(row.pool_group_id) : null,
    poolingExplanation: String(row.pooling_explanation ?? ''),
    fareInr: Number(row.fare_inr),
    paymentMethod: row.payment_method as PaymentMethod,
    paymentStatus: row.payment_status as PaymentStatus,
    rideStatus: row.ride_status as RideStatus,
    startOtp: row.start_otp ? String(row.start_otp) : null,
    cancelReason: row.cancel_reason ? String(row.cancel_reason) : null,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    ratingComment: row.rating_comment ? String(row.rating_comment) : null,
    matchScore: Number(row.match_score ?? 0),
    matchExplanation: String(row.match_explanation ?? ''),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

function mapDriverRow(row: Record<string, unknown>): DriverProfile {
  return {
    id: String(row.id),
    name: String(row.name),
    phone: String(row.phone ?? ''),
    vehicleType: row.vehicle_type as RideTierId,
    vehicleNumber: String(row.vehicle_number),
    seatCapacity: Number(row.seat_capacity),
    currentClusterId: String(row.current_cluster_id),
    currentLat: Number(row.current_lat),
    currentLng: Number(row.current_lng),
    isAvailable: Boolean(row.is_available),
    likelyEmptyReturn: Boolean(row.likely_empty_return),
  };
}

function mapReturnTaskRow(row: Record<string, unknown>): ReturnTaskRecord {
  return {
    id: String(row.id),
    driverId: String(row.driver_id),
    rideId: row.ride_id ? String(row.ride_id) : null,
    clusterId: String(row.cluster_id),
    taskType: row.task_type as ReturnTaskRecord['taskType'],
    originLabel: String(row.origin_label),
    destinationLabel: String(row.destination_label),
    distanceKm: Number(row.distance_km),
    detourKm: Number(row.detour_km),
    earningInr: Number(row.earning_inr),
    routeNote: String(row.route_note),
    status: row.status as ReturnTaskRecord['status'],
    acceptedAt: row.accepted_at ? new Date(String(row.accepted_at)).toISOString() : null,
    completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : null,
  };
}

function mapUserRow(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email ?? ''),
    fullName: String(row.full_name ?? ''),
    role: row.role as UserRole,
    phone: String(row.phone ?? ''),
    locationLabel: String(row.location_label ?? ''),
    address: String(row.address ?? ''),
    locationLat:
      row.location_lat !== null && row.location_lat !== undefined ? Number(row.location_lat) : null,
    locationLng:
      row.location_lng !== null && row.location_lng !== undefined ? Number(row.location_lng) : null,
  };
}

export async function upsertUser(input: {
  id: string;
  email: string;
  fullName: string;
}): Promise<UserRecord> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      INSERT INTO users (id, email, full_name, role)
      VALUES (${input.id}, ${input.email}, ${input.fullName}, 'rider')
      ON CONFLICT (id) DO UPDATE SET
        email = COALESCE(NULLIF(EXCLUDED.email, ''), users.email),
        full_name = CASE
          WHEN users.full_name IS NOT NULL AND users.full_name <> '' AND users.full_name <> 'RideNest User'
          THEN users.full_name
          ELSE COALESCE(NULLIF(EXCLUDED.full_name, ''), users.full_name)
        END,
        updated_at = NOW()
      RETURNING id, email, full_name, role, phone, location_label, address, location_lat, location_lng
    `) as Record<string, unknown>[];
    return mapUserRow(rows[0]);
  }

  const store = getDevStore();
  const existing = store.users.get(input.id);
  const resolvedName =
    existing?.fullName && existing.fullName !== 'RideNest User'
      ? existing.fullName
      : input.fullName || existing?.fullName || 'RideNest User';
  const record: UserRecord = existing
    ? {
        ...existing,
        email: input.email || existing.email,
        fullName: resolvedName,
      }
    : {
        id: input.id,
        email: input.email,
        fullName: input.fullName,
        role: 'rider',
        phone: '',
        locationLabel: '',
        address: '',
        locationLat: null,
        locationLng: null,
      };
  store.users.set(input.id, record);
  return record;
}

export async function updateUserRole(userId: string, role: UserRole): Promise<UserRecord | null> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      UPDATE users SET role = ${role}, updated_at = NOW()
      WHERE id = ${userId}
      RETURNING id, email, full_name, role, phone, location_label, address, location_lat, location_lng
    `) as Record<string, unknown>[];
    if (!rows[0]) return null;
    return mapUserRow(rows[0]);
  }

  const store = getDevStore();
  const existing = store.users.get(userId);
  if (!existing) return null;
  const updated = { ...existing, role };
  store.users.set(userId, updated);
  return updated;
}

export async function updateUserProfile(
  userId: string,
  patch: {
    fullName?: string;
    phone?: string;
    locationLabel?: string;
    address?: string;
    locationLat?: number | null;
    locationLng?: number | null;
  }
): Promise<UserRecord | null> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      UPDATE users SET
        full_name = COALESCE(${patch.fullName ?? null}, full_name),
        phone = COALESCE(${patch.phone ?? null}, phone),
        location_label = COALESCE(${patch.locationLabel ?? null}, location_label),
        address = COALESCE(${patch.address ?? null}, address),
        location_lat = COALESCE(${patch.locationLat ?? null}, location_lat),
        location_lng = COALESCE(${patch.locationLng ?? null}, location_lng),
        updated_at = NOW()
      WHERE id = ${userId}
      RETURNING id, email, full_name, role, phone, location_label, address, location_lat, location_lng
    `) as Record<string, unknown>[];
    if (!rows[0]) return null;

    if (patch.fullName || patch.phone || (patch.locationLat != null && patch.locationLng != null)) {
      await sql`
        UPDATE drivers SET
          name = COALESCE(${patch.fullName ?? null}, name),
          phone = COALESCE(${patch.phone ?? null}, phone),
          current_lat = COALESCE(${patch.locationLat ?? null}, current_lat),
          current_lng = COALESCE(${patch.locationLng ?? null}, current_lng),
          updated_at = NOW()
        WHERE user_id = ${userId}
      `;
    }
    return mapUserRow(rows[0]);
  }

  const store = getDevStore();
  const existing = store.users.get(userId);
  if (!existing) return null;

  const updated: UserRecord = {
    ...existing,
    fullName: patch.fullName !== undefined ? patch.fullName : existing.fullName,
    phone: patch.phone !== undefined ? patch.phone : existing.phone,
    locationLabel: patch.locationLabel !== undefined ? patch.locationLabel : existing.locationLabel,
    address: patch.address !== undefined ? patch.address : existing.address,
    locationLat: patch.locationLat !== undefined ? patch.locationLat : existing.locationLat,
    locationLng: patch.locationLng !== undefined ? patch.locationLng : existing.locationLng,
  };
  store.users.set(userId, updated);

  const driverId = `drv_user_${userId.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28)}`;
  const drv = store.drivers.find((d) => d.id === driverId);
  if (drv) {
    if (patch.fullName) drv.name = patch.fullName;
    if (patch.phone !== undefined) drv.phone = patch.phone;
    if (patch.locationLat != null && patch.locationLng != null) {
      drv.currentLat = patch.locationLat;
      drv.currentLng = patch.locationLng;
    }
  }

  return updated;
}

export async function listAvailableDrivers(): Promise<DriverProfile[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT * FROM drivers WHERE is_available = TRUE
    `) as Record<string, unknown>[];
    return rows.map(mapDriverRow);
  }
  return getDevStore().drivers.filter((d) => d.isAvailable);
}

const SEEDED_HISTORY_IDS = new Set([
  'TRIP-RN-2026-1039',
  'TRIP-RN-2026-1038',
  'TRIP-RN-2026-1035',
]);

function buildSampleHistoryForRider(riderUserId: string): RideRecord[] {
  const now = Date.now();
  return [
    {
      id: 'TRIP-RN-2026-1039',
      riderUserId,
      driverId: 'drv_ramesh',
      driverName: 'Ramesh Kumar',
      driverPhone: '+91 98450 11223',
      vehicleNumber: 'KA 13 RN 4821',
      clusterId: 'central-zone',
      corridor: 'Hassan - Mosale',
      direction: 'south',
      pickupLabel: 'Hassan Town Bus Stand',
      pickupLat: 13.0072,
      pickupLng: 76.0962,
      dropLabel: 'Mosale Hosahalli',
      dropLat: 12.9278,
      dropLng: 76.1665,
      distanceKm: 12.4,
      durationMin: 24,
      routePolyline: '',
      routeSource: 'osm_osrm',
      rideTier: 'auto',
      seatsRequested: 1,
      bookingType: 'instant',
      scheduledFor: new Date(now - 2 * 86400000).toISOString(),
      hoursAhead: null,
      isPooled: false,
      poolGroupId: null,
      poolingExplanation: '',
      fareInr: calculateServerFareInr('auto', 12.4),
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      rideStatus: 'completed',
      startOtp: '4821',
      cancelReason: null,
      rating: 5,
      ratingComment: 'On-time pickup near Hassan Bus Stand.',
      matchScore: 91,
      matchExplanation: 'Best cluster & return-path fit.',
      createdAt: new Date(now - 2 * 86400000).toISOString(),
    },
    {
      id: 'TRIP-RN-2026-1038',
      riderUserId,
      driverId: 'drv_anil',
      driverName: 'Anil Gowda',
      driverPhone: '+91 98450 33445',
      vehicleNumber: 'KA 13 RN 6042',
      clusterId: 'south-zone',
      corridor: 'Hassan - Gorur',
      direction: 'south',
      pickupLabel: 'Hassan Railway Station',
      pickupLat: 13.0012,
      pickupLng: 76.1055,
      dropLabel: 'Gorur Reservoir Gate',
      dropLat: 12.8205,
      dropLng: 76.0602,
      distanceKm: 14.2,
      durationMin: 28,
      routePolyline: '',
      routeSource: 'osm_osrm',
      rideTier: 'car',
      seatsRequested: 1,
      bookingType: 'advance',
      scheduledFor: new Date(now - 5 * 86400000).toISOString(),
      hoursAhead: 4,
      isPooled: true,
      poolGroupId: 'pool_hist_1038',
      poolingExplanation: 'Shared corridor toward Gorur.',
      fareInr: calculateServerFareInr('car', 14.2),
      paymentMethod: 'cash',
      paymentStatus: 'paid',
      rideStatus: 'completed',
      startOtp: '6042',
      cancelReason: null,
      rating: 4,
      ratingComment: 'Clean car and smooth ride.',
      matchScore: 88,
      matchExplanation: 'Aligned south cluster return.',
      createdAt: new Date(now - 5 * 86400000).toISOString(),
    },
    {
      id: 'TRIP-RN-2026-1035',
      riderUserId,
      driverId: 'drv_priya',
      driverName: 'Priya S',
      driverPhone: '+91 98450 22334',
      vehicleNumber: 'KA 13 RN 2194',
      clusterId: 'north-zone',
      corridor: 'Alur - Hassan',
      direction: 'east',
      pickupLabel: 'Alur Main Circle',
      pickupLat: 12.9772,
      pickupLng: 75.9935,
      dropLabel: 'Hassan APMC Market',
      dropLat: 13.0091,
      dropLng: 76.0882,
      distanceKm: 9.5,
      durationMin: 19,
      routePolyline: '',
      routeSource: 'osm_osrm',
      rideTier: 'bike',
      seatsRequested: 1,
      bookingType: 'instant',
      scheduledFor: new Date(now - 9 * 86400000).toISOString(),
      hoursAhead: null,
      isPooled: false,
      poolGroupId: null,
      poolingExplanation: '',
      fareInr: calculateServerFareInr('bike', 9.5),
      paymentMethod: 'cash',
      paymentStatus: 'unpaid',
      rideStatus: 'cancelled',
      startOtp: '2194',
      cancelReason: 'Change of plans',
      rating: null,
      ratingComment: null,
      matchScore: 84,
      matchExplanation: 'Nearest bike along north cluster.',
      createdAt: new Date(now - 9 * 86400000).toISOString(),
    },
  ];
}

export async function listRidesForRider(riderUserId: string): Promise<RideRecord[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT r.*, d.name AS driver_name, d.vehicle_number, COALESCE(NULLIF(r.driver_phone, ''), d.phone) AS driver_phone
      FROM rides r
      LEFT JOIN drivers d ON d.id = r.driver_id
      WHERE r.rider_user_id = ${riderUserId}
      ORDER BY r.created_at DESC
    `) as Record<string, unknown>[];
    const mapped = rows.map(mapRideRow);
    if (mapped.length >= 3) return mapped;
    const samples = buildSampleHistoryForRider(riderUserId).filter(
      (s) => !mapped.some((m) => m.id === s.id)
    );
    return [...mapped, ...samples].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  const store = getDevStore();
  const riderRides = store.rides.filter((r) => r.riderUserId === riderUserId);
  if (riderRides.length < 3) {
    const samples = buildSampleHistoryForRider(riderUserId);
    for (const sample of samples) {
      if (!riderRides.some((r) => r.id === sample.id) && !store.rides.some((r) => r.id === sample.id)) {
        store.rides.push(sample);
      }
    }
  }
  return store.rides
    .filter((r) => r.riderUserId === riderUserId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function listOpenAdvanceRides(clusterId: string): Promise<RideRecord[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT r.*, d.name AS driver_name, d.vehicle_number
      FROM rides r
      LEFT JOIN drivers d ON d.id = r.driver_id
      WHERE r.cluster_id = ${clusterId}
        AND r.booking_type = 'advance'
        AND r.ride_status IN ('requested', 'pooled', 'accepted')
    `) as Record<string, unknown>[];
    return rows.map(mapRideRow);
  }

  return getDevStore().rides.filter(
    (r) =>
      r.clusterId === clusterId &&
      r.bookingType === 'advance' &&
      (r.rideStatus === 'requested' || r.rideStatus === 'pooled' || r.rideStatus === 'accepted')
  );
}

export async function listRecentRidesForDemand(): Promise<RideRecord[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT r.*, d.name AS driver_name, d.vehicle_number
      FROM rides r
      LEFT JOIN drivers d ON d.id = r.driver_id
      WHERE r.ride_status <> 'cancelled'
      ORDER BY r.created_at DESC
      LIMIT 40
    `) as Record<string, unknown>[];
    return rows.map(mapRideRow);
  }

  return getDevStore().rides.filter((r) => r.rideStatus !== 'cancelled').slice(0, 40);
}

export async function getRideById(id: string): Promise<RideRecord | null> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT r.*, d.name AS driver_name, d.vehicle_number, COALESCE(NULLIF(r.driver_phone, ''), d.phone) AS driver_phone
      FROM rides r
      LEFT JOIN drivers d ON d.id = r.driver_id
      WHERE r.id = ${id}
      LIMIT 1
    `) as Record<string, unknown>[];
    return rows[0] ? mapRideRow(rows[0]) : null;
  }

  return getDevStore().rides.find((r) => r.id === id) ?? null;
}

export async function createRide(ride: RideRecord): Promise<RideRecord> {
  const sql = await getNeonSql();
  if (sql) {
    await sql`
      INSERT INTO rides (
        id, rider_user_id, driver_id, cluster_id, corridor, direction,
        pickup_label, pickup_lat, pickup_lng, drop_label, drop_lat, drop_lng,
        distance_km, duration_min, route_polyline, route_source,
        ride_tier, seats_requested, booking_type, scheduled_for, hours_ahead,
        is_pooled, pool_group_id, pooling_explanation, fare_inr,
        payment_method, payment_status, ride_status, start_otp, driver_phone,
        match_score, match_explanation
      )
      VALUES (
        ${ride.id}, ${ride.riderUserId}, ${ride.driverId}, ${ride.clusterId}, ${ride.corridor}, ${ride.direction},
        ${ride.pickupLabel}, ${ride.pickupLat}, ${ride.pickupLng}, ${ride.dropLabel}, ${ride.dropLat}, ${ride.dropLng},
        ${ride.distanceKm}, ${ride.durationMin}, ${ride.routePolyline}, ${ride.routeSource},
        ${ride.rideTier}, ${ride.seatsRequested}, ${ride.bookingType}, ${ride.scheduledFor}, ${ride.hoursAhead},
        ${ride.isPooled}, ${ride.poolGroupId}, ${ride.poolingExplanation}, ${ride.fareInr},
        ${ride.paymentMethod}, ${ride.paymentStatus}, ${ride.rideStatus}, ${ride.startOtp ?? null}, ${ride.driverPhone ?? ''},
        ${ride.matchScore}, ${ride.matchExplanation}
      )
    `;
    const created = await getRideById(ride.id);
    if (!created) throw new Error('Failed to load newly created ride.');
    return created;
  }

  const store = getDevStore();
  const driver = ride.driverId ? store.drivers.find((d) => d.id === ride.driverId) : undefined;
  const fullRide: RideRecord = {
    ...ride,
    driverName: driver?.name ?? ride.driverName,
    driverPhone: driver?.phone ?? ride.driverPhone,
    vehicleNumber: driver?.vehicleNumber ?? ride.vehicleNumber,
  };
  store.rides.unshift(fullRide);
  return fullRide;
}

export async function markPartnerRidePooled(rideId: string, poolGroupId: string): Promise<void> {
  const sql = await getNeonSql();
  if (sql) {
    await sql`
      UPDATE rides
      SET is_pooled = TRUE,
          pool_group_id = ${poolGroupId},
          ride_status = CASE WHEN ride_status = 'requested' THEN 'pooled' ELSE ride_status END,
          updated_at = NOW()
      WHERE id = ${rideId}
    `;
    return;
  }

  const store = getDevStore();
  const target = store.rides.find((r) => r.id === rideId);
  if (target) {
    target.isPooled = true;
    target.poolGroupId = poolGroupId;
    if (target.rideStatus === 'requested') target.rideStatus = 'pooled';
  }
}

export async function ensureReturnTasksForCompletedRide(ride: RideRecord): Promise<void> {
  const existing = await listReturnTasks();
  if (existing.some((t) => t.rideId === ride.id)) return;

  const returnDist = Number(Math.max(2, ride.distanceKm * 0.65).toFixed(1));
  const parcelTask: ReturnTaskRecord = {
    id: `parcel_${ride.id}`,
    driverId: ride.driverId ?? 'drv_ramesh',
    rideId: ride.id,
    clusterId: ride.clusterId,
    taskType: 'parcel_delivery',
    originLabel: ride.dropLabel,
    destinationLabel: ride.pickupLabel,
    distanceKm: returnDist,
    detourKm: 0.6,
    earningInr: calculateParcelFareInr(returnDist),
    routeNote: `Return parcel along ${ride.dropLabel} → ${ride.pickupLabel} (${ride.corridor})`,
    status: 'available',
    acceptedAt: null,
    completedAt: null,
  };
  const sharedReturnTask: ReturnTaskRecord = {
    id: `shared_${ride.id}`,
    driverId: ride.driverId ?? 'drv_ramesh',
    rideId: ride.id,
    clusterId: ride.clusterId,
    taskType: 'shared_return_ride',
    originLabel: ride.dropLabel,
    destinationLabel: ride.pickupLabel,
    distanceKm: Number(ride.distanceKm.toFixed(1)),
    detourKm: 0.9,
    earningInr: calculateSharedReturnFareInr(ride.distanceKm),
    routeNote: `Return passenger request along ${ride.corridor} · avoids empty return`,
    status: 'available',
    acceptedAt: null,
    completedAt: null,
  };

  const sql = await getNeonSql();
  if (sql) {
    for (const t of [parcelTask, sharedReturnTask]) {
      await sql`
        INSERT INTO return_tasks (id, driver_id, ride_id, cluster_id, task_type, origin_label, destination_label, distance_km, detour_km, earning_inr, route_note, status)
        VALUES (${t.id}, ${t.driverId}, ${t.rideId}, ${t.clusterId}, ${t.taskType}, ${t.originLabel}, ${t.destinationLabel}, ${t.distanceKm}, ${t.detourKm}, ${t.earningInr}, ${t.routeNote}, ${t.status})
        ON CONFLICT (id) DO NOTHING
      `;
    }
    return;
  }

  getDevStore().returnTasks.unshift(parcelTask, sharedReturnTask);
}

export async function updateRideStatus(
  rideId: string,
  rideStatus: RideStatus,
  driverId?: string | null,
  cancelReason?: string | null
): Promise<RideRecord | null> {
  const sql = await getNeonSql();
  if (sql) {
    await sql`
      UPDATE rides
      SET ride_status = ${rideStatus},
          payment_status = CASE WHEN ${rideStatus} = 'completed' THEN 'paid' ELSE payment_status END,
          driver_id = COALESCE(${driverId ?? null}, driver_id),
          cancel_reason = COALESCE(${cancelReason ?? null}, cancel_reason),
          updated_at = NOW()
      WHERE id = ${rideId}
    `;
    const updated = await getRideById(rideId);
    if (updated && rideStatus === 'completed') {
      await ensureReturnTasksForCompletedRide(updated);
    }
    return updated;
  }

  const store = getDevStore();
  const ride = store.rides.find((r) => r.id === rideId);
  if (!ride) return null;
  ride.rideStatus = rideStatus;
  if (rideStatus === 'completed') {
    ride.paymentStatus = 'paid';
  }
  if (cancelReason !== undefined) {
    ride.cancelReason = cancelReason;
  }
  if (driverId) {
    ride.driverId = driverId;
    const driver = store.drivers.find((d) => d.id === driverId);
    ride.driverName = driver?.name;
    ride.driverPhone = driver?.phone;
    ride.vehicleNumber = driver?.vehicleNumber;
  }
  if (rideStatus === 'completed') {
    await ensureReturnTasksForCompletedRide(ride);
  }
  return ride;
}

export async function rateRide(params: {
  rideId: string;
  riderUserId: string;
  rating: number;
  comment?: string;
}): Promise<RideRecord | null> {
  const cleanComment = params.comment?.trim() || null;
  const sql = await getNeonSql();
  if (sql) {
    await sql`
      UPDATE rides
      SET rating = ${params.rating},
          rating_comment = ${cleanComment},
          updated_at = NOW()
      WHERE id = ${params.rideId} AND rider_user_id = ${params.riderUserId}
    `;
    return getRideById(params.rideId);
  }

  const store = getDevStore();
  const ride = store.rides.find(
    (r) => r.id === params.rideId && r.riderUserId === params.riderUserId
  );
  if (!ride) return null;
  ride.rating = params.rating;
  ride.ratingComment = cleanComment;
  return ride;
}

export async function recordPaymentAttempt(payment: PaymentRecord): Promise<void> {
  const sql = await getNeonSql();
  if (sql) {
    await sql`
      INSERT INTO payments (
        id, booking_id, rider_user_id, provider,
        stripe_session_id, stripe_payment_intent_id, amount_inr, currency, status, verified_at
      )
      VALUES (
        ${payment.id}, ${payment.bookingId}, ${payment.riderUserId}, ${payment.provider},
        ${payment.stripeSessionId}, ${payment.stripePaymentIntentId}, ${payment.amountInr}, ${payment.currency}, ${payment.status}, ${payment.verifiedAt}
      )
    `;
    return;
  }

  getDevStore().payments.unshift(payment);
}

export async function markBookingPaid(params: {
  bookingId: string;
  stripeSessionId?: string | null;
  stripePaymentIntentId?: string | null;
}): Promise<RideRecord | null> {
  const sql = await getNeonSql();
  const nowIso = new Date().toISOString();

  if (sql) {
    await sql`
      UPDATE rides
      SET payment_status = 'paid', updated_at = NOW()
      WHERE id = ${params.bookingId}
    `;
    if (params.stripeSessionId || params.stripePaymentIntentId) {
      await sql`
        UPDATE payments
        SET status = 'succeeded',
            stripe_payment_intent_id = COALESCE(${params.stripePaymentIntentId ?? null}, stripe_payment_intent_id),
            verified_at = ${nowIso}
        WHERE booking_id = ${params.bookingId}
          AND (${params.stripeSessionId ?? null} IS NULL OR stripe_session_id = ${params.stripeSessionId ?? null})
      `;
    }
    return getRideById(params.bookingId);
  }

  const store = getDevStore();
  const ride = store.rides.find((r) => r.id === params.bookingId);
  if (!ride) return null;
  ride.paymentStatus = 'paid';
  for (const p of store.payments) {
    if (
      p.bookingId === params.bookingId &&
      (!params.stripeSessionId || p.stripeSessionId === params.stripeSessionId)
    ) {
      p.status = 'succeeded';
      p.stripePaymentIntentId = params.stripePaymentIntentId ?? p.stripePaymentIntentId;
      p.verifiedAt = nowIso;
    }
  }
  return ride;
}

export async function listReturnTasks(): Promise<ReturnTaskRecord[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT * FROM return_tasks ORDER BY status ASC, earning_inr DESC
    `) as Record<string, unknown>[];
    return rows.map(mapReturnTaskRow);
  }

  return [...getDevStore().returnTasks];
}

export async function transitionReturnTaskStatus(
  taskId: string,
  fromStatus: ReturnTaskRecord['status'],
  toStatus: ReturnTaskRecord['status']
): Promise<ReturnTaskRecord | null> {
  const sql = await getNeonSql();
  const nowIso = new Date().toISOString();

  if (sql) {
    const rows = (await sql`
      UPDATE return_tasks
      SET status = ${toStatus},
          accepted_at = CASE WHEN ${toStatus} = 'accepted' THEN ${nowIso}::timestamptz ELSE accepted_at END,
          completed_at = CASE WHEN ${toStatus} = 'completed' THEN ${nowIso}::timestamptz ELSE completed_at END
      WHERE id = ${taskId} AND status = ${fromStatus}
      RETURNING *
    `) as Record<string, unknown>[];
    return rows[0] ? mapReturnTaskRow(rows[0]) : null;
  }

  const store = getDevStore();
  const task = store.returnTasks.find((t) => t.id === taskId && t.status === fromStatus);
  if (!task) return null;
  task.status = toStatus;
  if (toStatus === 'accepted') task.acceptedAt = nowIso;
  if (toStatus === 'completed') task.completedAt = nowIso;
  return task;
}

export async function listDriverRideBoard(): Promise<RideRecord[]> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT r.*, d.name AS driver_name, d.vehicle_number, COALESCE(NULLIF(r.driver_phone, ''), d.phone) AS driver_phone
      FROM rides r
      LEFT JOIN drivers d ON d.id = r.driver_id
      WHERE r.ride_status IN ('requested', 'pooled', 'accepted', 'in_progress', 'completed')
        AND r.id NOT IN ('TRIP-RN-2026-1039', 'TRIP-RN-2026-1038', 'TRIP-RN-2026-1035')
      ORDER BY r.created_at DESC
      LIMIT 30
    `) as Record<string, unknown>[];
    return rows.map(mapRideRow);
  }

  return getDevStore().rides
    .filter((r) => r.rideStatus !== 'cancelled' && !SEEDED_HISTORY_IDS.has(r.id))
    .slice(0, 30);
}

/**
 * Keeps simulated demo drivers near the active user's location (within ~3 km)
 * when the demo drivers are still in the default seed zone (> 25 km away),
 * while leaving user-registered driver profiles untouched.
 */
export async function localizeDemoDriversNear(lat: number, lng: number): Promise<void> {
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT id, current_lat, current_lng FROM drivers
      WHERE id IN ('drv_ramesh', 'drv_priya', 'drv_anil', 'drv_karthik')
    `) as Record<string, unknown>[];
    for (const row of rows) {
      const id = String(row.id);
      const offset = SEED_DRIVER_OFFSETS[id];
      if (!offset) continue;
      const dist = haversineKm(Number(row.current_lat), Number(row.current_lng), lat, lng);
      if (dist > 25) {
        const nextLat = Number((lat + offset.dLat).toFixed(5));
        const nextLng = Number((lng + offset.dLng).toFixed(5));
        await sql`
          UPDATE drivers
          SET current_lat = ${nextLat},
              current_lng = ${nextLng},
              current_cluster_id = ${offset.clusterId},
              updated_at = NOW()
          WHERE id = ${id}
        `;
      }
    }
    return;
  }

  const store = getDevStore();
  for (const driver of store.drivers) {
    const offset = SEED_DRIVER_OFFSETS[driver.id];
    if (!offset) continue;
    const dist = haversineKm(driver.currentLat, driver.currentLng, lat, lng);
    if (dist > 25) {
      driver.currentLat = Number((lat + offset.dLat).toFixed(5));
      driver.currentLng = Number((lng + offset.dLng).toFixed(5));
      driver.currentClusterId = offset.clusterId;
    }
  }
}

export async function getDriverForUser(userId: string): Promise<DriverProfile | null> {
  const driverId = `drv_user_${userId.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28)}`;
  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      SELECT * FROM drivers WHERE user_id = ${userId} OR id = ${driverId} LIMIT 1
    `) as Record<string, unknown>[];
    return rows[0] ? mapDriverRow(rows[0]) : null;
  }

  const store = getDevStore();
  return store.drivers.find((d) => d.id === driverId) ?? null;
}

export async function upsertDriverForUser(input: {
  userId: string;
  name: string;
  phone: string;
  vehicleType: RideTierId;
  vehicleNumber: string;
  lat: number;
  lng: number;
  isAvailable?: boolean;
}): Promise<DriverProfile> {
  const driverId = `drv_user_${input.userId.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28)}`;
  const seatCapacity =
    input.vehicleType === 'bike'
      ? 1
      : input.vehicleType === 'auto'
        ? 3
        : input.vehicleType === 'xl'
          ? 6
          : 4;
  const clusterId = 'central-zone';
  const available = input.isAvailable ?? true;

  const sql = await getNeonSql();
  if (sql) {
    const rows = (await sql`
      INSERT INTO drivers (
        id, user_id, name, phone, vehicle_type, vehicle_number, seat_capacity,
        current_cluster_id, current_lat, current_lng, is_available, likely_empty_return
      )
      VALUES (
        ${driverId}, ${input.userId}, ${input.name}, ${input.phone},
        ${input.vehicleType}, ${input.vehicleNumber}, ${seatCapacity},
        ${clusterId}, ${input.lat}, ${input.lng}, ${available}, TRUE
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        phone = CASE WHEN EXCLUDED.phone <> '' THEN EXCLUDED.phone ELSE drivers.phone END,
        vehicle_type = EXCLUDED.vehicle_type,
        vehicle_number = EXCLUDED.vehicle_number,
        seat_capacity = EXCLUDED.seat_capacity,
        current_lat = EXCLUDED.current_lat,
        current_lng = EXCLUDED.current_lng,
        is_available = EXCLUDED.is_available,
        updated_at = NOW()
      RETURNING *
    `) as Record<string, unknown>[];
    return mapDriverRow(rows[0]);
  }

  const store = getDevStore();
  const existing = store.drivers.find((d) => d.id === driverId);
  if (existing) {
    existing.name = input.name;
    if (input.phone) existing.phone = input.phone;
    existing.vehicleType = input.vehicleType;
    existing.vehicleNumber = input.vehicleNumber;
    existing.seatCapacity = seatCapacity;
    existing.currentLat = input.lat;
    existing.currentLng = input.lng;
    existing.isAvailable = available;
    return existing;
  }

  const created: DriverProfile = {
    id: driverId,
    name: input.name,
    phone: input.phone,
    vehicleType: input.vehicleType,
    vehicleNumber: input.vehicleNumber,
    seatCapacity,
    currentClusterId: clusterId,
    currentLat: input.lat,
    currentLng: input.lng,
    isAvailable: available,
    likelyEmptyReturn: true,
  };
  store.drivers.unshift(created);
  return created;
}
