import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, rateRide, upsertUser } from '@/server/db';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const caller = await upsertUser(auth.user);
  if (caller.role === 'driver') {
    return Response.json(
      { error: 'Driver accounts cannot rate rider bookings.' },
      { status: 403 }
    );
  }

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Booking id is required.' }, { status: 400 });
  }

  let body: { rating?: number; comment?: string };
  try {
    body = (await request.json()) as { rating?: number; comment?: string };
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const stars = Number(body.rating);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return Response.json({ error: 'Rating must be a whole number from 1 to 5.' }, { status: 400 });
  }

  const ride = await getRideById(id);
  if (!ride) {
    return Response.json({ error: 'Booking not found.' }, { status: 404 });
  }
  if (ride.riderUserId !== auth.user.userId) {
    return Response.json({ error: 'You do not have permission to rate this booking.' }, { status: 403 });
  }
  if (ride.rideStatus !== 'completed') {
    return Response.json(
      { error: 'You can only rate a driver after the ride is completed.' },
      { status: 409 }
    );
  }

  const updated = await rateRide({
    rideId: ride.id,
    riderUserId: auth.user.userId,
    rating: stars,
    comment: typeof body.comment === 'string' ? body.comment.slice(0, 300) : '',
  });
  if (!updated) {
    return Response.json({ error: 'Unable to save driver rating.' }, { status: 500 });
  }

  return Response.json({
    booking: { ...updated, startOtp: updated.startOtp ? '****' : null },
  });
}
