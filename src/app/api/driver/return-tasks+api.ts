import { requireAuthenticatedUser } from '@/server/auth';
import {
  getPersistenceMode,
  listDriverRideBoard,
  listReturnTasks,
  upsertUser,
} from '@/server/db';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver') {
    return Response.json(
      { error: 'Forbidden: driver role is required to view return-path tasks.' },
      { status: 403 }
    );
  }

  const [tasks, rides] = await Promise.all([listReturnTasks(), listDriverRideBoard()]);

  const completedRides = rides.filter((r) => r.rideStatus === 'completed');
  const rideEarningsInr = completedRides.reduce((sum, r) => sum + r.fareInr, 0);

  const parcelEarnedInr = tasks
    .filter((t) => t.taskType === 'parcel_delivery' && t.status === 'completed')
    .reduce((sum, t) => sum + t.earningInr, 0);

  const sharedEarnedInr = tasks
    .filter((t) => t.taskType === 'shared_return_ride' && t.status === 'completed')
    .reduce((sum, t) => sum + t.earningInr, 0);

  const earnedInr = parcelEarnedInr + sharedEarnedInr;
  const totalEarningsInr = rideEarningsInr + earnedInr;

  // Pending includes accepted return tasks AND available shared return tasks shown for acceptance
  const pendingInr = tasks
    .filter(
      (t) =>
        t.status === 'accepted' ||
        (t.taskType === 'shared_return_ride' && t.status === 'available')
    )
    .reduce((sum, t) => sum + t.earningInr, 0);

  const potentialAvailableInr = tasks
    .filter((t) => t.status === 'available')
    .reduce((sum, t) => sum + t.earningInr, 0);

  const emptyKmConverted = Number(
    tasks
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + t.distanceKm, 0)
      .toFixed(1)
  );

  return Response.json({
    tasks,
    earningsSummary: {
      rideEarningsInr,
      parcelEarnedInr,
      sharedEarnedInr,
      totalEarningsInr,
      earnedInr,
      pendingInr,
      potentialAvailableInr,
      emptyKmConverted,
      note: 'Return-path tasks are extra earnings on top of your ride fare. Your ride fare is already added to Total Earnings above.',
    },
    persistenceMode: getPersistenceMode(),
  });
}
