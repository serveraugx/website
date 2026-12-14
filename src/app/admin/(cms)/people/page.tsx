import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, scopeWhere } from '@/lib/admin/guard';
import { ButtonLink, FilterBar, PageHeader, Pagination, Select, Table, TextInput } from '@/components/admin/ui';
import { GROUPS } from './PersonForm';

export const dynamic = 'force-dynamic';
const PER_PAGE = 40;

export default async function PeopleAdmin({ searchParams }: { searchParams: { q?: string; group?: string; unit?: string; page?: string; deleted?: string } }) {
  const user = await actor('EDITOR');
  const q = (searchParams.q ?? '').trim();
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where: Prisma.PersonWhereInput = {
    ...scopeWhere(user),
    ...(GROUPS.some((g) => g.value === searchParams.group) ? { group: searchParams.group as Prisma.EnumPersonGroupFilter['equals'] } : {}),
    ...(Number(searchParams.unit) ? { unitId: Number(searchParams.unit) } : {}),
    ...(q ? { OR: [{ name: { contains: q } }, { positionEn: { contains: q } }] } : {}),
  };
  const [people, total, units] = await Promise.all([
    db.person.findMany({
      where,
      orderBy: [{ group: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { unit: { select: { abbreviation: true } } },
    }),
    db.person.count({ where }),
    db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, nameEn: true } }),
  ]);
  return (
    <div>
      <PageHeader title="People" description={`${total} people`} actions={<ButtonLink href="/admin/people/new">+ New person</ButtonLink>} />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The person was deleted.</p>}
      <FilterBar>
        <TextInput name="q" defaultValue={q} placeholder="Search name or position…" className="w-64" aria-label="Search" />
        <Select name="group" aria-label="Group" defaultValue={searchParams.group ?? ''} className="w-52" options={[{ value: '', label: 'All groups' }, ...GROUPS]} />
        <Select name="unit" aria-label="Unit" defaultValue={searchParams.unit ?? ''} className="w-64" options={[{ value: '', label: 'All units' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]} />
        <button className="border border-neutral-300 bg-white px-4 py-2 text-sm hover:bg-neutral-50">Filter</button>
      </FilterBar>
      <Table head={['', 'Name', 'Position', 'Group', 'Unit']} empty={people.length === 0}>
        {people.map((p) => (
          <tr key={p.id} className="hover:bg-neutral-50">
            <td className="w-14 px-4 py-2">
              {p.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- small admin thumbnail
                <img src={p.photo} alt="" className="h-10 w-10 object-cover object-top" />
              ) : (
                <span className="block h-10 w-10 bg-neutral-100" />
              )}
            </td>
            <td className="px-4 py-2">
              <Link href={`/admin/people/${p.id}`} className="font-medium hover:text-brand-dark">
                {[p.title, p.name].filter(Boolean).join(' ')}
              </Link>
            </td>
            <td className="px-4 py-2 text-neutral-600">{p.positionEn ?? '—'}</td>
            <td className="px-4 py-2 text-neutral-600">{GROUPS.find((g) => g.value === p.group)?.label}</td>
            <td className="px-4 py-2 text-neutral-600">{p.unit?.abbreviation ?? '—'}</td>
          </tr>
        ))}
      </Table>
      <Pagination page={page} pages={Math.ceil(total / PER_PAGE)} href={(n) => `?${new URLSearchParams({ ...searchParams, page: String(n) } as Record<string, string>)}`} />
    </div>
  );
}
