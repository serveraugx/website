'use server';

import { redirect } from 'next/navigation';
import type { UnitType } from '@prisma/client';
import { db } from '@/lib/db';
import { canManageUnit } from '@/lib/auth';
import { actor, audit, Forbidden, guarded, revalidateSite, type ActionState } from '@/lib/admin/guard';
import { bool, int, optStr, required, slugPath, storeHtml, str } from '@/lib/admin/forms';

const TYPES: UnitType[] = ['SCHOOL', 'INSTITUTE', 'CENTRE', 'DIRECTORATE', 'OFFICE'];

export async function saveUnit(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('EDITOR');
    const existing = id ? await db.orgUnit.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This unit no longer exists.');
    if (!existing && user.role !== 'ADMIN') throw new Forbidden('Only administrators can add schools or units.');
    if (existing && !canManageUnit(user, existing.id)) throw new Forbidden('You can only edit your own school or unit.');

    const nameEn = required(str(fd, 'nameEn'), 'English name');
    const data = {
      nameEn,
      nameSw: optStr(fd, 'nameSw'),
      abbreviation: optStr(fd, 'abbreviation'),
      summaryEn: optStr(fd, 'summaryEn'),
      summarySw: optStr(fd, 'summarySw'),
      bodyEn: storeHtml(optStr(fd, 'bodyEn')),
      bodySw: storeHtml(optStr(fd, 'bodySw')),
      imageUrl: optStr(fd, 'imageUrl'),
      email: optStr(fd, 'email'),
      phone: optStr(fd, 'phone'),
      website: optStr(fd, 'website'),
      // Structure fields (type, address, order, homepage) are for administrators.
      ...(user.role === 'ADMIN'
        ? {
            type: TYPES.find((t) => t === str(fd, 'type')) ?? 'SCHOOL',
            slug: slugPath(str(fd, 'slug') || nameEn).replace(/\//g, '-'),
            sortOrder: int(fd, 'sortOrder'),
            showOnHome: bool(fd, 'showOnHome'),
          }
        : {}),
    };

    if (existing) {
      await db.orgUnit.update({ where: { id: existing.id }, data });
      await audit(user, 'unit.update', 'OrgUnit', existing.id);
      revalidateSite();
      return { ok: 'Saved.' };
    }
    const created = await db.orgUnit.create({
      data: { ...data, type: data.type ?? 'SCHOOL', slug: data.slug ?? slugPath(nameEn) },
    });
    await audit(user, 'unit.create', 'OrgUnit', created.id);
    revalidateSite();
    redirect(`/admin/units/${created.id}?created=1`);
  });
}

export async function deleteUnit(id: number) {
  const user = await actor('ADMIN');
  await db.orgUnit.delete({ where: { id } }).catch(() => null);
  await audit(user, 'unit.delete', 'OrgUnit', id);
  revalidateSite();
  redirect('/admin/units?deleted=1');
}
