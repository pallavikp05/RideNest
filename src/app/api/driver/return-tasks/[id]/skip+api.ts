import { requireAuthenticatedUser } from '@/server/auth';
import { transitionReturnTaskStatus, upsertUser } from '@/server/db';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver') {
    return Response.json(
      { error: 'Forbidden: driver role is required to skip return tasks.' },
      { status: 403 }
    );
  }

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Task ID is required.' }, { status: 400 });
  }

  const updatedAvailable = await transitionReturnTaskStatus(id, 'available', 'skipped');
  const updated =
    updatedAvailable ?? (await transitionReturnTaskStatus(id, 'accepted', 'skipped'));

  if (!updated) {
    return Response.json(
      { error: 'Return task not found or already completed/skipped.' },
      { status: 409 }
    );
  }

  return Response.json({ task: updated });
}
