import { create } from 'zustand';

import type { PaymentMethod, RideTierId } from '@/constants/rides';
import type { DriverProfile, PlaceSuggestion, VillageCluster } from '@/constants/rural';
import type { RideRecord, UserRole } from '@/server/db';
import type { DirectionsApiResponse, HealthResponse } from '@/services/api';

export type SelectedLocation = {
  label: string;
  lat: number;
  lng: number;
  source: 'gps' | 'osm_nominatim' | 'map_pin';
};

export type Coordinates = {
  lat: number;
  lng: number;
};

export type PendingDriverRegistration = {
  name: string;
  phone: string;
  vehicleType: RideTierId;
  vehicleNumber: string;
};

export type DemoSession = {
  token: string;
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  mode: string;
};

type RideStore = {
  userRole: UserRole;
  demoSession: DemoSession | null;
  intendedPortalRole: 'rider' | 'driver' | null;
  pendingDriverRegistration: PendingDriverRegistration | null;
  serviceHealth: HealthResponse | null;
  pickup: SelectedLocation | null;
  destination: SelectedLocation | null;
  liveLocation: Coordinates | null;
  nearbyDrivers: DriverProfile[];
  localClusters: VillageCluster[];
  locationPermissionState: 'checking' | 'granted' | 'denied';
  locationStatusMessage: string;
  routeQuote: DirectionsApiResponse | null;
  selectedTier: RideTierId;
  seatsRequested: number;
  bookingType: 'instant' | 'advance';
  hoursAhead: number;
  paymentMethod: PaymentMethod;
  activeBooking: RideRecord | null;
  rideHistory: RideRecord[];
  setUserRole: (role: UserRole) => void;
  setDemoSession: (session: DemoSession | null) => void;
  setIntendedPortalRole: (role: 'rider' | 'driver' | null) => void;
  setPendingDriverRegistration: (reg: PendingDriverRegistration | null) => void;
  setServiceHealth: (health: HealthResponse) => void;
  setPickup: (pickup: SelectedLocation | null) => void;
  setDestination: (destination: SelectedLocation | null) => void;
  setLiveLocation: (coords: Coordinates | null) => void;
  setNearbyDrivers: (drivers: DriverProfile[]) => void;
  setLocalClusters: (clusters: VillageCluster[]) => void;
  setDestinationFromPlace: (place: PlaceSuggestion | null) => void;
  setLocationStatus: (state: 'checking' | 'granted' | 'denied', message: string) => void;
  swapPickupAndDestination: () => void;
  setRouteQuote: (quote: DirectionsApiResponse | null) => void;
  setSelectedTier: (tier: RideTierId) => void;
  setSeatsRequested: (seats: number) => void;
  setBookingType: (bookingType: 'instant' | 'advance') => void;
  setHoursAhead: (hours: number) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setActiveBooking: (booking: RideRecord | null) => void;
  setRideHistory: (rides: RideRecord[]) => void;
  resetBookingDraft: () => void;
};

export const useRideStore = create<RideStore>((set) => ({
  userRole: 'rider',
  demoSession: null,
  intendedPortalRole: null,
  pendingDriverRegistration: null,
  serviceHealth: null,
  pickup: null,
  destination: null,
  liveLocation: null,
  nearbyDrivers: [],
  localClusters: [],
  locationPermissionState: 'checking',
  locationStatusMessage: 'Checking GPS permission…',
  routeQuote: null,
  selectedTier: 'auto',
  seatsRequested: 1,
  bookingType: 'instant',
  hoursAhead: 2,
  paymentMethod: 'stripe',
  activeBooking: null,
  rideHistory: [],
  setUserRole: (userRole) => set({ userRole }),
  setDemoSession: (demoSession) => set({ demoSession }),
  setIntendedPortalRole: (intendedPortalRole) => set({ intendedPortalRole }),
  setPendingDriverRegistration: (pendingDriverRegistration) =>
    set({ pendingDriverRegistration }),
  setServiceHealth: (serviceHealth) => set({ serviceHealth }),
  setPickup: (pickup) => set({ pickup }),
  setDestination: (destination) => set({ destination }),
  setLiveLocation: (liveLocation) => set({ liveLocation }),
  setNearbyDrivers: (nearbyDrivers) => set({ nearbyDrivers }),
  setLocalClusters: (localClusters) => set({ localClusters }),
  setDestinationFromPlace: (place) =>
    set({
      destination: place
        ? {
            label: place.primaryText,
            lat: place.lat,
            lng: place.lng,
            source: 'osm_nominatim',
          }
        : null,
    }),
  setLocationStatus: (locationPermissionState, locationStatusMessage) =>
    set({ locationPermissionState, locationStatusMessage }),
  swapPickupAndDestination: () =>
    set((state) => ({
      pickup: state.destination,
      destination: state.pickup,
      routeQuote: null,
    })),
  setRouteQuote: (routeQuote) => set({ routeQuote }),
  setSelectedTier: (selectedTier) => set({ selectedTier }),
  setSeatsRequested: (seatsRequested) =>
    set({ seatsRequested: Math.max(1, Math.min(6, seatsRequested)) }),
  setBookingType: (bookingType) => set({ bookingType }),
  setHoursAhead: (hoursAhead) =>
    set({ hoursAhead: Math.max(2, Math.min(24, Math.round(hoursAhead))) }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }),
  setActiveBooking: (activeBooking) => set({ activeBooking }),
  setRideHistory: (rideHistory) => set({ rideHistory }),
  resetBookingDraft: () =>
    set({
      destination: null,
      routeQuote: null,
      selectedTier: 'auto',
      seatsRequested: 1,
      bookingType: 'instant',
      hoursAhead: 2,
    }),
}));
