import { requireAuthenticatedUser } from '@/server/auth';
import { reverseGeocode } from '@/server/osm-maps';
import { isFiniteNumber, isValidLatLng } from '@/server/validation';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response) return auth.response;

  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));

  if (!isFiniteNumber(lat) || !isFiniteNumber(lng) || !isValidLatLng(lat, lng)) {
    return Response.json(
      { error: 'Valid lat and lng query parameters are required.' },
      { status: 400 }
    );
  }

  const result = await reverseGeocode(lat, lng);
  return Response.json(result);
}
