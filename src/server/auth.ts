import { verifyToken } from '@clerk/backend';
import { createHmac, createPublicKey, timingSafeEqual } from 'node:crypto';

export type VerifiedClerkAuth = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
};

const DEMO_TOKEN_PREFIX = 'rndemo.';

function getDemoSigningSecret(): string {
  return (
    process.env.CLERK_SECRET_KEY?.trim() ||
    process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ||
    'ridenest-local-demo-hmac-secret'
  );
}

/**
 * Issues an HMAC-signed development/demo session token for Mobile OTP and
 * short-password demo flows when Clerk Phone Auth or 8-char passwords are not
 * enabled on the remote Clerk instance. Never impersonates a Clerk JWT.
 */
export function issueDemoSessionToken(input: {
  userId: string;
  email: string;
  fullName: string;
}): string {
  const payload = {
    sub: input.userId,
    email: input.email,
    name: input.fullName,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getDemoSigningSecret()).update(encoded).digest('base64url');
  return `${DEMO_TOKEN_PREFIX}${encoded}.${sig}`;
}

function verifyDemoSessionToken(token: string): VerifiedClerkAuth | null {
  if (!token.startsWith(DEMO_TOKEN_PREFIX)) return null;
  const rest = token.slice(DEMO_TOKEN_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot <= 0) return null;
  const encoded = rest.slice(0, dot);
  const sig = rest.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expectedSig = createHmac('sha256', getDemoSigningSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      name?: string;
      exp?: number;
    };
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    const email = typeof parsed.email === 'string' ? parsed.email : '';
    const fullName =
      typeof parsed.name === 'string' && parsed.name
        ? parsed.name
        : email
          ? email.split('@')[0]
          : 'RideNest Demo User';
    return {
      id: parsed.sub,
      userId: parsed.sub,
      email,
      fullName,
    };
  } catch {
    return null;
  }
}

type CachedJwks = {
  fetchedAt: number;
  keys: { kid?: string; kty: string; n?: string; e?: string; alg?: string; use?: string }[];
};

let jwksCache: CachedJwks | null = null;

function deriveClerkFrontendApiUrl(): string | null {
  const pk = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!pk) return null;
  const parts = pk.split('_');
  const encoded = parts[2];
  if (!encoded) return null;
  try {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$$/, '').trim();
    if (!decoded) return null;
    return decoded.startsWith('http') ? decoded : `https://${decoded}`;
  } catch {
    return null;
  }
}

function decodeJwtHeaderKid(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      kid?: string;
    };
    return typeof header.kid === 'string' ? header.kid : null;
  } catch {
    return null;
  }
}

async function resolvePemFromJwks(token: string): Promise<string | null> {
  const frontendApi = deriveClerkFrontendApiUrl();
  if (!frontendApi) return null;

  const now = Date.now();
  if (!jwksCache || now - jwksCache.fetchedAt > 10 * 60 * 1000) {
    const res = await fetch(`${frontendApi}/.well-known/jwks.json`);
    if (!res.ok) return null;
    const json = (await res.json()) as { keys?: CachedJwks['keys'] };
    if (!Array.isArray(json.keys)) return null;
    jwksCache = { fetchedAt: now, keys: json.keys };
  }

  const kid = decodeJwtHeaderKid(token);
  const matchingKey =
    (kid ? jwksCache.keys.find((k) => k.kid === kid) : undefined) ?? jwksCache.keys[0];
  if (!matchingKey) return null;

  const keyObject = createPublicKey({
    key: matchingKey as JsonWebKey,
    format: 'jwk',
  });
  return keyObject.export({ type: 'spki', format: 'pem' }).toString();
}

export async function requireAuthenticatedUser(
  request: Request
): Promise<{ user?: VerifiedClerkAuth; response?: Response }> {
  const authHeader = request.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return {
      response: Response.json(
        { error: 'Authentication required. Missing Bearer session token.' },
        { status: 401 }
      ),
    };
  }

  if (token.startsWith(DEMO_TOKEN_PREFIX)) {
    const demoUser = verifyDemoSessionToken(token);
    if (!demoUser) {
      return {
        response: Response.json(
          { error: 'Invalid or expired demo session token.' },
          { status: 401 }
        ),
      };
    }
    return { user: demoUser };
  }

  const secretKey = process.env.CLERK_SECRET_KEY;
  const jwtKey = process.env.CLERK_JWT_KEY || (!secretKey ? await resolvePemFromJwks(token) : null);

  if (!secretKey && !jwtKey) {
    return {
      response: Response.json(
        {
          error:
            'Server Clerk verification is not configured. Set CLERK_SECRET_KEY or EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY.',
        },
        { status: 503 }
      ),
    };
  }

  let payload: Record<string, unknown> | undefined;
  try {
    const rawResult = (await verifyToken(token, {
      ...(secretKey ? { secretKey } : { jwtKey: jwtKey ?? undefined }),
      clockSkewInMs: 60_000,
    })) as unknown;

    if (rawResult && typeof rawResult === 'object') {
      if ('errors' in rawResult && Array.isArray((rawResult as { errors?: unknown[] }).errors)) {
        return {
          response: Response.json(
            { error: 'Invalid or expired Clerk session token.' },
            { status: 401 }
          ),
        };
      }
      if ('data' in rawResult && (rawResult as { data?: unknown }).data) {
        payload = (rawResult as { data: Record<string, unknown> }).data;
      } else {
        payload = rawResult as Record<string, unknown>;
      }
    }
  } catch (err) {
    console.warn('[RideNest Auth] Clerk token verification failed:', err instanceof Error ? err.message : err);
    return {
      response: Response.json(
        { error: 'Invalid or expired Clerk session token.' },
        { status: 401 }
      ),
    };
  }

  const sub = typeof payload?.sub === 'string' ? payload.sub : '';

  if (!sub) {
    return {
      response: Response.json(
        { error: 'Invalid or expired Clerk session token.' },
        { status: 401 }
      ),
    };
  }

  const email = typeof payload?.email === 'string' ? payload.email : '';
  const name = typeof payload?.name === 'string' ? payload.name : '';

  return {
    user: {
      id: sub,
      userId: sub,
      email,
      fullName: name || (email ? email.split('@')[0] : 'RideNest User'),
    },
  };
}
