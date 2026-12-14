'use server';

import { redirect } from 'next/navigation';
import type { PersonGroup } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, assertCanEdit, audit, Forbidden, guarded, revalidateSite, scopedUnitId, type ActionState } from '@/lib/admin/guard';
import { int, optInt, optStr, required, slugPath, storeHtml, str } from '@/lib/admin/forms';

const GROUPS: PersonGroup[] = ['LEADERSHIP', 'FORMER_VC', 'STAFF'];

export async function savePerson(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('EDITOR');
    const existing = id ? await db.person.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This person no longer exists.');
    assertCanEdit(user, existing);

    const name = required(str(fd, 'name'), 'Name');
    const scoped = user.role !== 'ADMIN' && user.unitId != null;
    const data = {
      name,
      title: optStr(fd, 'title'),
      positionEn: optStr(fd, 'positionEn'),
      positionSw: optStr(fd, 'positionSw'),
      bioEn: storeHtml(optStr(fd, 'bioEn')),
      bioSw: storeHtml(optStr(fd, 'bioSw')),
      photo: optStr(fd, 'photo'),
      email: optStr(fd, 'email'),
      phone: optStr(fd, 'phone'),
      // School-level editors manage their own staff only, not university leadership.
      group: scoped ? 'STAFF' : GROUPS.find((g) => g === str(fd, 'group')) ?? 'STAFF',
      sortOrder: int(fd, 'sortOrder'),
      unitId: scopedUnitId(user, optInt(fd, 'unitId')),
    };

    if (existing) {
      await db.person.update({ where: { id: existing.id }, data });
      await audit(user, 'person.update', 'Person', existing.id);
      revalidateSite();
      return { ok: 'Saved.' };
    }
    let slug = slugPath(`${data.title ?? ''} ${name}`).replace(/\//g, '-');
    if (await db.person.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
    const created = await db.person.create({ data: { ...data, slug } });
    await audit(user, 'person.create', 'Person', created.id);
    revalidateSite();
    redirect(`/admin/people/${created.id}?created=1`);
  });
}

export async function deletePerson(id: number) {
  const user = await actor('EDITOR');
  const person = await db.person.findUnique({ where: { id } });
  if (person) {
    assertCanEdit(user, person);
    await db.person.delete({ where: { id } });
    await audit(user, 'person.delete', 'Person', id);
    revalidateSite();
  }
  redirect('/admin/people?deleted=1');
}
