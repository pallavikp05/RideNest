import { create } from 'zustand';

import type { AppLanguage } from '@/constants/i18n';
import type { PaymentMethod, RideTierId } from '@/constants/rides';
import {
  DEFAULT_RURAL_ROUTE,
  type DriverProfile,
  type PlaceSuggestion,
  type VillageCluster,
} from '@/constants/rural';
import type { ReturnTaskRecord, RideRecord, UserRole } from '@/server/db';
import type { DirectionsApiResponse, HealthResponse } from '@/services/api';
import {
  loadDemoSession,
  loadDriverEarnings,
  loadLanguagePreference,
  loadPendingDriverDraft,
  loadPortalRolePreference,
  saveDriverEarnings,
  saveLanguagePreference,
  type PersistedDriverEarnings,
} from '@/utils/portal-storage';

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
  hasHydratedClient: boolean;
  language: AppLanguage;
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
  rideEarnings: number;
  parcelEarnings: number;
  sharedEarnings: number;
  totalEarnings: number;
  completedRideCount: number;
  completedParcelCount: number;
  completedSharedCount: number;
  completedRideIds: string[];
  completedParcelIds: string[];
  completedSharedIds: string[];
  skippedTaskIds: string[];
  hydrateFromStorage: () => void;
  setLanguage: (language: AppLanguage) => void;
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
  onCompleteRide: (rideFare: number, rideId?: string) => void;
  onCompleteParcel: (parcelFare: number, taskId?: string) => void;
  onCompleteSharedReturn: (sharedFare: number, taskId?: string) => void;
  onSkipReturnTask: (taskId: string) => void;
  syncDriverEarningsFromServer: (rides: RideRecord[], tasks: ReturnTaskRecord[]) => void;
  resetBookingDraft: () => void;
};

