'use server';

import { redirect } from 'next/navigation';
import type { ProgramLevel } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, assertCanEdit, audit, Forbidden, guarded, revalidateSite, scopedUnitId, type ActionState } from '@/lib/admin/guard';
import { bool, optInt, optStr, required, slugPath, storeHtml, str } from '@/lib/admin/forms';

const LEVELS: ProgramLevel[] = ['CERTIFICATE', 'DIPLOMA', 'BACHELOR', 'MASTER', 'PHD', 'SHORT_COURSE'];

export async function saveProgram(id: number | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('EDITOR');
    const existing = id ? await db.program.findUnique({ where: { id } }) : null;
    if (id && !existing) throw new Forbidden('This programme no longer exists.');
    assertCanEdit(user, existing);

    const nameEn = required(str(fd, 'nameEn'), 'English name');
    const data = {
      nameEn,
      nameSw: optStr(fd, 'nameSw'),
      level: LEVELS.find((l) => l === str(fd, 'level')) ?? 'BACHELOR',
      duration: optStr(fd, 'duration'),
      descriptionEn: storeHtml(optStr(fd, 'descriptionEn')),
      descriptionSw: storeHtml(optStr(fd, 'descriptionSw')),
      unitId: scopedUnitId(user, optInt(fd, 'unitId')),
      active: bool(fd, 'active'),
    };
    if (existing) {
      await db.program.update({ where: { id: existing.id }, data });
      await audit(user, 'program.update', 'Program', existing.id);
      revalidateSite();
      return { ok: 'Saved.' };
    }
    let slug = slugPath(nameEn).replace(/\//g, '-');
    if (await db.program.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
    const created = await db.program.create({ data: { ...data, slug } });
    await audit(user, 'program.create', 'Program', created.id);
    revalidateSite();
    redirect(`/admin/programs/${created.id}?created=1`);
  });
}

export async function deleteProgram(id: number) {
  const user = await actor('EDITOR');
  const program = await db.program.findUnique({ where: { id } });
  if (program) {
    assertCanEdit(user, program);
    await db.program.delete({ where: { id } });
    await audit(user, 'program.delete', 'Program', id);
    revalidateSite();
  }
  redirect('/admin/programs?deleted=1');
}
