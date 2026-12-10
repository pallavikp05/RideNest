import { requireAuthenticatedUser } from '@/server/auth';
import { getRideById, updateRideStatus, upsertUser, type RideStatus } from '@/server/db';
import { canTransitionRideStatus } from '@/server/validation';

export async function POST(request: Request, params?: { id?: string }) {
  const auth = await requireAuthenticatedUser(request);
  if (auth.response || !auth.user) return auth.response!;

  const user = await upsertUser(auth.user);
  if (user.role !== 'driver' && user.role !== 'both') {
    return Response.json(
      { error: 'Forbidden: driver role is required to update ride state.' },
      { status: 403 }
    );
  }

  const id = params?.id || new URL(request.url).pathname.split('/').slice(-2, -1)[0];
  if (!id) {
    return Response.json({ error: 'Ride ID is required.' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const nextStatus = body.status;
  if (nextStatus !== 'in_progress' && nextStatus !== 'completed') {
    return Response.json(
      { error: "Driver status update must be 'in_progress' or 'completed'." },
      { status: 400 }
    );
  }

  const ride = await getRideById(id);
  if (!ride) {
    return Response.json({ error: 'Ride request not found.' }, { status: 404 });
  }

  if (!canTransitionRideStatus(ride.rideStatus, nextStatus as RideStatus)) {
    return Response.json(
      { error: `Illegal ride state transition from '${ride.rideStatus}' to '${nextStatus}'.` },
      { status: 409 }
    );
  }

  if (nextStatus === 'in_progress') {
    const submittedOtp = typeof body.otp === 'string' ? body.otp.trim() : '';
    const expectedOtp = ride.startOtp?.trim() || '';
    if (!expectedOtp || submittedOtp !== expectedOtp) {
      return Response.json(
        {
          error:
            'Invalid Trip Start OTP. Enter the 4-digit OTP shown on the rider booking screen to confirm & start this trip.',
        },
        { status: 400 }
      );
    }
  }

  const updated = await updateRideStatus(ride.id, nextStatus as RideStatus);
  return Response.json({ ride: { ...updated, startOtp: undefined } });
}
