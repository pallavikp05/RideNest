export type RideTierId = 'bike' | 'auto' | 'car' | 'xl';

export type RideOption = {
  id: RideTierId;
  name: string;
  subtitle: string;
  eta: string;
  baseFareInr: number;
  perKmInr: number;
  capacity: number;
  seats: string;
  mark: string;
  icon: string;
};

/**
 * Unified RideNest rural pricing formula:
 * - Bike: Base ₹40 + ₹12/km
 * - Auto: Base ₹50 + ₹14/km
 * - Car:  Base ₹80 + ₹16/km
 */
export const RIDE_OPTIONS: readonly RideOption[] = [
  {
    id: 'bike',
    name: 'Bike',
    subtitle: 'Base ₹40 + ₹12/km · Quick rural hops',
    eta: '4 min',
    baseFareInr: 40,
    perKmInr: 12,
    capacity: 1,
    seats: '1 seat',
    mark: 'B',
    icon: '🏍️',
  },
  {
    id: 'auto',
    name: 'Auto',
    subtitle: 'Base ₹50 + ₹14/km · Everyday market trips',
    eta: '6 min',
    baseFareInr: 50,
    perKmInr: 14,
    capacity: 3,
    seats: '1–3 seats',
    mark: 'A',
    icon: '🛺',
  },
  {
    id: 'car',
    name: 'Car',
    subtitle: 'Base ₹80 + ₹16/km · Comfort & shared pools',
    eta: '8 min',
    baseFareInr: 80,
    perKmInr: 16,
    capacity: 4,
    seats: '1–4 seats',
    mark: 'C',
    icon: '🚗',
  },
] as const;

export type PaymentMethod = 'stripe' | 'cash';

export function getRideOption(id: string | undefined): RideOption | undefined {
  return RIDE_OPTIONS.find((ride) => ride.id === id);
}

/**
 * Single deterministic RideNest fare formula in INR:
 * Base + (distanceKm * perKmRate).
 * Pooling never increases the rider's fare.
 */
export function calculateServerFareInr(
  tierId: RideTierId,
  distanceKm: number,
  _durationMin?: number
): number {
  const option = getRideOption(tierId) ?? RIDE_OPTIONS[1];
  const safeDistance = Math.max(1, distanceKm);
  return Math.round(option.baseFareInr + safeDistance * option.perKmInr);
}

/** Parcel task fare = 60% of Auto fare for same distance. */
export function calculateParcelFareInr(distanceKm: number): number {
  return Math.round(calculateServerFareInr('auto', distanceKm) * 0.6);
}

/** Shared return ride fare = 50% of Auto fare for same distance. */
export function calculateSharedReturnFareInr(distanceKm: number): number {
  return Math.round(calculateServerFareInr('auto', distanceKm) * 0.5);
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount)}`;
}
