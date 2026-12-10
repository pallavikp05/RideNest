import { getPersistenceMode, isNeonConfigured } from '@/server/db';
import { isStripeConfigured } from '@/server/stripe';

export function GET() {
  return Response.json({
    service: 'RideNest API',
    persistenceMode: getPersistenceMode(),
    services: {
      clerkPublishableConfigured: Boolean(process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY),
      clerkSecretConfigured: Boolean(process.env.CLERK_SECRET_KEY),
      neonDatabaseConfigured: isNeonConfigured(),
      openStreetMapReady: true,
      stripeConfigured: isStripeConfigured(),
    },
  });
}
