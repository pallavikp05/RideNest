import { scoreDriverForRequest } from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import {
  getDriverForUser,
  getPersistenceMode,
  listAvailableDrivers,
  listDriverRideBoard,
  listReturnTasks,
  localizeDemoDriversNear,
  upsertUser,
} from '@/server/db';
import { isFiniteNumber, isValidLatLng } from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const url = new URL(request.url);
  const latParam = url.searchParams.get('lat');
  const lngParam = url.searchParams.get('lng');
  const lat = latParam !== null ? Number(latParam) : undefined;
  const lng = lngParam !== null ? Number(lngParam) : undefined;
  if (isFiniteNumber(lat) && isFiniteNumber(lng) && isValidLatLng(lat, lng)) {
    await localizeDemoDriversNear(lat, lng);
  }

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver' && user.role !== 'both') {
    return Response.json(
      { error: 'Forbidden: driver role is required to view driver ride requests.' },
      { status: 403 }
    );
  }

  const [rides, drivers, ownedDriver, returnTasks] = await Promise.all([
    listDriverRideBoard(),
    listAvailableDrivers(),
    getDriverForUser(auth.user.userId),
    listReturnTasks(),
  ]);

  const activeDriver = ownedDriver ?? drivers[0] ?? null;

  const enrichedRides = rides.map((ride) => {
    const clusterReturnTasks = returnTasks.filter(
      (task) => task.status === 'available' && task.clusterId === ride.clusterId
    ).length;

    const scored = activeDriver
      ? scoreDriverForRequest(
          activeDriver,
          ride.pickupLat,
          ride.pickupLng,
          ride.clusterId,
          clusterReturnTasks
        )
      : null;

    return {
      ...ride,
      startOtp: undefined,
      clusterScore: scored?.totalScore ?? ride.matchScore,
      scoreExplanation: scored?.explanation ?? ride.matchExplanation,
      scoreBreakdown: scored
        ? {
            pickupKm: scored.pickupKm,
            proximityScore: scored.proximityScore,
            emptyReturnBonus: scored.emptyReturnBonus,
            returnTaskBonus: scored.returnTaskBonus,
          }
        : null,
    };
  });

  enrichedRides.sort((a, b) => b.clusterScore - a.clusterScore);

  return Response.json({
    driver: activeDriver,
    requests: enrichedRides,
    persistenceMode: getPersistenceMode(),
  });
}