export const useRideStore = create<RideStore>((set) => ({
  hasHydratedClient: false,
  language: 'en',
  userRole: 'rider',
  demoSession: null,
  intendedPortalRole: null,
  pendingDriverRegistration: null,
  serviceHealth: null,
  pickup: DEFAULT_RURAL_ROUTE.pickup,
  destination: DEFAULT_RURAL_ROUTE.destination,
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
  paymentMethod: 'cash',
  activeBooking: null,
  rideHistory: [],
  rideEarnings: 0,
  parcelEarnings: 0,
  sharedEarnings: 0,
  totalEarnings: 0,
  completedRideCount: 0,
  completedParcelCount: 0,
  completedSharedCount: 0,
  completedRideIds: [],
  completedParcelIds: [],
  completedSharedIds: [],
  skippedTaskIds: [],
  hydrateFromStorage: () =>
    set((state) => {
      if (state.hasHydratedClient) return state;
      const savedDemo = loadDemoSession();
      const savedPortal = loadPortalRolePreference();
      const savedDraft = loadPendingDriverDraft();
      const savedLang = loadLanguagePreference();
      const savedEarnings = loadDriverEarnings();
      return {
        hasHydratedClient: true,
        language: savedLang ?? state.language,
        demoSession: state.demoSession ?? savedDemo,
        intendedPortalRole: state.intendedPortalRole ?? savedPortal,
        pendingDriverRegistration: state.pendingDriverRegistration ?? savedDraft,
        userRole: savedDemo?.role ?? state.userRole,
        ...(savedEarnings
          ? {
              rideEarnings: savedEarnings.rideEarnings,
              parcelEarnings: savedEarnings.parcelEarnings,
              sharedEarnings: savedEarnings.sharedEarnings,
              totalEarnings:
                savedEarnings.rideEarnings +
                savedEarnings.parcelEarnings +
                savedEarnings.sharedEarnings,
              completedRideCount: savedEarnings.completedRideCount,
              completedParcelCount: savedEarnings.completedParcelCount,
              completedSharedCount: savedEarnings.completedSharedCount,
              completedRideIds: savedEarnings.completedRideIds ?? [],
              completedParcelIds: savedEarnings.completedParcelIds ?? [],
              completedSharedIds: savedEarnings.completedSharedIds ?? [],
              skippedTaskIds: savedEarnings.skippedTaskIds ?? [],
            }
          : {}),
      };
    }),
  setLanguage: (language) => {
    saveLanguagePreference(language);
    set({ language });
  },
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
  onCompleteRide: (rideFare, rideId) =>
    set((state) => {
      if (rideId && state.completedRideIds.includes(rideId)) return state;
      const rideEarnings = state.rideEarnings + Math.max(0, rideFare);
      const totalEarnings = rideEarnings + state.parcelEarnings + state.sharedEarnings;
      const next: PersistedDriverEarnings = {
        rideEarnings,
        parcelEarnings: state.parcelEarnings,
        sharedEarnings: state.sharedEarnings,
        totalEarnings,
        completedRideCount: state.completedRideCount + 1,
        completedParcelCount: state.completedParcelCount,
        completedSharedCount: state.completedSharedCount,
        completedRideIds: rideId ? [...state.completedRideIds, rideId] : state.completedRideIds,
        completedParcelIds: state.completedParcelIds,
        completedSharedIds: state.completedSharedIds,
        skippedTaskIds: state.skippedTaskIds,
      };
      saveDriverEarnings(next);
      return next;
    }),
  onCompleteParcel: (parcelFare, taskId) =>
    set((state) => {
      if (taskId && state.completedParcelIds.includes(taskId)) return state;
      const parcelEarnings = state.parcelEarnings + Math.max(0, parcelFare);
      const totalEarnings = state.rideEarnings + parcelEarnings + state.sharedEarnings;
      const next: PersistedDriverEarnings = {
        rideEarnings: state.rideEarnings,
        parcelEarnings,
        sharedEarnings: state.sharedEarnings,
        totalEarnings,
        completedRideCount: state.completedRideCount,
        completedParcelCount: state.completedParcelCount + 1,
        completedSharedCount: state.completedSharedCount,
        completedRideIds: state.completedRideIds,
        completedParcelIds: taskId
          ? [...state.completedParcelIds, taskId]
          : state.completedParcelIds,
        completedSharedIds: state.completedSharedIds,
        skippedTaskIds: state.skippedTaskIds,
      };
      saveDriverEarnings(next);
      return next;
    }),
  onCompleteSharedReturn: (sharedFare, taskId) =>
    set((state) => {
      if (taskId && state.completedSharedIds.includes(taskId)) return state;
      const sharedEarnings = state.sharedEarnings + Math.max(0, sharedFare);
      const totalEarnings = state.rideEarnings + state.parcelEarnings + sharedEarnings;
      const next: PersistedDriverEarnings = {
        rideEarnings: state.rideEarnings,
        parcelEarnings: state.parcelEarnings,
        sharedEarnings,
        totalEarnings,
        completedRideCount: state.completedRideCount,
        completedParcelCount: state.completedParcelCount,
        completedSharedCount: state.completedSharedCount + 1,
        completedRideIds: state.completedRideIds,
        completedParcelIds: state.completedParcelIds,
        completedSharedIds: taskId
          ? [...state.completedSharedIds, taskId]
          : state.completedSharedIds,
        skippedTaskIds: state.skippedTaskIds,
      };
      saveDriverEarnings(next);
      return next;
    }),
  onSkipReturnTask: (taskId) =>
    set((state) => {
      if (state.skippedTaskIds.includes(taskId)) return state;
      const next: PersistedDriverEarnings = {
        rideEarnings: state.rideEarnings,
        parcelEarnings: state.parcelEarnings,
        sharedEarnings: state.sharedEarnings,
        totalEarnings: state.rideEarnings + state.parcelEarnings + state.sharedEarnings,
        completedRideCount: state.completedRideCount,
        completedParcelCount: state.completedParcelCount,
        completedSharedCount: state.completedSharedCount,
        completedRideIds: state.completedRideIds,
        completedParcelIds: state.completedParcelIds,
        completedSharedIds: state.completedSharedIds,
        skippedTaskIds: [...state.skippedTaskIds, taskId],
      };
      saveDriverEarnings(next);
      return next;
    }),
  syncDriverEarningsFromServer: (rides, tasks) =>
    set((state) => {
      let rideEarnings = state.rideEarnings;
      let parcelEarnings = state.parcelEarnings;
      let sharedEarnings = state.sharedEarnings;
      let completedRideCount = state.completedRideCount;
      let completedParcelCount = state.completedParcelCount;
      let completedSharedCount = state.completedSharedCount;
      const completedRideIds = [...state.completedRideIds];
      const completedParcelIds = [...state.completedParcelIds];
      const completedSharedIds = [...state.completedSharedIds];
      const skippedTaskIds = [...state.skippedTaskIds];

      for (const ride of rides) {
        if (ride.rideStatus === 'completed' && !completedRideIds.includes(ride.id)) {
          completedRideIds.push(ride.id);
          rideEarnings += ride.fareInr;
          completedRideCount += 1;
        }
      }
      for (const task of tasks) {
        if (task.status === 'skipped' && !skippedTaskIds.includes(task.id)) {
          skippedTaskIds.push(task.id);
        }
        if (task.status === 'completed') {
          if (task.taskType === 'parcel_delivery' && !completedParcelIds.includes(task.id)) {
            completedParcelIds.push(task.id);
            parcelEarnings += task.earningInr;
            completedParcelCount += 1;
          } else if (
            task.taskType === 'shared_return_ride' &&
            !completedSharedIds.includes(task.id)
          ) {
            completedSharedIds.push(task.id);
            sharedEarnings += task.earningInr;
            completedSharedCount += 1;
          }
        }
      }

      const totalEarnings = rideEarnings + parcelEarnings + sharedEarnings;
      const next: PersistedDriverEarnings = {
        rideEarnings,
        parcelEarnings,
        sharedEarnings,
        totalEarnings,
        completedRideCount,
        completedParcelCount,
        completedSharedCount,
        completedRideIds,
        completedParcelIds,
        completedSharedIds,
        skippedTaskIds,
      };
      saveDriverEarnings(next);
      return next;
    }),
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
