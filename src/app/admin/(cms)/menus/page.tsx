import Link from 'next/link';
import type { MenuLocation } from '@prisma/client';
import { db } from '@/lib/db';
import { getMenu, type MenuNode } from '@/lib/content';
import { actor } from '@/lib/admin/guard';
import FormShell from '@/components/admin/FormShell';
import { PageHeader } from '@/components/admin/ui';
import { cn } from '@/utils/helpers';
import { saveMenu, type MenuNodeInput } from './actions';
import MenuEditor from './MenuEditor';

export const dynamic = 'force-dynamic';

const MENUS: { location: MenuLocation; label: string; help: string }[] = [
  { location: 'MAIN', label: 'Main menu', help: 'The two-row navigation with mega-menus. Top-level items go in the white row (target groups) or green row (topics).' },
  { location: 'META', label: 'Top bar', help: 'Small service links in the header (SUZIMS, E-learning…). Keep it short.' },
  { location: 'FOOTER', label: 'Footer', help: 'White row = bold service links at the top of the footer; green row = small links at the bottom.' },
];

function toInput(nodes: MenuNode[]): MenuNodeInput[] {
  return nodes.map((n) => ({
    labelEn: n.labelEn,
    labelSw: n.labelSw ?? undefined,
    url: n.url ?? (n.href ?? undefined),
    newTab: n.newTab,
    navRow: n.navRow,
    teaserImage: n.teaserImage ?? undefined,
    teaserTextEn: n.teaserTextEn ?? undefined,
    teaserTextSw: n.teaserTextSw ?? undefined,
    children: toInput(n.children),
  }));
}

export default async function MenusAdmin({ searchParams }: { searchParams: { menu?: string } }) {
  await actor('ADMIN');
  const current = MENUS.find((m) => m.location === searchParams.menu) ?? MENUS[0];
  const [tree, pages] = await Promise.all([
    getMenu(current.location),
    db.page.findMany({ where: { status: 'PUBLISHED', NOT: { slug: 'home' } }, select: { slug: true, titleEn: true }, orderBy: { slug: 'asc' } }),
  ]);

  return (
    <div>
      <PageHeader title="Navigation" description="Edit the website menus. Changes go live when you save." />
      <div className="mb-4 flex gap-1 border-b border-neutral-200">
        {MENUS.map((m) => (
          <Link
            key={m.location}
            href={`?menu=${m.location}`}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm font-semibold',
              m.location === current.location ? 'border-brand text-brand-dark' : 'border-transparent text-neutral-500 hover:text-neutral-800',
            )}
          >
            {m.label}
          </Link>
        ))}
      </div>
      <p className="mb-4 text-sm text-neutral-600">{current.help}</p>
      <FormShell key={current.location} action={saveMenu.bind(null, current.location)} saveLabel="Save menu">
        <MenuEditor
          initial={toInput(tree)}
          pages={pages.map((p) => ({ slug: p.slug, title: p.titleEn }))}
          showRows={current.location !== 'META'}
          showTeasers={current.location === 'MAIN'}
        />
      </FormShell>
    </div>
  );
}
