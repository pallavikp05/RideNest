import { buildLocalClusters, DEMAND_RULES, estimateClusterDemand } from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import { getPersistenceMode, listRecentRidesForDemand, localizeDemoDriversNear } from '@/server/db';
import { isFiniteNumber, isValidLatLng } from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const latParam = url.searchParams.get('lat');
  const lngParam = url.searchParams.get('lng');
  const area = url.searchParams.get('area') ?? undefined;
  const lat = latParam !== null ? Number(latParam) : undefined;
  const lng = lngParam !== null ? Number(lngParam) : undefined;

  const hasLocation = isFiniteNumber(lat) && isFiniteNumber(lng) && isValidLatLng(lat, lng);
  if (hasLocation) {
    await localizeDemoDriversNear(lat, lng);
  }

  const localClusters = buildLocalClusters(
    hasLocation ? lat : undefined,
    hasLocation ? lng : undefined,
    area
  );
  const recentRides = await listRecentRidesForDemand();
  const forecasts = estimateClusterDemand(
    new Date(),
    recentRides.map((r) => ({ clusterId: r.clusterId })),
    localClusters
  );

  return Response.json({
    horizonMinutes: `${DEMAND_RULES.horizonMinutesMin}–${DEMAND_RULES.horizonMinutesMax}`,
    rules: DEMAND_RULES,
    recommendedCluster: forecasts[0] ?? null,
    forecasts,
    persistenceMode: getPersistenceMode(),
  });
}
