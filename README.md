# RideNest — Rural-Focused Ride-Hailing Application

RideNest is a cross-platform mobile and web ride-hailing application built for villages and small towns. It pairs a familiar rider booking experience with rural village-cluster driver matching, 2–24 hour advance ride pooling, 10–20 minute demand forecasting, and an empty-mile return-path profit converter.

## Tech Stack

- **Mobile & Web App**: React Native, Expo (SDK 58), TypeScript
- **Navigation**: Expo Router (file-based typed routes)
- **Styling**: NativeWind (Tailwind CSS)
- **Client State**: Zustand
- **Authentication**: Clerk (`@clerk/expo` + `@clerk/backend` JWT verification) with Email & Google Sign-In
- **Backend**: Expo API Routes (`src/app/api/*+api.ts`, WinterCG serverless functions)
- **Database**: Serverless PostgreSQL on Neon (`@neondatabase/serverless`)
- **Maps, Places & Routes**: Free OpenStreetMap (`react-native-maps` `UrlTile` on mobile, Leaflet + OpenStreetMap tiles on Web, Nominatim places/geocoding, and OSRM road routing — no Google Maps billing or API key required)
- **Payments**: Stripe (`stripe` Checkout Sessions + server-side verification & webhook handler)

## Key Features

### Rider Flow
- Email + password and Google OAuth authentication via Clerk.
- Current live location lookup via `expo-location` with graceful permission-denied fallback and manual **Pick on Map** support.
- Pickup & destination search via server-proxied **OpenStreetMap Nominatim** (`/api/maps/places` & `/api/maps/geocode`).
- Route, driver markers, and server-authoritative INR fare estimate via **OSRM OpenStreetMap Routing** (`/api/maps/directions`).
- **Instant** or **2–24 hour Advance Booking** with automatic shared-pool matching on compatible cluster/corridor/direction/time/capacity without increasing rider fares.
- **Stripe Checkout** payment flow with server-side `PaymentStatus` verification before marking bookings `paid`, plus Cash fallback when Stripe keys are not yet set.
- Persistent **Ride History** (`/my-rides`) and ride cancellation (`/api/bookings/[id]/cancel`).

### Driver & Rural Optimization Features
- **Village Cluster Matching**: Ranks available drivers using pickup distance, likelihood of avoiding an empty return trip, and availability of return-path tasks along the corridor.
- **10–20 Minute Cluster Demand Forecast** (`/api/rural/demand`): Editable rule-based forecast (`src/constants/rural.ts`) combining market days, school hours, and persisted recent bookings.
- **Empty-Mile Profit Converter** (`/api/driver/return-tasks`): Lists eligible **Parcel Delivery** and **Shared Return Ride** tasks with detour & earning info; strictly counts only completed tasks as earned income.
- **Nearest-Driver vs Cluster Comparison Demo** (`/rural-demo`): Side-by-side comparison measuring paid kilometres per trip across 4 shared seeded scenarios with transparent formula and assumptions.

## Environment Variables

Copy `.env.example` to `.env` and fill in your credentials. Never commit `.env`.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Client + Server | Clerk publishable key & JWKS verification |
| `EXPO_PUBLIC_API_ORIGIN` | Client (optional) | Deployed Expo API Routes origin |
| `CLERK_SECRET_KEY` | Server only | Clerk backend session verification |
| `DATABASE_URL` | Server only | Neon PostgreSQL connection string |
| `STRIPE_SECRET_KEY` | Server only | Stripe Checkout session creation & verification |
| `STRIPE_WEBHOOK_SECRET` | Server only | Stripe webhook signature verification |

> **Development / Demo Fallback Boundaries:** OpenStreetMap tiles, Nominatim geocoding/places, and OSRM routing require no API keys or billing (falling back cleanly to Haversine distance estimation if OSRM is unreachable offline). When `DATABASE_URL` or `STRIPE_SECRET_KEY` is omitted, RideNest activates clearly labeled development boundaries (in-memory store fallback and Cash payment option) and never claims simulated responses are live production results.

## Database Setup (Neon PostgreSQL)

1. Create a database in [Neon](https://neon.tech) and set `DATABASE_URL` in `.env`.
2. Run [`db/schema.sql`](db/schema.sql) and [`db/seed.sql`](db/seed.sql) in the Neon SQL Editor (or let `src/server/db.ts` bootstrap tables and seed clusters/drivers/return-tasks automatically on first API request).

## Run Locally

```bash
npm install
npx expo start
```

- Run **`npx expo start --web`** or press **`w`** for Web (starts Expo Router server + `/api/*` API routes on `http://localhost:8081` with free OpenStreetMap).
- Scan the QR code in **Expo Go** or run a development build (`npx expo run:android` / `npx expo run:ios`) for native `react-native-maps` OpenStreetMap rendering.

## Verification

```bash
npx tsc --noEmit
npx expo lint
```
