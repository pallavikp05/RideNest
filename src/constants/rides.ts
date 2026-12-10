export type RideTierId = 'bike' | 'auto' | 'car' | 'xl';

export type RideOption = {
  id: RideTierId;
  name: string;
  subtitle: string;
  eta: string;
  baseFareInr: number;
  perKmInr: number;
  perMinInr: number;
  capacity: number;
  seats: string;
  mark: string;
  icon: string;
};

export const RIDE_OPTIONS: readonly RideOption[] = [
  {
    id: 'bike',
    name: 'Bike',
    subtitle: 'Quick solo hops across village roads',
    eta: '4 min',
    baseFareInr: 20,
    perKmInr: 7,
    perMinInr: 1,
    capacity: 1,
    seats: '1 seat',
    mark: 'B',
    icon: '🏍️',
  },
  {
    id: 'auto',
    name: 'Auto',
    subtitle: 'Everyday rural rides & market trips',
    eta: '6 min',
    baseFareInr: 35,
    perKmInr: 11,
    perMinInr: 1.5,
    capacity: 3,
    seats: '1–3 seats',
    mark: 'A',
    icon: '🛺',
  },
  {
    id: 'car',
    name: 'Car',
    subtitle: 'Comfortable sedan · advance pool eligible',
    eta: '8 min',
    baseFareInr: 55,
    perKmInr: 15,
    perMinInr: 2,
    capacity: 4,
    seats: '1–4 seats',
    mark: 'C',
    icon: '🚗',
  },
  {
    id: 'xl',
    name: 'Nest XL',
    subtitle: '6-seater van for families & shared pools',
    eta: '10 min',
    baseFareInr: 75,
    perKmInr: 19,
    perMinInr: 2.5,
    capacity: 6,
    seats: '1–6 seats',
    mark: 'X',
    icon: '🚐',
  },
] as const;

export type PaymentMethod = 'stripe' | 'cash';

export function getRideOption(id: string | undefined): RideOption | undefined {
  return RIDE_OPTIONS.find((ride) => ride.id === id);
}

/**
 * Deterministic server-authoritative fare calculation in INR.
 * Pooling never increases the rider's fare.
 */
export function calculateServerFareInr(
  tierId: RideTierId,
  distanceKm: number,
  durationMin: number
): number {
  const option = getRideOption(tierId) ?? RIDE_OPTIONS[1];
  const safeDistance = Math.max(1, distanceKm);
  const safeDuration = Math.max(3, durationMin);
  return Math.round(
    option.baseFareInr + safeDistance * option.perKmInr + safeDuration * option.perMinInr
  );
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount)}`;
}
