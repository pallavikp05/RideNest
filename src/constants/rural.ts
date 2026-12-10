export type RuralRideRequest = {
  id: string;
  rider: string;
  from: string;
  to: string;
  cluster: string;
  direction: 'north' | 'south' | 'east' | 'west';
  corridor: string;
  pickupKm: number;
  fare: number;
  seats: number;
  requestedAt: string;
};

export const VILLAGE_CLUSTERS = [
  { id: 'riverbend', name: 'Riverbend cluster', villages: ['Kattupalli', 'Mettur', 'Nallur'] },
  { id: 'market-road', name: 'Market Road cluster', villages: ['Perumalpuram', 'Vilangudi', 'East Gate'] },
  { id: 'school-route', name: 'School Route cluster', villages: ['Vadakku Street', 'Pudur', 'Lakeview'] },
] as const;

export const DEMO_REQUESTS: RuralRideRequest[] = [
  { id: 'RN-204', rider: 'Meena R.', from: 'Kattupalli bus stop', to: 'Mettur market', cluster: 'riverbend', direction: 'east', corridor: 'riverbend-east-road', pickupKm: 2.1, fare: 260, seats: 2, requestedAt: new Date(Date.now() - 8 * 60_000).toISOString() },
  { id: 'RN-205', rider: 'Arun K.', from: 'Nallur school', to: 'Perumalpuram', cluster: 'riverbend', direction: 'east', corridor: 'riverbend-east-road', pickupKm: 4.7, fare: 340, seats: 1, requestedAt: new Date(Date.now() - 3 * 60_000).toISOString() },
  { id: 'RN-206', rider: 'Lakshmi P.', from: 'East Gate', to: 'Vadakku Street', cluster: 'market-road', direction: 'north', corridor: 'market-north-road', pickupKm: 1.4, fare: 190, seats: 1, requestedAt: new Date(Date.now() - 1 * 60_000).toISOString() },
];

export const RETURN_TASKS = [
  { id: 'parcel-18', type: 'Parcel delivery', from: 'Mettur market', to: 'Nallur', km: 8, earning: 160, note: 'On your return road · 0.8 km detour' },
  { id: 'shared-22', type: 'Shared return ride', from: 'Perumalpuram', to: 'Kattupalli', km: 11, earning: 220, note: 'Same cluster and direction · 1 seat open' },
] as const;

export function scoreDriver(request: RuralRideRequest, pickupKm: number, emptyReturn: boolean, hasReturnTask: boolean) {
  const proximity = Math.max(0, 100 - pickupKm * 8);
  const returnBonus = emptyReturn ? 25 : 0;
  const opportunityBonus = hasReturnTask ? 20 : 0;
  return { score: Math.round(proximity + returnBonus + opportunityBonus), proximity, returnBonus, opportunityBonus, explanation: `${pickupKm.toFixed(1)} km to pickup${emptyReturn ? ' · likely empty return avoided' : ''}${hasReturnTask ? ' · paid return task available' : ''}` };
}

export const DEMAND_RULES = {
  horizonMinutes: 15,
  marketDays: [1, 4], // Monday and Thursday local market
  marketBoost: 3,
  schoolHours: [{ start: 7, end: 9 }, { start: 14, end: 16 }],
  schoolBoost: 2,
  recentBookingBoost: 1,
};

export function estimateClusterDemand(now = new Date(), recentBookings = DEMO_REQUESTS) {
  const hour = now.getHours();
  return VILLAGE_CLUSTERS.map((cluster) => {
    const bookings = recentBookings.filter((ride) => ride.cluster === cluster.id).length;
    const market = DEMAND_RULES.marketDays.includes(now.getDay()) ? DEMAND_RULES.marketBoost : 0;
    const school = DEMAND_RULES.schoolHours.some((range) => hour >= range.start && hour < range.end)
      ? DEMAND_RULES.schoolBoost : 0;
    const demand = bookings * DEMAND_RULES.recentBookingBoost + market + school;
    return { ...cluster, demand, label: demand >= 5 ? 'High' : demand >= 3 ? 'Rising' : 'Steady' };
  }).sort((a, b) => b.demand - a.demand);
}

// Advance pool: same cluster and route corridor, same cardinal direction, <=30 minutes apart,
// matching route corridor, and combined seats within the vehicle capacity.
export function areBookingsPoolCompatible(a: RuralRideRequest, b: RuralRideRequest, capacity: number) {
  return a.cluster === b.cluster && a.corridor === b.corridor && a.direction === b.direction && a.seats + b.seats <= capacity &&
    Math.abs(Date.parse(a.requestedAt) - Date.parse(b.requestedAt)) <= 30 * 60 * 1000;
}

export function comparePaidKm() {
  const scenarios = [
    { tripKm: 16, normalPaidReturnKm: 0, clusterPaidReturnKm: 8 },
    { tripKm: 22, normalPaidReturnKm: 0, clusterPaidReturnKm: 11 },
    { tripKm: 12, normalPaidReturnKm: 4, clusterPaidReturnKm: 9 },
  ];
  const normal = scenarios.reduce((sum, item) => sum + item.tripKm + item.normalPaidReturnKm, 0) / scenarios.length;
  const cluster = scenarios.reduce((sum, item) => sum + item.tripKm + item.clusterPaidReturnKm, 0) / scenarios.length;
  return { normal: Number(normal.toFixed(1)), cluster: Number(cluster.toFixed(1)), scenarios };
}
