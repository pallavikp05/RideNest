import { requireAuthenticatedUser } from '@/server/auth';
import { searchPlaces } from '@/server/osm-maps';
import { isFiniteNumber, isValidLatLng } from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const query = url.searchParams.get('q') ?? '';
  if (query.length > 120) {
    return Response.json({ error: 'Search query is too long.' }, { status: 400 });
  }

  const latParam = url.searchParams.get('lat');
  const lngParam = url.searchParams.get('lng');
  const lat = latParam !== null ? Number(latParam) : undefined;
  const lng = lngParam !== null ? Number(lngParam) : undefined;

  const hasBias = isFiniteNumber(lat) && isFiniteNumber(lng) && isValidLatLng(lat, lng);

  const result = await searchPlaces(query, hasBias ? lat : undefined, hasBias ? lng : undefined);
  return Response.json(result);
}
