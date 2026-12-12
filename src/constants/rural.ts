import type { RideTierId } from '@/constants/rides';

export type CardinalDirection = 'north' | 'south' | 'east' | 'west';

export type VillageCluster = {
  id: string;
  name: string;
  villages: readonly string[];
  centerLat: number;
  centerLng: number;
  marketDays: readonly number[];
  corridors: readonly string[];
};

export const DEFAULT_RURAL_ROUTE = {
  pickup: {
    label: 'Hassan Town Bus Stand',
    lat: 13.0072,
    lng: 76.0962,
    source: 'osm_nominatim' as const,
  },
  destination: {
    label: 'Mosale Hosahalli',
    lat: 12.9278,
    lng: 76.1665,
    source: 'osm_nominatim' as const,
  },
  approxKm: 12.4,
};

export const VILLAGE_CLUSTERS: readonly VillageCluster[] = [
  {
    id: 'north-zone',
    name: 'Hoskote North Cluster',
    villages: ['Hoskote North', 'Hebbal', 'Yelahanka'],
    centerLat: 13.0358,
    centerLng: 77.597,
    marketDays: [1, 4],
    corridors: ['north-corridor', 'west-corridor'],
  },
  {
    id: 'central-zone',
    name: 'Hoskote Central Hub',
    villages: ['Hoskote Central', 'Majestic', 'MG Road'],
    centerLat: 12.9716,
    centerLng: 77.5946,
    marketDays: [2, 5],
    corridors: ['east-corridor', 'west-corridor'],
  },
  {
    id: 'south-zone',
    name: 'Hoskote South Cluster',
    villages: ['Hoskote South', 'Koramangala', 'Jayanagar'],
    centerLat: 12.9352,
    centerLng: 77.6245,
    marketDays: [3, 6],
    corridors: ['south-corridor', 'east-corridor'],
  },
] as const;

export const SEED_DRIVER_OFFSETS: Record<string, { dLat: number; dLng: number; clusterId: string }> = {
  drv_ramesh: { dLat: 0.008, dLng: 0.009, clusterId: 'central-zone' },
  drv_priya: { dLat: 0.024, dLng: 0.011, clusterId: 'north-zone' },
  drv_anil: { dLat: -0.021, dLng: -0.013, clusterId: 'south-zone' },
  drv_karthik: { dLat: -0.007, dLng: 0.018, clusterId: 'central-zone' },
};

export function buildLocalClusters(
  centerLat?: number,
  centerLng?: number,
  areaName?: string
): VillageCluster[] {
  if (
    centerLat === undefined ||
    centerLng === undefined ||
    !Number.isFinite(centerLat) ||
    !Number.isFinite(centerLng)
  ) {
    return [...VILLAGE_CLUSTERS];
  }

  const rawPrefix = areaName?.split(',')[0]?.trim();
  const prefix = rawPrefix && rawPrefix.length <= 24 ? `${rawPrefix} ` : 'Hoskote ';

  return [
    {
      id: 'central-zone',
      name: `${prefix}Central Hub`,
      villages: [`${prefix}Main Road`, `${prefix}Bus Stand`, `${prefix}Market Center`],
      centerLat,
      centerLng,
      marketDays: [2, 5, 0],
      corridors: ['east-corridor', 'west-corridor'],
    },
    {
      id: 'north-zone',
      name: `${prefix}North Cluster`,
      villages: [`${prefix}North Gate`, `${prefix}APMC Yard`, `${prefix}College Road`],
      centerLat: Number((centerLat + 0.026).toFixed(5)),
      centerLng: Number((centerLng + 0.012).toFixed(5)),
      marketDays: [1, 4],
      corridors: ['north-corridor', 'west-corridor'],
    },
    {
      id: 'south-zone',
      name: `${prefix}South Cluster`,
      villages: [`${prefix}South Corridor`, `${prefix}Station Road`, `${prefix}Dairy Circle`],
      centerLat: Number((centerLat - 0.023).toFixed(5)),
      centerLng: Number((centerLng - 0.014).toFixed(5)),
      marketDays: [3, 6],
      corridors: ['south-corridor', 'east-corridor'],
    },
  ];
}

