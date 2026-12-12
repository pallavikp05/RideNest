import Constants from 'expo-constants';
import { Platform } from 'react-native';

import type { PaymentMethod, RideTierId } from '@/constants/rides';
import type {
  ClusterDemandForecast,
  DriverMatchScore,
  DriverProfile,
  PlaceSuggestion,
  VillageCluster,
  comparePaidKm,
} from '@/constants/rural';
import type { ReturnTaskRecord, RideRecord, UserRecord, UserRole } from '@/server/db';
import type { DirectionsResult } from '@/server/osm-maps';

function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_ORIGIN?.trim();
  if (configured && !configured.includes('your-ridenest-api.example')) {
    return configured.replace(/\/$/, '');
  }
  if (Platform.OS === 'web') {
    return '';
  }
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:8081`;
  }
  return 'http://localhost:8081';
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    token?: string | null;
  } = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Unexpected non-JSON response (${response.status})`);
  }

  if (!response.ok) {
    const message =
      typeof json.error === 'string'
        ? json.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return json as T;
}

export type HealthResponse = {
  service: string;
  persistenceMode: 'neon_postgres' | 'dev_memory_fallback';
  services: {
    clerkPublishableConfigured: boolean;
    clerkSecretConfigured: boolean;
    neonDatabaseConfigured: boolean;
    openStreetMapReady: boolean;
    stripeConfigured: boolean;
  };
};

export type RouteEstimateOption = {
  tierId: RideTierId;
  name: string;
  icon: string;
  seats: string;
  capacity: number;
  eta: string;
  fareInr: number;
  poolEligible: boolean;
  poolMatchRideId: string | null;
  poolRuleSummary: string;
};

export type DirectionsApiResponse = {
  directions: DirectionsResult;
  advanceOnly?: boolean;
  cluster: {
    id: string;
    name: string;
    corridor: string;
    direction: 'north' | 'south' | 'east' | 'west';
  };
  estimates: RouteEstimateOption[];
  topDriverMatch: DriverMatchScore | null;
  rankedDrivers: DriverMatchScore[];
};

export type DriverBoardRide = RideRecord & {
  clusterScore: number;
  scoreExplanation: string;
  scoreBreakdown: {
    pickupKm: number;
    proximityScore: number;
    emptyReturnBonus: number;
    returnTaskBonus: number;
  } | null;
};

export type ReturnTasksResponse = {
  tasks: ReturnTaskRecord[];
  earningsSummary: {
    rideEarningsInr?: number;
    parcelEarnedInr?: number;
    sharedEarnedInr?: number;
    totalEarningsInr?: number;
    earnedInr: number;
    pendingInr: number;
    potentialAvailableInr: number;
    emptyKmConverted: number;
    note: string;
  };
  persistenceMode: 'neon_postgres' | 'dev_memory_fallback';
};

