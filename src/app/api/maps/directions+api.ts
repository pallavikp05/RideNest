import { RIDE_OPTIONS, calculateServerFareInr } from '@/constants/rides';
import {
  areBookingsPoolCompatible,
  buildLocalClusters,
  inferClusterAndCorridor,
  scoreDriverForRequest,
} from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import {
  listAvailableDrivers,
  listOpenAdvanceRides,
  listReturnTasks,
  localizeDemoDriversNear,
} from '@/server/db';
import { computeDirections } from '@/server/osm-maps';
import { isFiniteNumber, isValidBookingType, isValidLatLng, validateAdvanceHours } from '@/server/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { pickupLat, pickupLng, dropLat, dropLng, pickupLabel, dropLabel, bookingType, hoursAhead, seatsRequested } =
    body;

  if (
    !isFiniteNumber(pickupLat) ||
    !isFiniteNumber(pickupLng) ||
    !isFiniteNumber(dropLat) ||
    !isFiniteNumber(dropLng) ||
    !isValidLatLng(pickupLat, pickupLng) ||
    !isValidLatLng(dropLat, dropLng)
  ) {
    return Response.json({ error: 'Valid pickup and drop coordinates are required.' }, { status: 400 });
  }

  const type = isValidBookingType(bookingType) ? bookingType : 'instant';
  const validHours = type === 'advance' ? validateAdvanceHours(hoursAhead ?? 2) : null;
  if (type === 'advance' && validHours === null) {
    return Response.json(
      { error: 'Advance bookings must be scheduled between 2 and 24 hours ahead.' },
      { status: 400 }
    );
  }

  const seats =
    typeof seatsRequested === 'number' && Number.isInteger(seatsRequested) && seatsRequested >= 1 && seatsRequested <= 6
      ? seatsRequested
      : 1;

  const directions = await computeDirections(pickupLat, pickupLng, dropLat, dropLng);
  await localizeDemoDriversNear(pickupLat, pickupLng);

  const localClusters = buildLocalClusters(
    pickupLat,
    pickupLng,
    typeof pickupLabel === 'string' ? pickupLabel : undefined
  );

  const geo = inferClusterAndCorridor(
    pickupLat,
    pickupLng,
    dropLat,
    dropLng,
    typeof pickupLabel === 'string' ? pickupLabel : '',
    typeof dropLabel === 'string' ? dropLabel : ''
  );

  const cluster = localClusters.find((c) => c.id === geo.clusterId) ?? localClusters[0];

  const [openAdvanceRides, drivers, returnTasks] = await Promise.all([
    type === 'advance' ? listOpenAdvanceRides(geo.clusterId) : Promise.resolve([]),
    listAvailableDrivers(),
    listReturnTasks(),
  ]);

  const scheduledFor = new Date();
  if (validHours !== null) {
    scheduledFor.setHours(scheduledFor.getHours() + validHours);
  }

  const availableClusterTasks = returnTasks.filter(
    (task) => task.status === 'available' && task.clusterId === geo.clusterId
  ).length;

  const rankedDrivers = drivers
    .map((driver) =>
      scoreDriverForRequest(driver, pickupLat, pickupLng, geo.clusterId, availableClusterTasks)
    )
    .sort((a, b) => b.totalScore - a.totalScore);

  const estimates = RIDE_OPTIONS.map((option) => {
    const fareInr = calculateServerFareInr(option.id, directions.distanceKm, directions.durationMin);
    const compatiblePool =
      type === 'advance'
        ? openAdvanceRides.find((existing) =>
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

    return {
      tierId: option.id,
      name: option.name,
      icon: option.icon,
      seats: option.seats,
      capacity: option.capacity,
      eta: option.eta,
      fareInr,
      poolEligible: Boolean(compatiblePool),
      poolMatchRideId: compatiblePool?.id ?? null,
      poolRuleSummary: compatiblePool
        ? `Shared ride available with ${compatiblePool.pickupLabel} → ${compatiblePool.dropLabel} (${geo.corridor}, ${geo.direction}). Your price ₹${fareInr} is never increased by pooling.`
        : type === 'advance'
          ? `No existing advance match on ${geo.corridor} yet — your booking opens a shared slot.`
          : 'Instant ride · matched via rural cluster scoring.',
    };
  });

  return Response.json({
    directions,
    advanceOnly: directions.distanceKm > 50,
    cluster: {
      id: cluster.id,
      name: cluster.name,
      corridor: geo.corridor,
      direction: geo.direction,
    },
    estimates,
    topDriverMatch: rankedDrivers[0] ?? null,
    rankedDrivers: rankedDrivers.slice(0, 3),
  });
}
