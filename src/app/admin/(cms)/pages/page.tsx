import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, scopeWhere } from '@/lib/admin/guard';
import { ButtonLink, FilterBar, PageHeader, Select, StatusBadge, Table, TextInput } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function PagesAdmin({ searchParams }: { searchParams: { q?: string; status?: string; deleted?: string } }) {
  const user = await actor('AUTHOR');
  const q = (searchParams.q ?? '').trim();
  const where: Prisma.PageWhereInput = {
    ...scopeWhere(user),
    ...(['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(searchParams.status ?? '') ? { status: searchParams.status as Prisma.EnumStatusFilter['equals'] } : {}),
    ...(q ? { OR: [{ titleEn: { contains: q } }, { titleSw: { contains: q } }, { slug: { contains: q } }] } : {}),
  };
  const pages = await db.page.findMany({
    where,
    select: { id: true, slug: true, titleEn: true, status: true, updatedAt: true, sortOrder: true },
  });
  // Tree order: homepage first, then by path so sub-pages follow their parent.
  pages.sort((a, b) => (a.slug === 'home' ? -1 : b.slug === 'home' ? 1 : a.slug.localeCompare(b.slug)));

  return (
    <div>
      <PageHeader title="Pages" description={`${pages.length} pages`} actions={<ButtonLink href="/admin/pages/new">+ New page</ButtonLink>} />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The page was deleted.</p>}
      <FilterBar>
        <TextInput name="q" defaultValue={q} placeholder="Search title or address…" className="w-72" aria-label="Search" />
        <Select
          name="status"
          defaultValue={searchParams.status ?? ''}
          aria-label="Status"
          className="w-40"
          options={[
            { value: '', label: 'Any status' },
            { value: 'DRAFT', label: 'Drafts' },
            { value: 'PUBLISHED', label: 'Published' },
            { value: 'ARCHIVED', label: 'Archived' },
          ]}
        />
        <button className="border border-neutral-300 bg-white px-4 py-2 text-sm hover:bg-neutral-50">Filter</button>
      </FilterBar>
      <Table head={['Title', 'Address', 'Status', 'Updated', '']} empty={pages.length === 0}>
        {pages.map((p) => {
          const depth = p.slug === 'home' || q ? 0 : p.slug.split('/').length - 1;
          return (
            <tr key={p.id} className="hover:bg-neutral-50">
              <td className="px-4 py-2.5" style={{ paddingLeft: `${1 + depth * 1.5}rem` }}>
                {depth > 0 && <span className="mr-1 text-neutral-300">└</span>}
                <Link href={`/admin/pages/${p.id}`} className="font-medium text-neutral-900 hover:text-brand-dark">
                  {p.slug === 'home' ? '🏠 Homepage' : p.titleEn}
                </Link>
              </td>
              <td className="px-4 py-2.5 font-mono text-xs text-neutral-500">/{p.slug === 'home' ? '' : p.slug}</td>
              <td className="px-4 py-2.5">
                <StatusBadge status={p.status} />
              </td>
              <td className="whitespace-nowrap px-4 py-2.5 text-neutral-600">{p.updatedAt.toLocaleDateString('en-GB')}</td>
              <td className="px-4 py-2.5 text-right">
                {p.slug !== 'home' && (
                  <Link href={`/admin/pages/new?parent=${encodeURIComponent(p.slug)}`} className="text-xs text-brand-dark hover:underline">
                    + Sub-page
                  </Link>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
