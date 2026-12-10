import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, listAvailableDrivers, updateRideStatus, upsertUser } from '@/server/db';
import { canTransitionRideStatus } from '@/server/validation';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver' && user.role !== 'both') {
    return Response.json(
      { error: 'Forbidden: driver role is required to accept ride requests.' },
      { status: 403 }
    );
  }

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Ride ID is required.' }, { status: 400 });
  }

  const ride = await getRideById(id);
  if (!ride) {
    return Response.json({ error: 'Ride request not found.' }, { status: 404 });
  }

  if (!canTransitionRideStatus(ride.rideStatus, 'accepted')) {
    return Response.json(
      { error: `Cannot accept ride from '${ride.rideStatus}' state.` },
      { status: 409 }
    );
  }

  const availableDrivers = await listAvailableDrivers();
  const matchedDriver =
    availableDrivers.find((d) => d.id === ride.driverId) ?? availableDrivers[0];

  if (!matchedDriver) {
    return Response.json({ error: 'No available driver found to assign.' }, { status: 409 });
  }

  const updated = await updateRideStatus(ride.id, 'accepted', matchedDriver.id);
  return Response.json({ ride: updated });
}
