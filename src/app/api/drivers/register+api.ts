import type { RideTierId } from '@/constants/rides';
import { buildLocalClusters } from '@/constants/rural';
import { requireAuthenticatedUser } from '@/server/auth';
import {
  localizeDemoDriversNear,
  updateUserRole,
  upsertDriverForUser,
  upsertUser,
} from '@/server/db';
import { isFiniteNumber, isValidLatLng, isValidRideTier } from '@/server/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : auth.user.fullName;
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const vehicleType: RideTierId = isValidRideTier(body.vehicleType) ? body.vehicleType : 'auto';
  const vehicleNumber =
    typeof body.vehicleNumber === 'string' && body.vehicleNumber.trim()
      ? body.vehicleNumber.trim().toUpperCase()
      : 'KA 13 RN 4821';
  const area = typeof body.area === 'string' ? body.area.trim() : undefined;
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  const validCoords = isFiniteNumber(lat) && isFiniteNumber(lng) && isValidLatLng(lat, lng);
  const resolvedLat = validCoords ? lat : 12.9716;
  const resolvedLng = validCoords ? lng : 77.5946;

  const existingUser = await upsertUser({
    id: auth.user.userId,
    email: auth.user.email,
    fullName: name,
  });
  if (existingUser.role === 'rider') {
    return Response.json(
      {
        error:
          'Forbidden: Rider accounts cannot access Driver registration for safety. Sign out and register separately on the Driver Portal.',
      },
      { status: 403 }
    );
  }
  const user = await updateUserRole(auth.user.userId, 'driver');

  await localizeDemoDriversNear(resolvedLat, resolvedLng);
  const driver = await upsertDriverForUser({
    userId: auth.user.userId,
    name,
    phone,
    vehicleType,
    vehicleNumber,
    lat: resolvedLat,
    lng: resolvedLng,
    isAvailable: typeof body.isAvailable === 'boolean' ? body.isAvailable : true,
  });

  return Response.json({
    user,
    driver,
    clusters: buildLocalClusters(resolvedLat, resolvedLng, area),
  });
}
