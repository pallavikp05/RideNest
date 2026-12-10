import { createHash } from 'node:crypto';

import { issueDemoSessionToken } from '@/server/auth';
import { updateUserRole, upsertUser, type UserRole } from '@/server/db';

const globalDemoAuth = globalThis as typeof globalThis & {
  __rideNestDemoPasswords?: Map<string, string>;
};

function getPasswordMap(): Map<string, string> {
  if (!globalDemoAuth.__rideNestDemoPasswords) {
    globalDemoAuth.__rideNestDemoPasswords = new Map<string, string>();
  }
  return globalDemoAuth.__rideNestDemoPasswords;
}

function hashPassword(email: string, password: string): string {
  return createHash('sha256').update(`${email.toLowerCase()}::${password}`).digest('hex');
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fullNameInput = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const role: UserRole = body.role === 'driver' ? 'driver' : 'rider';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  if (!password) {
    return Response.json({ error: 'Enter a password.' }, { status: 400 });
  }

  const pwMap = getPasswordMap();
  const incomingHash = hashPassword(email, password);
  const existingHash = pwMap.get(email);
  if (existingHash && existingHash !== incomingHash) {
    return Response.json(
      { error: 'Incorrect password for this demo email account.' },
      { status: 401 }
    );
  }
  pwMap.set(email, incomingHash);

  const safeSlug = email.replace(/[^a-z0-9]/g, '_').slice(0, 32);
  const userId = `demo_email_${safeSlug}`;
  const fullName = fullNameInput || email.split('@')[0] || 'RideNest Rider';

  await upsertUser({ id: userId, email, fullName });
  const updatedUser = await updateUserRole(userId, role);

  const demoSessionToken = issueDemoSessionToken({
    userId,
    email,
    fullName: updatedUser?.fullName ?? fullName,
  });

  return Response.json({
    mode: 'dev_email_demo',
    demoSessionToken,
    user: updatedUser,
  });
}
