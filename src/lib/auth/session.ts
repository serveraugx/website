import { SignJWT, jwtVerify } from 'jose';

/**
 * Session token helpers.
 * Edge-safe (no Node APIs, no database) so middleware can use them.
 */

export const SESSION_COOKIE = 'suza_session';
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 hours

export type SessionRole = 'ADMIN' | 'EDITOR' | 'AUTHOR';

export interface SessionPayload {
  sub: string; // user id
  role: SessionRole;
  unitId: number | null;
  ver: number; // must match User.tokenVersion
}

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_SECRET must be set and at least 32 characters long');
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, unitId: payload.unitId, ver: payload.ver })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getSecret());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret(), { algorithms: ['HS256'] });
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      role: payload.role as SessionRole,
      unitId: (payload.unitId as number | null) ?? null,
      ver: Number(payload.ver ?? 0),
    };
  } catch {
    return null;
  }
}
