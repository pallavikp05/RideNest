import type { PaymentMethod, RideTierId } from '@/constants/rides';

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    isFiniteNumber(lat) &&
    isFiniteNumber(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isValidRideTier(value: unknown): value is RideTierId {
  return value === 'bike' || value === 'auto' || value === 'car' || value === 'xl';
}

export function isValidPaymentMethod(value: unknown): value is PaymentMethod {
  return value === 'stripe' || value === 'cash';
}

export function isValidBookingType(value: unknown): value is 'instant' | 'advance' {
  return value === 'instant' || value === 'advance';
}

export function isValidUserRole(value: unknown): value is 'rider' | 'driver' | 'both' {
  return value === 'rider' || value === 'driver' || value === 'both';
}

export function validateAdvanceHours(hoursAhead: unknown): number | null {
  if (typeof hoursAhead !== 'number' || !Number.isInteger(hoursAhead)) return null;
  if (hoursAhead < 2 || hoursAhead > 24) return null;
  return hoursAhead;
}

export function sanitizeLabel(value: unknown, maxLen = 140): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

export const LEGAL_RIDE_TRANSITIONS: Record<string, readonly string[]> = {
  requested: ['pooled', 'accepted', 'cancelled'],
  pooled: ['accepted', 'cancelled'],
  accepted: ['in_progress', 'cancelled'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
};

export function canTransitionRideStatus(fromStatus: string, toStatus: string): boolean {
  const allowed = LEGAL_RIDE_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}
