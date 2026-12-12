import {
  calculateServerFareInr,
  getRideOption,
  type PaymentMethod,
} from '@/constants/rides';
import {
  areBookingsPoolCompatible,
  inferClusterAndCorridor,
  scoreDriverForRequest,
} from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import {
  createRide,
  generateBookingId,
  getPersistenceMode,
  listAvailableDrivers,
  listOpenAdvanceRides,
  listReturnTasks,
  listRidesForRider,
  markPartnerRidePooled,
  upsertUser,
  type RideRecord,
} from '@/server/db';
import { computeDirections } from '@/server/osm-maps';
import {
  isFiniteNumber,
  isValidBookingType,
  isValidLatLng,
  isValidPaymentMethod,
  isValidRideTier,
  sanitizeLabel,
  validateAdvanceHours,
} from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const caller = await upsertUser(auth.user);
  if (caller.role === 'driver') {
    return Response.json(
      { error: 'Forbidden: Driver accounts cannot book Rider trips for safety.' },
      { status: 403 }
    );
  }

  const user = await upsertUser(auth.user);
  if (user.role === 'driver') {
    return Response.json(
      { error: 'Forbidden: Driver accounts cannot access Rider bookings for safety.' },
      { status: 403 }
    );
  }
  const rides = await listRidesForRider(auth.user.userId);
  const maskedRides = rides.map((r) => ({
    ...r,
    startOtp: r.startOtp ? '****' : null,
  }));
  return Response.json({
    rides: maskedRides,
    persistenceMode: getPersistenceMode(),
  });
}

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const caller = await upsertUser(auth.user);
  if (caller.role === 'driver') {
    return Response.json(
      { error: 'Forbidden: Driver accounts cannot book Rider trips for safety.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const pickupLabel = sanitizeLabel(body.pickupLabel);
  const dropLabel = sanitizeLabel(body.dropLabel);
  const { pickupLat, pickupLng, dropLat, dropLng, rideTier, bookingType, hoursAhead, paymentMethod, seatsRequested } =
    body;

  if (!pickupLabel || !dropLabel) {
    return Response.json(
      { error: 'Pickup and drop-off locations are required.' },
      { status: 400 }
    );
  }
  if (
    !isFiniteNumber(pickupLat) ||
    !isFiniteNumber(pickupLng) ||
    !isFiniteNumber(dropLat) ||
    !isFiniteNumber(dropLng) ||
    !isValidLatLng(pickupLat, pickupLng) ||
    !isValidLatLng(dropLat, dropLng)
  ) {
    return Response.json(
      { error: 'Valid pickup and drop-off coordinates are required.' },
      { status: 400 }
    );
  }
  if (!isValidRideTier(rideTier)) {
    return Response.json({ error: 'Invalid ride tier selected.' }, { status: 400 });
  }
  if (!isValidBookingType(bookingType)) {
    return Response.json({ error: "Booking type must be 'instant' or 'advance'." }, { status: 400 });
  }

  const option = getRideOption(rideTier)!;
  const seats =
    typeof seatsRequested === 'number' && Number.isInteger(seatsRequested) && seatsRequested >= 1
      ? seatsRequested
      : 1;

  if (seats > option.capacity) {
    return Response.json(
      { error: `${option.name} supports up to ${option.capacity} seat(s).` },
      { status: 400 }
    );
  }

  let validHoursAhead: number | null = null;
  if (bookingType === 'advance') {
    validHoursAhead = validateAdvanceHours(hoursAhead);
    if (validHoursAhead === null) {
      return Response.json(
        { error: 'Advance bookings require an integer hour offset between 2 and 24 hours.' },
        { status: 400 }
      );
    }
  }

  const resolvedPaymentMethod: PaymentMethod = isValidPaymentMethod(paymentMethod)
    ? paymentMethod
    : 'cash';

  await upsertUser(auth.user);

  const directions = await computeDirections(pickupLat, pickupLng, dropLat, dropLng);
  if (directions.distanceKm > 50 && bookingType === 'instant') {
    return Response.json(
      {
        error:
          'Routes over 50 km require Advance Booking (2–24 hours). Instant booking is disabled for trips over 50 km.',
      },
      { status: 400 }
    );
  }
  const geo = inferClusterAndCorridor(
    pickupLat,
    pickupLng,
    dropLat,
    dropLng,
    pickupLabel,
    dropLabel
  );

  // Authoritative server-side fare computation (never trusts client price).
  const fareInr = calculateServerFareInr(rideTier, directions.distanceKm, directions.durationMin);

  const scheduledFor = new Date();
  if (validHoursAhead !== null) {
    scheduledFor.setHours(scheduledFor.getHours() + validHoursAhead);
  }

  const [openAdvanceRides, availableDrivers, returnTasks] = await Promise.all([
    bookingType === 'advance' ? listOpenAdvanceRides(geo.clusterId) : Promise.resolve([]),
    listAvailableDrivers(),
    listReturnTasks(),
  ]);

  const compatiblePartner =
    bookingType === 'advance'
      ? openAdvanceRides.find(
          (existing) =>
            existing.riderUserId !== auth.user!.userId &&
            areBookingsPoolCompatible(
              {
                clusterId: existing.clusterId,
                corridor: existing.corridor,
                direction: existing.direction,
                seatsRequested: existing.seatsRequested,
                scheduledForIso: existing.scheduledFor,
                bookingType: existing.bookingType,
              },
              {
                clusterId: geo.clusterId,
                corridor: geo.corridor,
                direction: geo.direction,
                seatsRequested: seats,
                scheduledForIso: scheduledFor.toISOString(),
                bookingType: 'advance',
              },
              option.capacity
            )
        )
      : undefined;

  let isPooled = false;
  let poolGroupId: string | null = null;
  let poolingExplanation = '';

  if (compatiblePartner) {
    isPooled = true;
    poolGroupId = compatiblePartner.poolGroupId ?? `pool_${geo.clusterId}_${Date.now()}`;
    poolingExplanation = `Pooled with ${compatiblePartner.pickupLabel} → ${compatiblePartner.dropLabel} (${geo.corridor}, ${geo.direction}, ${seats + compatiblePartner.seatsRequested}/${option.capacity} seats). Rider fare unchanged at ₹${fareInr}.`;
    await markPartnerRidePooled(compatiblePartner.id, poolGroupId);
  } else if (bookingType === 'advance') {
    poolGroupId = `pool_${geo.clusterId}_${geo.direction}_${validHoursAhead}h`;
    poolingExplanation = `Advance booking open for shared pooling along ${geo.corridor} (${geo.direction}).`;
  }

  const eligibleDrivers = availableDrivers.filter((d) => d.seatCapacity >= seats);
  const candidatePool = eligibleDrivers.length > 0 ? eligibleDrivers : availableDrivers;
  const availableClusterTasks = returnTasks.filter(
    (task) => task.status === 'available' && task.clusterId === geo.clusterId
  ).length;

  const rankedDrivers = candidatePool
    .map((driver) =>
      scoreDriverForRequest(driver, pickupLat, pickupLng, geo.clusterId, availableClusterTasks)
    )
    .sort((a, b) => b.totalScore - a.totalScore);

  const topDriver = rankedDrivers[0] ?? null;

  const newRide: RideRecord = {
    id: generateBookingId(),
    riderUserId: auth.user.userId,
    driverId: topDriver?.driver.id ?? null,
    driverPhone: topDriver?.driver.phone ?? '+91 98450 11223',
    clusterId: geo.clusterId,
    corridor: geo.corridor,
    direction: geo.direction,
    pickupLabel,
    pickupLat,
    pickupLng,
    dropLabel,
    dropLat,
    dropLng,
    distanceKm: directions.distanceKm,
    durationMin: directions.durationMin,
    routePolyline: directions.polyline,
    routeSource: directions.source,
    rideTier,
    seatsRequested: seats,
    bookingType,
    scheduledFor: scheduledFor.toISOString(),
    hoursAhead: validHoursAhead,
    isPooled,
    poolGroupId,
    poolingExplanation,
    fareInr,
    paymentMethod: resolvedPaymentMethod,
    paymentStatus: resolvedPaymentMethod === 'stripe' ? 'unpaid' : 'pending',
    rideStatus: isPooled ? 'pooled' : 'requested',
    startOtp: String(Math.floor(1000 + Math.random() * 9000)),
    matchScore: topDriver?.totalScore ?? 0,
    matchExplanation: topDriver?.explanation ?? 'Awaiting nearby cluster driver availability',
    createdAt: new Date().toISOString(),
  };

  const created = await createRide(newRide);

  return Response.json(
    {
      booking: { ...created, startOtp: created.startOtp ? '****' : null },
      topDriverMatch: topDriver,
      rankedDrivers: rankedDrivers.slice(0, 3),
      persistenceMode: getPersistenceMode(),
    },
    { status: 201 }
  );
}
