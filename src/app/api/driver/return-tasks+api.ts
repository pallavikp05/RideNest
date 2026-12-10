import { requireAuthenticatedUser } from '@/server/auth';
import { getPersistenceMode, listReturnTasks, upsertUser } from '@/server/db';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver' && user.role !== 'both') {
    return Response.json(
      { error: 'Forbidden: driver role is required to view return-path tasks.' },
      { status: 403 }
    );
  }

  const tasks = await listReturnTasks();

  // Strictly count ONLY completed tasks as earned income; accepted tasks are pending.
  const earnedInr = tasks
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + t.earningInr, 0);
  const pendingInr = tasks
    .filter((t) => t.status === 'accepted')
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
      earnedInr,
      pendingInr,
      potentialAvailableInr,
      emptyKmConverted,
      note: 'Only accepted and completed return-path tasks count toward earned income.',
    },
    persistenceMode: getPersistenceMode(),
  });
}
