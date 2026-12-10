import { buildLocalClusters, haversineKm } from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import { getPersistenceMode, listAvailableDrivers, localizeDemoDriversNear } from '@/server/db';
import { isFiniteNumber, isValidLatLng } from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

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

  const drivers = await listAvailableDrivers();
  const sortedDrivers = hasLocation
    ? [...drivers].sort(
        (a, b) =>
          haversineKm(lat, lng, a.currentLat, a.currentLng) -
          haversineKm(lat, lng, b.currentLat, b.currentLng)
      )
    : drivers;

  return Response.json({
    drivers: sortedDrivers,
    clusters: buildLocalClusters(hasLocation ? lat : undefined, hasLocation ? lng : undefined, area),
    persistenceMode: getPersistenceMode(),
  });
}