export const RideNestApi = {
  getHealth: () => apiRequest<HealthResponse>('/api/health'),

  getMe: (token: string | null) =>
    apiRequest<{ user: UserRecord; persistenceMode: string }>('/api/users/me', { token }),

  setRole: (token: string | null, role: UserRole) =>
    apiRequest<{ user: UserRecord }>('/api/users/role', {
      method: 'POST',
      body: { role },
      token,
    }),

  updateProfile: (
    token: string | null,
    payload: {
      fullName?: string;
      phone?: string;
      locationLabel?: string;
      address?: string;
      locationLat?: number | null;
      locationLng?: number | null;
    }
  ) =>
    apiRequest<{ user: UserRecord }>('/api/users/profile', {
      method: 'POST',
      body: payload,
      token,
    }),

  searchPlaces: (token: string | null, query: string, biasLat?: number, biasLng?: number) => {
    const params = new URLSearchParams({ q: query });
    if (biasLat !== undefined && biasLng !== undefined) {
      params.set('lat', String(biasLat));
      params.set('lng', String(biasLng));
    }
    return apiRequest<{
      configured: boolean;
      predictions: PlaceSuggestion[];
      source: 'osm_nominatim';
      warning?: string;
    }>(`/api/maps/places?${params.toString()}`, { token });
  },

  reverseGeocode: (token: string | null, lat: number, lng: number) =>
    apiRequest<{ label: string; source: 'osm_nominatim' | 'coordinates_fallback' }>(
      `/api/maps/geocode?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
      { token }
    ),

  getNearbyDrivers: (token: string | null, lat?: number, lng?: number, area?: string) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lng !== undefined) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    if (area) params.set('area', area);
    const qs = params.toString();
    return apiRequest<{
      drivers: DriverProfile[];
      clusters: VillageCluster[];
      persistenceMode: string;
    }>(`/api/drivers/nearby${qs ? `?${qs}` : ''}`, { token });
  },

  registerDriverProfile: (
    token: string | null,
    payload: {
      name: string;
      phone: string;
      vehicleType: RideTierId;
      vehicleNumber: string;
      lat?: number;
      lng?: number;
      area?: string;
      isAvailable?: boolean;
    }
  ) =>
    apiRequest<{ user: UserRecord | null; driver: DriverProfile; clusters: VillageCluster[] }>(
      '/api/drivers/register',
      {
        method: 'POST',
        body: payload,
        token,
      }
    ),

  sendMobileOtp: (phone: string) =>
    apiRequest<{ sent: boolean; phone: string; mode: string; devOtp: string; message: string }>(
      '/api/auth/mobile-otp',
      {
        method: 'POST',
        body: { action: 'send', phone },
      }
    ),

  verifyMobileOtp: (
    phone: string,
    otp: string,
    details?: { name?: string; role?: 'rider' | 'driver'; email?: string }
  ) =>
    apiRequest<{
      verified: boolean;
      phone: string;
      mode: string;
      demoSessionToken?: string;
      user?: UserRecord | null;
    }>('/api/auth/mobile-otp', {
      method: 'POST',
      body: { action: 'verify', phone, otp, ...details },
    }),

  createDemoEmailSession: (payload: {
    email: string;
    password: string;
    fullName?: string;
    role?: 'rider' | 'driver';
  }) =>
    apiRequest<{
      mode: string;
      demoSessionToken: string;
      user: UserRecord | null;
    }>('/api/auth/demo-session', {
      method: 'POST',
      body: payload,
    }),

  getDirectionsAndFares: (
    token: string | null,
    payload: {
      pickupLat: number;
      pickupLng: number;
      dropLat: number;
      dropLng: number;
      pickupLabel: string;
      dropLabel: string;
      bookingType: 'instant' | 'advance';
      hoursAhead?: number;
      seatsRequested: number;
    }
  ) =>
    apiRequest<DirectionsApiResponse>('/api/maps/directions', {
      method: 'POST',
      body: payload,
      token,
    }),

  getBookings: (token: string | null) =>
    apiRequest<{ rides: RideRecord[]; persistenceMode: string }>('/api/bookings', { token }),

  createBooking: (
    token: string | null,
    payload: {
      pickupLabel: string;
      pickupLat: number;
      pickupLng: number;
      dropLabel: string;
      dropLat: number;
      dropLng: number;
      rideTier: RideTierId;
      seatsRequested: number;
      bookingType: 'instant' | 'advance';
      hoursAhead?: number;
      paymentMethod: PaymentMethod;
    }
  ) =>
    apiRequest<{
      booking: RideRecord;
      topDriverMatch: DriverMatchScore | null;
      rankedDrivers: DriverMatchScore[];
      persistenceMode: string;
    }>('/api/bookings', {
      method: 'POST',
      body: payload,
      token,
    }),

  cancelBooking: (token: string | null, bookingId: string, reason?: string) =>
    apiRequest<{ booking: RideRecord }>(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: 'POST',
      body: reason ? { reason } : {},
      token,
    }),

  rateBooking: (token: string | null, bookingId: string, rating: number, comment?: string) =>
    apiRequest<{ booking: RideRecord }>(`/api/bookings/${encodeURIComponent(bookingId)}/rate`, {
      method: 'POST',
      body: { rating, comment: comment ?? '' },
      token,
    }),

  createStripeCheckout: (token: string | null, bookingId: string, returnOrigin?: string) =>
    apiRequest<{
      configured: boolean;
      mode: string;
      sessionId?: string;
      checkoutUrl?: string;
      error?: string;
    }>('/api/payments/create-intent', {
      method: 'POST',
      body: { bookingId, returnOrigin },
      token,
    }),

  verifyStripePayment: (token: string | null, bookingId: string, sessionId: string) =>
    apiRequest<{ verified: boolean; booking: RideRecord }>('/api/payments/verify', {
      method: 'POST',
      body: { bookingId, sessionId },
      token,
    }),

  getDemandForecast: (token: string | null, lat?: number, lng?: number, area?: string) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lng !== undefined) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    if (area) params.set('area', area);
    const qs = params.toString();
    return apiRequest<{
      horizonMinutes: string;
      recommendedCluster: ClusterDemandForecast | null;
      forecasts: ClusterDemandForecast[];
      persistenceMode: string;
    }>(`/api/rural/demand${qs ? `?${qs}` : ''}`, { token });
  },

  getDriverRequests: (token: string | null, lat?: number, lng?: number) => {
    const params = new URLSearchParams();
    if (lat !== undefined && lng !== undefined) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
    }
    const qs = params.toString();
    return apiRequest<{
      driver: DriverProfile | null;
      requests: DriverBoardRide[];
      persistenceMode: string;
    }>(`/api/driver/requests${qs ? `?${qs}` : ''}`, { token });
  },

  acceptDriverRide: (token: string | null, rideId: string) =>
    apiRequest<{ ride: RideRecord }>(`/api/driver/requests/${encodeURIComponent(rideId)}/accept`, {
      method: 'POST',
      token,
    }),

  updateDriverRideStatus: (
    token: string | null,
    rideId: string,
    status: 'in_progress' | 'completed',
    otp?: string
  ) =>
    apiRequest<{ ride: RideRecord }>(`/api/driver/requests/${encodeURIComponent(rideId)}/status`, {
      method: 'POST',
      body: otp !== undefined ? { status, otp } : { status },
      token,
    }),

  getReturnTasks: (token: string | null) =>
    apiRequest<ReturnTasksResponse>('/api/driver/return-tasks', { token }),

  acceptReturnTask: (token: string | null, taskId: string) =>
    apiRequest(`/api/driver/return-tasks/${encodeURIComponent(taskId)}/accept`, {
      method: 'POST',
      token,
    }),

  completeReturnTask: (token: string | null, taskId: string) =>
    apiRequest<{ task: ReturnTaskRecord }>(`/api/driver/return-tasks/${encodeURIComponent(taskId)}/complete`, {
      method: 'POST',
      token,
    }),

  skipReturnTask: (token: string | null, taskId: string) =>
    apiRequest<{ task: ReturnTaskRecord }>(`/api/driver/return-tasks/${encodeURIComponent(taskId)}/skip`, {
      method: 'POST',
      token,
    }),

  getComparisonDemo: () => apiRequest<ReturnType<typeof comparePaidKm>>('/api/demo/comparison'),
};
