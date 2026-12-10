import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, markBookingPaid } from '@/server/db';
import { getStripeClient } from '@/server/stripe';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const bookingId = typeof body.bookingId === 'string' ? body.bookingId.trim() : '';
  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';

  if (!bookingId || !sessionId) {
    return Response.json(
      { error: 'bookingId and Stripe sessionId are required for verification.' },
      { status: 400 }
    );
  }

  const booking = await getRideById(bookingId);
  if (!booking) {
    return Response.json({ error: 'Booking not found.' }, { status: 404 });
  }
  if (booking.riderUserId !== auth.user.userId) {
    return Response.json({ error: 'Forbidden: booking belongs to another user.' }, { status: 403 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return Response.json(
      {
        error: 'STRIPE_SECRET_KEY is not configured; cannot verify Stripe payment server-side.',
      },
      { status: 503 }
    );
  }

  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.metadata?.bookingId !== booking.id) {
    return Response.json({ error: 'Stripe session does not match this booking.' }, { status: 400 });
  }
  if (session.payment_status !== 'paid') {
    return Response.json(
      {
        verified: false,
        paymentStatus: session.payment_status,
        error: `Stripe reports payment status '${session.payment_status}', not 'paid'.`,
      },
      { status: 402 }
    );
  }
  if ((session.amount_total ?? 0) !== booking.fareInr * 100) {
    return Response.json(
      { error: 'Stripe paid amount does not match server booking fare.' },
      { status: 400 }
    );
  }

  const updated = await markBookingPaid({
    bookingId: booking.id,
    stripeSessionId: session.id,
    stripePaymentIntentId:
      typeof session.payment_intent === 'string' ? session.payment_intent : null,
  });

  return Response.json({
    verified: true,
    booking: updated,
  });
}
