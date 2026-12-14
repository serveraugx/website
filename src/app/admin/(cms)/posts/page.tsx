import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, scopeWhere } from '@/lib/admin/guard';
import { ButtonLink, FilterBar, PageHeader, Pagination, Select, StatusBadge, Table, TextInput } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';
const PER_PAGE = 25;

type SP = { q?: string; type?: string; status?: string; page?: string; deleted?: string };

export default async function PostsAdmin({ searchParams }: { searchParams: SP }) {
  const user = await actor('AUTHOR');
  const page = Math.max(1, Number(searchParams.page) || 1);
  const q = (searchParams.q ?? '').trim();

  const where: Prisma.PostWhereInput = {
    ...scopeWhere(user, { author: true }),
    ...(searchParams.type === 'NEWS' || searchParams.type === 'ANNOUNCEMENT' ? { type: searchParams.type } : {}),
    ...(['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(searchParams.status ?? '') ? { status: searchParams.status as Prisma.EnumStatusFilter['equals'] } : {}),
    ...(q ? { OR: [{ titleEn: { contains: q } }, { titleSw: { contains: q } }] } : {}),
  };
  const [posts, total] = await Promise.all([
    db.post.findMany({
      where,
      orderBy: [{ publishedAt: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { unit: { select: { abbreviation: true } }, author: { select: { name: true } } },
    }),
    db.post.count({ where }),
  ]);
  const qs = (p: number) => `?${new URLSearchParams({ ...searchParams, page: String(p) } as Record<string, string>)}`;

  return (
    <div>
      <PageHeader
        title="News & Announcements"
        description={`${total} item${total === 1 ? '' : 's'}`}
        actions={<ButtonLink href="/admin/posts/new">+ New post</ButtonLink>}
      />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The post was deleted.</p>}
      <FilterBar>
        <TextInput name="q" defaultValue={q} placeholder="Search titles…" className="w-64" aria-label="Search" />
        <Select
          name="type"
          defaultValue={searchParams.type ?? ''}
          aria-label="Type"
          className="w-44"
          options={[
            { value: '', label: 'All types' },
            { value: 'NEWS', label: 'News' },
            { value: 'ANNOUNCEMENT', label: 'Announcements' },
          ]}
        />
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

      <Table head={['Title', 'Type', 'Status', 'Date', 'Unit', 'Author']} empty={posts.length === 0}>
        {posts.map((p) => (
          <tr key={p.id} className="hover:bg-neutral-50">
            <td className="max-w-md px-4 py-3">
              <Link href={`/admin/posts/${p.id}`} className="font-medium text-neutral-900 hover:text-brand-dark">
                {p.titleEn}
              </Link>
              {p.featured && <span className="ml-2 text-xs text-brand-dark">Pinned</span>}
            </td>
            <td className="px-4 py-3 text-neutral-600">{p.type === 'NEWS' ? 'News' : 'Announcement'}</td>
            <td className="px-4 py-3">
              <StatusBadge status={p.status} />
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-neutral-600">
              {p.publishedAt ? p.publishedAt.toLocaleDateString('en-GB', { timeZone: 'Africa/Dar_es_Salaam' }) : '—'}
            </td>
            <td className="px-4 py-3 text-neutral-600">{p.unit?.abbreviation ?? '—'}</td>
            <td className="px-4 py-3 text-neutral-600">{p.author?.name ?? 'Imported'}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} href={qs} />
    </div>
  );
}
