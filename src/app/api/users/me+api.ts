import { requireAuthenticatedUser } from '@/server/auth';
import { getPersistenceMode, upsertUser } from '@/server/db';

export async function GET(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  return Response.json({
    user,
    persistenceMode: getPersistenceMode(),
  });
}
