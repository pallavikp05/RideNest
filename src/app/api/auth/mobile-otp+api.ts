import { issueDemoSessionToken } from '@/server/auth';
import { updateUserProfile, updateUserRole, upsertUser, type UserRole } from '@/server/db';

type OtpEntry = {
  code: string;
  expiresAt: number;
};

const globalOtpHost = globalThis as typeof globalThis & {
  __rideNestMobileOtp?: Map<string, OtpEntry>;
};

function getOtpStore(): Map<string, OtpEntry> {
  if (!globalOtpHost.__rideNestMobileOtp) {
    globalOtpHost.__rideNestMobileOtp = new Map<string, OtpEntry>();
  }
  return globalOtpHost.__rideNestMobileOtp;
}

function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const phone = normalizePhone(body.phone);
  if (!phone) {
    return Response.json(
      { error: 'Enter a valid 10-digit mobile number (or include country code).' },
      { status: 400 }
    );
  }

  const store = getOtpStore();
  const action = body.action;

  if (action === 'send') {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    store.set(phone, { code, expiresAt: Date.now() + 10 * 60 * 1000 });
    return Response.json({
      sent: true,
      phone,
      mode: 'dev_otp_demo',
      devOtp: code,
      message: `OTP sent for ${phone}. (Demo mode code: ${code})`,
    });
  }

  if (action === 'verify') {
    const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
    const record = store.get(phone);
    if (!record || record.expiresAt < Date.now()) {
      return Response.json(
        { verified: false, error: 'OTP expired or not requested. Request a new OTP.' },
        { status: 400 }
      );
    }
    if (record.code !== otp) {
      return Response.json({ verified: false, error: 'Incorrect OTP code.' }, { status: 400 });
    }
    store.delete(phone);

    const role: UserRole = body.role === 'driver' ? 'driver' : 'rider';
    const rawName = typeof body.name === 'string' ? body.name.trim() : '';
    const fullName = rawName || (role === 'driver' ? 'RideNest Driver' : 'RideNest Rider');
    const digits = phone.replace(/\D/g, '');
    const userId = `demo_mob_${digits}`;
    const fallbackEmail =
      typeof body.email === 'string' && body.email.includes('@')
        ? body.email.trim()
        : `${digits}@mobile.ridenest.demo`;

    await upsertUser({ id: userId, email: fallbackEmail, fullName });
    await updateUserRole(userId, role);
    const updatedUser = await updateUserProfile(userId, { fullName, phone });

    const demoSessionToken = issueDemoSessionToken({
      userId,
      email: updatedUser?.email ?? fallbackEmail,
      fullName: updatedUser?.fullName ?? fullName,
    });

    return Response.json({
      verified: true,
      phone,
      mode: 'dev_otp_demo',
      demoSessionToken,
      user: updatedUser,
    });
  }

  return Response.json({ error: "action must be 'send' or 'verify'." }, { status: 400 });
}
