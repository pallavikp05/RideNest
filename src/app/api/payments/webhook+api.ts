import { markBookingPaid } from '@/server/db';
import { getStripeClient } from '@/server/stripe';

export async function POST(request: Request) {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';

  if (!stripe || !webhookSecret || webhookSecret.startsWith('whsec_your_')) {
    return Response.json(
      { error: 'Stripe webhook secret is not configured.' },
      { status: 503 }
    );
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return Response.json({ error: 'Missing stripe-signature header.' }, { status: 400 });
  }

  const rawBody = await request.text();
  try {
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const bookingId = session.metadata?.bookingId;
      if (bookingId && session.payment_status === 'paid') {
        await markBookingPaid({
          bookingId,
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === 'string' ? session.payment_intent : null,
        });
      }
    }
    return Response.json({ received: true });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Webhook signature verification failed.' },
      { status: 400 }
    );
  }
}
