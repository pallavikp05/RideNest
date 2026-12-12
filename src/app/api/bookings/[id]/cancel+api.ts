import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, updateRideStatus, upsertUser } from '@/server/db';
import { canTransitionRideStatus } from '@/server/validation';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const caller = await upsertUser(auth.user);
  if (caller.role === 'driver') {
    return Response.json(
      { error: 'Forbidden: Driver accounts cannot cancel Rider bookings.' },
      { status: 403 }
    );
  }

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

  let cancelReason: string | null = null;
  try {
    const body = (await request.json()) as { reason?: string };
    if (typeof body?.reason === 'string' && body.reason.trim()) {
      cancelReason = body.reason.trim().slice(0, 160);
    }
  } catch {
    // Optional JSON body
  }

  const updated = await updateRideStatus(booking.id, 'cancelled', undefined, cancelReason);
  return Response.json({
    booking: updated ? { ...updated, startOtp: updated.startOtp ? '****' : null } : null,
  });
}
