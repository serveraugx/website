import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import bcrypt from 'bcryptjs';
import type { Role, User } from '@prisma/client';
import { db } from '@/lib/db';
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from './session';

export type CurrentUser = Pick<User, 'id' | 'name' | 'email' | 'role' | 'unitId'>;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function createSession(user: Pick<User, 'id' | 'role' | 'unitId' | 'tokenVersion'>) {
  const token = await signSession({
    sub: String(user.id),
    role: user.role,
    unitId: user.unitId,
    ver: user.tokenVersion,
  });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export function destroySession() {
  cookies().delete(SESSION_COOKIE);
}

/**
 * Returns the logged-in user, re-checked against the database on every request
 * so deactivated users and revoked sessions (tokenVersion bump) lose access immediately.
 * Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await verifySession(cookies().get(SESSION_COOKIE)?.value);
  if (!session) return null;

  const user = await db.user.findUnique({
    where: { id: Number(session.sub) },
    select: { id: true, name: true, email: true, role: true, unitId: true, active: true, tokenVersion: true },
  });
  if (!user || !user.active || user.tokenVersion !== session.ver) return null;

  const { active: _active, tokenVersion: _ver, ...rest } = user;
  return rest;
});

const RANK: Record<Role, number> = { AUTHOR: 1, EDITOR: 2, ADMIN: 3 };

export function hasRole(user: CurrentUser, minimum: Role) {
  return RANK[user.role] >= RANK[minimum];
}

/** For server components and server actions: require a session (and optionally a role). */
export async function requireUser(minimum: Role = 'AUTHOR'): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/admin/login');
  if (!hasRole(user, minimum)) redirect('/admin?denied=1');
  return user;
}

/**
 * Whether the user may manage content that belongs to `unitId`.
 * Unit-scoped users (user.unitId set) are limited to their own unit;
 * unscoped editors/admins can manage everything.
 */
export function canManageUnit(user: CurrentUser, unitId: number | null | undefined) {
  if (user.role === 'ADMIN') return true;
  if (user.unitId == null) return true;
  return unitId === user.unitId;
}
