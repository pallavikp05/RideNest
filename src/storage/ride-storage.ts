import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PaymentMethod } from '@/constants/rides';

export type SavedRide = {
  id: string;
  from: string;
  to: string;
  driver: string;
  price: string;
  date: string;
  rideName: string;
  paymentMethod: PaymentMethod;
};

function getStorageKey(userId: string) {
  return `@ridenest/rides/${encodeURIComponent(userId)}`;
}

function isSavedRide(value: unknown): value is SavedRide {
  if (!value || typeof value !== 'object') return false;

  const ride = value as Record<string, unknown>;
  return (
    typeof ride.id === 'string' &&
    typeof ride.from === 'string' &&
    typeof ride.to === 'string' &&
    typeof ride.driver === 'string' &&
    typeof ride.price === 'string' &&
    typeof ride.rideName === 'string' &&
    typeof ride.date === 'string' &&
    Number.isFinite(Date.parse(ride.date)) &&
    (ride.paymentMethod === 'card' || ride.paymentMethod === 'cash')
  );
}

export async function getSavedRides(userId: string): Promise<SavedRide[]> {
  const storedRides = await AsyncStorage.getItem(getStorageKey(userId));
  if (!storedRides) return [];

  let parsedRides: unknown;
  try {
    parsedRides = JSON.parse(storedRides);
  } catch {
    throw new Error('Saved ride history is damaged and could not be loaded.');
  }

  if (!Array.isArray(parsedRides) || !parsedRides.every(isSavedRide)) {
    throw new Error('Saved ride history has an invalid format and could not be loaded.');
  }

  return parsedRides;
}

export async function saveRide(userId: string, ride: SavedRide): Promise<void> {
  const rides = await getSavedRides(userId);
  const updatedRides = [ride, ...rides.filter((savedRide) => savedRide.id !== ride.id)];
  await AsyncStorage.setItem(getStorageKey(userId), JSON.stringify(updatedRides));
}
