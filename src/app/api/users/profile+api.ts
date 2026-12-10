import { requireAuthenticatedUser } from '@/server/auth';
import { updateUserProfile, upsertUser } from '@/server/db';
import { isFiniteNumber, isValidLatLng, sanitizeLabel } from '@/server/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const fullName =
    typeof body.fullName === 'string' ? (sanitizeLabel(body.fullName, 80) ?? '') : undefined;
  const phone =
    typeof body.phone === 'string' ? (sanitizeLabel(body.phone, 24) ?? '') : undefined;
  const locationLabel =
    typeof body.locationLabel === 'string'
      ? (sanitizeLabel(body.locationLabel, 140) ?? '')
      : undefined;
  const address =
    typeof body.address === 'string' ? (sanitizeLabel(body.address, 240) ?? '') : undefined;

  const lat = body.locationLat !== undefined && body.locationLat !== null ? Number(body.locationLat) : null;
  const lng = body.locationLng !== undefined && body.locationLng !== null ? Number(body.locationLng) : null;
  const hasValidCoords =
    lat !== null && lng !== null && isFiniteNumber(lat) && isFiniteNumber(lng) && isValidLatLng(lat, lng);

  if (fullName !== undefined && !fullName) {
    return Response.json({ error: 'Name cannot be empty.' }, { status: 400 });
  }

  await upsertUser(auth.user);
  const updated = await updateUserProfile(auth.user.userId, {
    fullName,
    phone,
    locationLabel,
    address,
    locationLat: hasValidCoords ? lat : undefined,
    locationLng: hasValidCoords ? lng : undefined,
  });

  if (!updated) {
    return Response.json({ error: 'User record not found.' }, { status: 404 });
  }

  return Response.json({ user: updated });
}
