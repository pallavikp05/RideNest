import { requireAuthenticatedUser } from '@/server/auth';
import { upsertUser } from '@/server/db';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  await upsertUser(auth.user);
  return Response.json(
    {
      error:
        'For safety, Rider and Driver accounts are strictly separated and cannot switch roles. Sign out and register separately as a Rider or Driver.',
    },
    { status: 403 }
  );
}
