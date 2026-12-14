import 'server-only';
import { revalidatePath } from 'next/cache';
import type { Role } from '@prisma/client';
import { db } from '@/lib/db';
import { canManageUnit, hasRole, requireUser, type CurrentUser } from '@/lib/auth';
import { ValidationError } from './forms';

/**
 * Permission rules for the CMS
 * ─────────────────────────────
 * ADMIN   everything, incl. menus, settings and users
 * EDITOR  all content; can publish
 * AUTHOR  pages/news/events: creates and edits drafts; cannot publish or delete
 * A user with a unit (school/centre) is limited to content of that unit.
 */

export class Forbidden extends Error {
  constructor(message = 'You do not have permission to do this.') {
    super(message);
  }
}

export type ActionState = { ok?: string; error?: string; fieldErrors?: Record<string, string> };

export async function actor(minimum: Role = 'AUTHOR') {
  return requireUser(minimum);
}

export const canPublish = (user: CurrentUser) => hasRole(user, 'EDITOR');
export const canDelete = (user: CurrentUser) => hasRole(user, 'EDITOR');

/** Content row ownership check (unit scope + authors only touch their own drafts). */
export function assertCanEdit(
  user: CurrentUser,
  row: { unitId?: number | null; authorId?: number | null; status?: string } | null,
) {
  if (!row) return;
  if (!canManageUnit(user, row.unitId ?? null)) throw new Forbidden('This content belongs to another school or unit.');
  if (user.role === 'AUTHOR') {
    if (row.authorId !== undefined && row.authorId !== user.id) throw new Forbidden('Authors can only edit their own content.');
    if (row.status === 'PUBLISHED') throw new Forbidden('Published content can only be changed by an editor.');
  }
}

/** Unit-scoped users always save into their own unit. */
export function scopedUnitId(user: CurrentUser, requested: number | null) {
  if (user.role !== 'ADMIN' && user.unitId != null) return user.unitId;
  return requested;
}

/** Authors can never publish: their content stays a draft for an editor to review. */
export function allowedStatus<T extends string>(user: CurrentUser, requested: T, draft: T): T {
  return canPublish(user) ? requested : draft;
}

/** Prisma `where` filter that restricts lists to what the user may see. */
export function scopeWhere(user: CurrentUser, opts: { author?: boolean } = {}) {
  const where: { unitId?: number; authorId?: number } = {};
  if (user.role !== 'ADMIN' && user.unitId != null) where.unitId = user.unitId;
  if (opts.author && user.role === 'AUTHOR') where.authorId = user.id;
  return where;
}

export async function audit(user: CurrentUser, action: string, entity: string, entityId?: string | number) {
  await db.auditLog.create({
    data: { userId: user.id, action, entity, entityId: entityId != null ? String(entityId) : null },
  });
}

/** Content changes can appear on many pages (menus, homepage tiles, search) → refresh the whole public site. */
export function revalidateSite() {
  revalidatePath('/', 'layout');
}

/** Wrap a server action body: turns permission/validation errors into form state instead of crashes. */
export async function guarded(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    return (await fn()) ?? { ok: 'Saved.' };
  } catch (e) {
    // redirect() / notFound() work by throwing; let Next.js handle them.
    if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: unknown }).digest).startsWith('NEXT_')) throw e;
    if (e instanceof Forbidden || e instanceof ValidationError) return { error: e.message };
    if (e && typeof e === 'object' && 'code' in e && (e as { code: string }).code === 'P2002') {
      return { error: 'Another item already uses this address (slug). Choose a different one.' };
    }
    console.error('[cms action]', e);
    return { error: 'Something went wrong while saving. Please try again.' };
  }
}