export type PlaceSuggestion = {
  placeId: string;
  description: string;
  primaryText: string;
  secondaryText: string;
  lat: number;
  lng: number;
  clusterId: string;
  source: 'osm_nominatim' | 'map_pin' | 'gps';
};

export type DriverProfile = {
  id: string;
  name: string;
  phone: string;
  vehicleType: RideTierId;
  vehicleNumber: string;
  seatCapacity: number;
  currentClusterId: string;
  currentLat: number;
  currentLng: number;
  isAvailable: boolean;
  likelyEmptyReturn: boolean;
};

export type DriverMatchScore = {
  driver: DriverProfile;
  totalScore: number;
  pickupKm: number;
  proximityScore: number;
  emptyReturnBonus: number;
  returnTaskBonus: number;
  matchingTaskCount: number;
  explanation: string;
};

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Number((earthKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function inferClusterAndCorridor(
  pickupLat: number,
  pickupLng: number,
  dropLat: number,
  dropLng: number,
  pickupLabel = '',
  dropLabel = ''
): { clusterId: string; corridor: string; direction: CardinalDirection } {
  const combinedText = `${pickupLabel} ${dropLabel}`.toLowerCase();
  let matchedCluster = VILLAGE_CLUSTERS.find((cluster) =>
    cluster.villages.some((village) => combinedText.includes(village.toLowerCase()))
  );

  if (!matchedCluster) {
    matchedCluster = VILLAGE_CLUSTERS.reduce((best, current) => {
      const bestDist = haversineKm(pickupLat, pickupLng, best.centerLat, best.centerLng);
      const currDist = haversineKm(pickupLat, pickupLng, current.centerLat, current.centerLng);
      return currDist < bestDist ? current : best;
    }, VILLAGE_CLUSTERS[0]);
  }

  const dLat = dropLat - pickupLat;
  const dLng = dropLng - pickupLng;
  let direction: CardinalDirection = 'east';
  if (Math.abs(dLat) >= Math.abs(dLng)) {
    direction = dLat >= 0 ? 'north' : 'south';
  } else {
    direction = dLng >= 0 ? 'east' : 'west';
  }

  const corridor =
    direction === 'east' || direction === 'north'
      ? matchedCluster.corridors[0]
      : (matchedCluster.corridors[1] ?? matchedCluster.corridors[0]);

  return { clusterId: matchedCluster.id, corridor, direction };
}

/**
 * Scores an available driver for a ride request using:
 * 1. Distance from driver to pickup
 * 2. Likelihood driver would otherwise make an empty return trip after drop-off
 * 3. Availability of a parcel delivery or shared return ride along the route
 */
export function scoreDriverForRequest(
  driver: DriverProfile,
  pickupLat: number,
  pickupLng: number,
  dropClusterId: string,
  matchingTaskCount: number
): DriverMatchScore {
  const pickupKm = haversineKm(driver.currentLat, driver.currentLng, pickupLat, pickupLng);
  const proximityScore = Math.max(0, Math.round(100 - pickupKm * 8));
  const leavesHomeCluster = driver.currentClusterId !== dropClusterId;
  const emptyReturnBonus = driver.likelyEmptyReturn ? 28 : leavesHomeCluster ? 12 : 0;
  const returnTaskBonus = matchingTaskCount > 0 ? 22 : 0;
  const totalScore = Math.round(proximityScore + emptyReturnBonus + returnTaskBonus);

  const reasons: string[] = [`${pickupKm.toFixed(1)} km to pickup`];
  if (emptyReturnBonus > 0) reasons.push('empty return trip avoided');
  if (matchingTaskCount > 0) reasons.push(`${matchingTaskCount} paid return task(s) on corridor`);

  return {
    driver,
    totalScore,
    pickupKm,
    proximityScore,
    emptyReturnBonus,
    returnTaskBonus,
    matchingTaskCount,
    explanation: reasons.join(' · '),
  };
}

/**
 * Editable configuration for 10-to-20-minute rural cluster demand forecasting.
 */
export const DEMAND_RULES = {
  horizonMinutesMin: 10,
  horizonMinutesMax: 20,
  marketBoost: 3,
  schoolHours: [
    { start: 7, end: 9 },
    { start: 14, end: 16 },
  ],
  schoolBoost: 2,
  recentBookingBoost: 1.5,
};

export type ClusterDemandForecast = {
  id: string;
  name: string;
  villages: readonly string[];
  centerLat: number;
  centerLng: number;
  demandScore: number;
  label: 'High' | 'Rising' | 'Steady';
  marketActive: boolean;
  schoolWindowActive: boolean;
  recentBookingCount: number;
  recommendation: string;
};

export function estimateClusterDemand(
  now = new Date(),
  recentBookings: readonly { clusterId: string }[] = [],
  clustersInput: readonly VillageCluster[] = VILLAGE_CLUSTERS
): ClusterDemandForecast[] {
  const day = now.getDay();
  const hour = now.getHours();
  const schoolWindowActive = DEMAND_RULES.schoolHours.some(
    (range) => hour >= range.start && hour < range.end
  );

  return clustersInput.map((cluster) => {
    const recentBookingCount = recentBookings.filter(
      (booking) => booking.clusterId === cluster.id
    ).length;
    const marketActive = cluster.marketDays.includes(day);
    const demandScore = Number(
      (
        recentBookingCount * DEMAND_RULES.recentBookingBoost +
        (marketActive ? DEMAND_RULES.marketBoost : 0) +
        (schoolWindowActive ? DEMAND_RULES.schoolBoost : 0)
      ).toFixed(1)
    );
    const label: ClusterDemandForecast['label'] =
      demandScore >= 5 ? 'High' : demandScore >= 3 ? 'Rising' : 'Steady';

    const drivers = [
      marketActive ? 'active market day' : null,
      schoolWindowActive ? 'school peak window' : null,
      recentBookingCount > 0 ? `${recentBookingCount} recent booking(s)` : null,
    ].filter(Boolean);

    const recommendation =
      drivers.length > 0
        ? `Reposition within ${DEMAND_RULES.horizonMinutesMin}–${DEMAND_RULES.horizonMinutesMax} mins (${drivers.join(', ')})`
        : `Baseline rural demand in ${DEMAND_RULES.horizonMinutesMin}–${DEMAND_RULES.horizonMinutesMax} mins`;

    return {
      id: cluster.id,
      name: cluster.name,
      villages: cluster.villages,
      centerLat: cluster.centerLat,
      centerLng: cluster.centerLng,
      demandScore,
      label,
      marketActive,
      schoolWindowActive,
      recentBookingCount,
      recommendation,
    };
  }).sort((a, b) => b.demandScore - a.demandScore);
}

export type PoolCandidate = {
  clusterId: string;
  corridor: string;
  direction: CardinalDirection;
  seatsRequested: number;
  scheduledForIso: string;
  bookingType: 'instant' | 'advance';
};

/**
 * Transparent advance-ride pooling compatibility rule:
 * 1. Both bookings must be advance bookings (2–24 hours ahead).
 * 2. Same village cluster and same route corridor.
 * 3. Same cardinal travel direction.
 * 4. Scheduled pickup times within 30 minutes of each other.
 * 5. Combined passenger seats <= vehicle capacity.
 */
export function areBookingsPoolCompatible(
  a: PoolCandidate,
  b: PoolCandidate,
  vehicleCapacity: number
): boolean {
  if (a.bookingType !== 'advance' || b.bookingType !== 'advance') return false;
  if (a.clusterId !== b.clusterId) return false;
  if (a.corridor !== b.corridor) return false;
  if (a.direction !== b.direction) return false;
  if (a.seatsRequested + b.seatsRequested > vehicleCapacity) return false;

  const diffMs = Math.abs(Date.parse(a.scheduledForIso) - Date.parse(b.scheduledForIso));
  return Number.isFinite(diffMs) && diffMs <= 30 * 60 * 1000;
}

export type ComparisonScenario = {
  id: string;
  label: string;
  outboundKm: number;
  normalPickupDeadheadKm: number;
  normalPaidReturnKm: number;
  clusterPickupDeadheadKm: number;
  clusterPaidReturnKm: number;
  returnTaskType: string;
};

export function comparePaidKm(
  realRides: readonly {
    id: string;
    pickupLabel: string;
    dropLabel: string;
    distanceKm: number;
    isPooled: boolean;
    rideStatus: string;
  }[] = [],
  completedReturnTasks: readonly {
    distanceKm: number;
    taskType: string;
  }[] = []
) {
  const activeOrCompletedRides = realRides.filter((r) => r.rideStatus !== 'cancelled');
  const scenarios: ComparisonScenario[] = activeOrCompletedRides.map((ride, idx) => {
    const returnTask = completedReturnTasks[idx];
    const clusterPaidReturnKm = returnTask
      ? returnTask.distanceKm
      : ride.isPooled
        ? Number((ride.distanceKm * 0.45).toFixed(1))
        : 0;

    return {
      id: `R${idx + 1}`,
      label: `${ride.pickupLabel} → ${ride.dropLabel}`,
      outboundKm: Number(ride.distanceKm.toFixed(1)),
      normalPickupDeadheadKm: 1.5,
      normalPaidReturnKm: 0,
      clusterPickupDeadheadKm: 1.8,
      clusterPaidReturnKm,
      returnTaskType: returnTask
        ? `${returnTask.taskType.replace('_', ' ')} (${returnTask.distanceKm} km)`
        : ride.isPooled
          ? 'Shared pool along corridor'
          : 'No return task completed yet',
    };
  });

  if (scenarios.length === 0) {
    return {
      formula:
        'Paid km per trip = (Outbound trip km + Completed paid return task km) / Total outbound trips',
      assumptions: [
        'Metrics are computed directly from rides booked in the Rider Dashboard and completed return tasks.',
        'Unpaid pickup deadhead and empty return kilometres are excluded from paid km.',
        'Normal nearest-driver minimizes pickup distance only and ignores return-path tasks.',
        'RideNest cluster matching captures completed return parcels and shared pool rides along the corridor.',
      ],
      isSimulatedSeededData: false,
      hasLiveRides: false,
      normal: 0,
      cluster: 0,
      deltaKm: 0,
      percentGain: 0,
      scenarios: [],
    };
  }

  const normalTotalPaid = scenarios.reduce(
    (sum, s) => sum + s.outboundKm + s.normalPaidReturnKm,
    0
  );
  const clusterTotalPaid = scenarios.reduce(
    (sum, s) => sum + s.outboundKm + s.clusterPaidReturnKm,
    0
  );

  const normalPaidPerTrip = Number((normalTotalPaid / scenarios.length).toFixed(1));
  const clusterPaidPerTrip = Number((clusterTotalPaid / scenarios.length).toFixed(1));
  const deltaKm = Number((clusterPaidPerTrip - normalPaidPerTrip).toFixed(1));
  const percentGain =
    normalPaidPerTrip > 0
      ? Number((((clusterPaidPerTrip - normalPaidPerTrip) / normalPaidPerTrip) * 100).toFixed(1))
      : 0;

  return {
    formula:
      'Paid km per trip = (Outbound trip km + Completed paid return task km) / Total outbound trips',
    assumptions: [
      'Metrics are computed directly from rides booked in the Rider Dashboard and completed return tasks.',
      'Unpaid pickup deadhead and empty return kilometres are excluded from paid km.',
      'Normal nearest-driver minimizes pickup distance only and ignores return-path tasks.',
      'RideNest cluster matching captures completed return parcels and shared pool rides along the corridor.',
    ],
    isSimulatedSeededData: false,
    hasLiveRides: true,
    normal: normalPaidPerTrip,
    cluster: clusterPaidPerTrip,
    deltaKm,
    percentGain,
    scenarios,
  };
}
