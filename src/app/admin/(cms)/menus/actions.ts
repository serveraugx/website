'use server';

import { z } from 'zod';
import type { MenuLocation, Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, audit, guarded, revalidateSite, type ActionState } from '@/lib/admin/guard';
import { str, ValidationError } from '@/lib/admin/forms';

export type MenuNodeInput = {
  labelEn: string;
  labelSw?: string;
  url?: string;
  newTab?: boolean;
  navRow?: number;
  teaserImage?: string;
  teaserTextEn?: string;
  teaserTextSw?: string;
  children: MenuNodeInput[];
};

const node: z.ZodType<MenuNodeInput> = z.lazy(() =>
  z.object({
    labelEn: z.string().trim().min(1, 'Every menu item needs an English label').max(190),
    labelSw: z.string().trim().max(190).optional(),
    url: z.string().trim().max(1024).optional(),
    newTab: z.boolean().optional(),
    navRow: z.number().int().min(1).max(2).optional(),
    teaserImage: z.string().max(1024).optional(),
    teaserTextEn: z.string().max(2000).optional(),
    teaserTextSw: z.string().max(2000).optional(),
    children: z.array(node).max(60),
  }),
);

const LOCATIONS: MenuLocation[] = ['MAIN', 'META', 'FOOTER', 'QUICK'];

function count(nodes: MenuNodeInput[], depth = 1): number {
  if (depth > 3) throw new ValidationError('Menus can be at most three levels deep.');
  return nodes.reduce((n, x) => n + 1 + count(x.children, depth + 1), 0);
}

export async function saveMenu(location: MenuLocation, _prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actor('ADMIN');
    if (!LOCATIONS.includes(location)) throw new ValidationError('Unknown menu.');
    let raw: unknown;
    try {
      raw = JSON.parse(str(fd, 'tree') || '[]');
    } catch {
      throw new ValidationError('The menu could not be read. Please reload the page.');
    }
    const parsed = z.array(node).max(60).safeParse(raw);
    if (!parsed.success) throw new ValidationError(parsed.error.issues[0].message);
    if (count(parsed.data) > 400) throw new ValidationError('This menu has too many items (max. 400).');

    // Replace the whole menu atomically: visitors never see a half-saved menu.
    await db.$transaction(async (tx) => {
      await tx.menuItem.deleteMany({ where: { location } });
      const create = async (items: MenuNodeInput[], parentId: number | null) => {
        for (const [i, item] of items.entries()) {
          const data: Prisma.MenuItemUncheckedCreateInput = {
            location,
            parentId,
            sortOrder: i,
            labelEn: item.labelEn,
            labelSw: item.labelSw || null,
            url: item.url || null,
            newTab: !!item.newTab,
            navRow: parentId === null ? item.navRow ?? 2 : 2,
            teaserImage: parentId === null ? item.teaserImage || null : null,
            teaserTextEn: parentId === null ? item.teaserTextEn || null : null,
            teaserTextSw: parentId === null ? item.teaserTextSw || null : null,
          };
          const created = await tx.menuItem.create({ data });
          await create(item.children, created.id);
        }
      };
      await create(parsed.data, null);
    });
    await audit(user, 'menu.update', 'MenuItem', location);
    revalidateSite();
    return { ok: 'Menu saved.' };
  });
}
