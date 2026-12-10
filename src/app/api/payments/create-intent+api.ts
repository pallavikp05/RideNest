import { getRideOption } from '@/constants/rides';
import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, recordPaymentAttempt } from '@/server/db';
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
  if (!bookingId) {
    return Response.json({ error: 'bookingId is required.' }, { status: 400 });
  }

  const booking = await getRideById(bookingId);
  if (!booking) {
    return Response.json({ error: 'Booking not found.' }, { status: 404 });
  }
  if (booking.riderUserId !== auth.user.userId) {
    return Response.json(
      { error: 'Forbidden: booking belongs to a different user.' },
      { status: 403 }
    );
  }
  if (booking.rideStatus === 'cancelled') {
    return Response.json({ error: 'Cannot pay for a cancelled ride.' }, { status: 409 });
  }
  if (booking.paymentStatus === 'paid') {
    return Response.json({ error: 'Booking is already paid.' }, { status: 409 });
  }

  const stripe = getStripeClient();
  if (!stripe) {
    return Response.json(
      {
        configured: false,
        mode: 'stripe_unconfigured',
        error:
          'STRIPE_SECRET_KEY is not configured on the server. Add STRIPE_SECRET_KEY to enable real Stripe Checkout, or choose Cash payment.',
      },
      { status: 503 }
    );
  }

  const origin =
    typeof body.returnOrigin === 'string' && body.returnOrigin.startsWith('http')
      ? body.returnOrigin
      : new URL(request.url).origin;

  const option = getRideOption(booking.rideTier);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        price_data: {
          currency: 'inr',
          unit_amount: booking.fareInr * 100,
          product_data: {
            name: `RideNest ${option?.name ?? booking.rideTier} (${booking.bookingType})`,
            description: `${booking.pickupLabel} → ${booking.dropLabel}`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      bookingId: booking.id,
      riderUserId: auth.user.userId,
    },
    success_url: `${origin}/(home)/booking-success?bookingId=${encodeURIComponent(
      booking.id
    )}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/(home)/book-ride?cancelled=1`,
  });

  await recordPaymentAttempt({
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    bookingId: booking.id,
    riderUserId: auth.user.userId,
    provider: 'stripe',
    stripeSessionId: session.id,
    stripePaymentIntentId:
      typeof session.payment_intent === 'string' ? session.payment_intent : null,
    amountInr: booking.fareInr,
    currency: 'inr',
    status: 'created',
    verifiedAt: null,
    createdAt: new Date().toISOString(),
  });

  return Response.json({
    configured: true,
    mode: 'stripe_checkout',
    sessionId: session.id,
    checkoutUrl: session.url,
  });
}
