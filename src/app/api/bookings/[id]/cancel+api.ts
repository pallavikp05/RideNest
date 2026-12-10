import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, updateRideStatus } from '@/server/db';
import { canTransitionRideStatus } from '@/server/validation';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Booking ID is required.' }, { status: 400 });
  }

  const booking = await getRideById(id);
  if (!booking) {
    return Response.json({ error: 'Booking not found.' }, { status: 404 });
  }

  if (booking.riderUserId !== auth.user.userId) {
    return Response.json(
      { error: 'Forbidden: you can only cancel your own bookings.' },
      { status: 403 }
    );
  }

  if (!canTransitionRideStatus(booking.rideStatus, 'cancelled')) {
    return Response.json(
      { error: `Cannot cancel a ride in '${booking.rideStatus}' state.` },
      { status: 409 }
    );
  }

  const updated = await updateRideStatus(booking.id, 'cancelled');
  return Response.json({ booking: updated });
}
