'use server';

import { redirect } from 'next/navigation';
import type { Role } from '@prisma/client';
import { db } from '@/lib/db';
import { hashPassword, verifyPassword, createSession } from '@/lib/auth';
import { actor, audit, Forbidden, guarded, type ActionState } from '@/lib/admin/guard';
import { bool, optInt, required, str, ValidationError } from '@/lib/admin/forms';

const ROLES: Role[] = ['ADMIN', 'EDITOR', 'AUTHOR'];

function checkPassword(pw: string) {
  if (pw.length < 10) throw new ValidationError('Passwords must be at least 10 characters.');
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) throw new ValidationError('Passwords must contain letters and numbers.');
}

function email(fd: FormData) {
  const v = required(str(fd, 'email'), 'Email').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ValidationError('Please enter a valid email address.');
  return v;
}

export async function saveUser(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await actor('ADMIN');
    const existing = id ? await db.user.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This user no longer exists.');

    const role = ROLES.find((r) => r === str(fd, 'role')) ?? 'AUTHOR';
    const active = existing ? bool(fd, 'active') : true;
    const data = { name: required(str(fd, 'name'), 'Name'), email: email(fd), role, active, unitId: role === 'ADMIN' ? null : optInt(fd, 'unitId') };

    // Never lock everyone out: you can't demote/deactivate yourself, and one active admin must remain.
    if (existing?.id === admin.id && (role !== 'ADMIN' || !active)) {
      throw new ValidationError('You cannot remove your own administrator rights or deactivate yourself.');
    }
    if (existing?.role === 'ADMIN' && (role !== 'ADMIN' || !active)) {
      const admins = await db.user.count({ where: { role: 'ADMIN', active: true, NOT: { id: existing.id } } });
      if (admins === 0) throw new ValidationError('At least one active administrator is required.');
    }

    const password = str(fd, 'password');
    if (!existing || password) checkPassword(password);

    if (existing) {
      const changedAccess = existing.role !== role || existing.unitId !== data.unitId || existing.active !== active || !!password;
      await db.user.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(password ? { passwordHash: await hashPassword(password) } : {}),
          // Role/unit/password changes sign the user out everywhere.
          ...(changedAccess ? { tokenVersion: { increment: 1 } } : {}),
        },
      });
      await audit(admin, 'user.update', 'User', existing.id);
      return { ok: changedAccess ? 'Saved. The user must sign in again.' : 'Saved.' };
    }
    const created = await db.user.create({ data: { ...data, passwordHash: await hashPassword(password) } });
    await audit(admin, 'user.create', 'User', created.id);
    redirect(`/admin/users/${created.id}?created=1`);
  });
}

/** Any signed-in user: change their own password (current password required). */
export async function changeOwnPassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const me = await actor('AUTHOR');
    const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
    if (!(await verifyPassword(str(fd, 'current'), user.passwordHash))) throw new ValidationError('Your current password is incorrect.');
    const next = str(fd, 'password');
    checkPassword(next);
    if (next !== str(fd, 'confirm')) throw new ValidationError('The new passwords do not match.');
    const updated = await db.user.update({
      where: { id: me.id },
      data: { passwordHash: await hashPassword(next), tokenVersion: { increment: 1 } },
    });
    await createSession(updated); // keep this browser signed in; other sessions are signed out
    await audit(me, 'user.password', 'User', me.id);
    return { ok: 'Password changed. Other devices have been signed out.' };
  });
}
