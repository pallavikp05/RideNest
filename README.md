# RideNest

RideNest is a rural ride-hailing app prototype built with Expo SDK 58, React Native, TypeScript, Expo Router, Clerk, Zustand and AsyncStorage. The rider and driver demo flows run with seeded sample data. External maps, server persistence and payments are kept clearly separate from the demo.

## Included flows

- Clerk email/password and Google sign-in from the existing auth screens.
- Rider home with foreground location permission and a clear fallback when permission is denied or location is unavailable.
- Destination entry, instant or advance booking (2–24 hours), vehicle selection, fare display and local demo booking history.
- Driver preview with ranked request examples, editable village clusters, an explainable pickup/empty-return/return-task score, 15-minute market/school/recent-booking demand estimate, trip accept/complete states, parcel and shared-return task acceptance, and earnings labelled as pending until completion.
- Side-by-side seeded comparison of nearest-driver and cluster matching using paid kilometres per trip, with formula and each scenario shown.
- Neon schema for roles, clusters, driver availability, rides, bookings, payments, return tasks and state events.

## Run locally

```sh
npm install
npx expo start
npx expo lint
npx tsc --noEmit
```

Set up `.env` from `.env.example`. The current workspace is offline, so the SDK-compatible `expo-location` dependency was added to the manifest but could not be downloaded into `node_modules` here. Run `npx expo install expo-location` when package registry access is available. The project also needs NativeWind before it can use the requested Tailwind styling system; current screens use React Native `StyleSheet` so the prototype remains buildable with the checked-in dependency set.

## Services and environment

- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`: Clerk publishable key. Configure Clerk email/password and Google OAuth in the Clerk dashboard.
- `CLERK_SECRET_KEY`: server-only Clerk key for verifying sessions in the deployed API.
- `DATABASE_URL`: server-only Neon PostgreSQL connection string. Apply [`database/schema.sql`](database/schema.sql) in the Neon SQL editor.
- `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`: restricted mobile Maps/Places key for native map rendering and place autocomplete.
- `GOOGLE_MAPS_API_KEY`: server-restricted key for Directions and server-side route/fare calculation.
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`: server-only Stripe keys. Verify webhook events before recording a successful payment.
- `EXPO_PUBLIC_API_ORIGIN`: deployed Expo API Routes origin used by native builds.

Never put Clerk secret, Neon connection, Google server, or Stripe secret keys in `EXPO_PUBLIC_*` variables. The local ride booking is explicitly a demo request: it does not assign a real driver or charge a card. The route card and fares are indicative placeholders until Directions API results are connected. Real Stripe Checkout/PaymentSheet and server-side payment verification are not implemented in this offline workspace. Do not treat local AsyncStorage ride history as a production database.

## Backend completion steps

The project is configured with Expo Router server output, but the current codebase has no working Neon/Stripe API routes yet. Before accepting real rides, implement and deploy authenticated Expo API Routes that verify Clerk tokens, derive rider/driver identity from the token, validate status transitions and fare server-side, write only through `DATABASE_URL`, query Google Places/Directions server-side, create Stripe intents, and mark payments paid only from a verified Stripe webhook. Apply role-aware row-level security and never accept client supplied payment state, fare or driver availability as authoritative.

Advance pooling policy represented in the demo is: same village cluster, same cardinal travel direction, no more than 30 minutes apart, and combined seat demand within vehicle capacity. Confirm route corridor overlap using live Directions polylines before offering a real shared fare. Fare must remain the original solo fare or lower when pooled.

The matching weights, cluster definitions, demand forecast rules, and comparison inputs are in [`src/constants/rural.ts`](src/constants/rural.ts). Demo data is illustrative and not evidence of live service performance.
