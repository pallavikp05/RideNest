import { requireAuthenticatedUser } from '@/server/auth';
import { transitionReturnTaskStatus, upsertUser } from '@/server/db';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver' && user.role !== 'both') {
    return Response.json(
      { error: 'Forbidden: driver role is required to complete return tasks.' },
      { status: 403 }
    );
  }

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Task ID is required.' }, { status: 400 });
  }

  const updated = await transitionReturnTaskStatus(id, 'accepted', 'completed');
  if (!updated) {
    return Response.json(
      { error: 'Return task not found or must be accepted before completion.' },
      { status: 409 }
    );
  }

  return Response.json({ task: updated });
}
