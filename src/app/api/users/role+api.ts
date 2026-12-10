import { requireAuthenticatedUser } from '@/server/auth';
import { updateUserRole, upsertUser } from '@/server/db';
import { isValidUserRole } from '@/server/validation';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  if (!isValidUserRole(body.role)) {
    return Response.json(
      { error: "Role must be one of 'rider', 'driver', or 'both'." },
      { status: 400 }
    );
  }

  await upsertUser(auth.user);
  const updated = await updateUserRole(auth.user.userId, body.role);
  if (!updated) {
    return Response.json({ error: 'User record not found.' }, { status: 404 });
  }

  return Response.json({ user: updated });
}
