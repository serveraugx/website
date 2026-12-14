import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { actor, scopeWhere } from '@/lib/admin/guard';
import { ButtonLink, FilterBar, PageHeader, Select, Table } from '@/components/admin/ui';
import { LEVELS } from './ProgramForm';

export const dynamic = 'force-dynamic';

export default async function ProgramsAdmin({ searchParams }: { searchParams: { level?: string; unit?: string; deleted?: string } }) {
  const user = await actor('EDITOR');
  const where: Prisma.ProgramWhereInput = {
    ...scopeWhere(user),
    ...(LEVELS.some((l) => l.value === searchParams.level) ? { level: searchParams.level as Prisma.EnumProgramLevelFilter['equals'] } : {}),
    ...(Number(searchParams.unit) ? { unitId: Number(searchParams.unit) } : {}),
  };
  const [programs, units] = await Promise.all([
    db.program.findMany({ where, orderBy: [{ level: 'asc' }, { nameEn: 'asc' }], include: { unit: { select: { abbreviation: true } } } }),
    db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, nameEn: true } }),
  ]);
  return (
    <div>
      <PageHeader
        title="Programmes"
        description="Degree and course programmes, listed on each school's page."
        actions={<ButtonLink href="/admin/programs/new">+ New programme</ButtonLink>}
      />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The programme was deleted.</p>}
      <FilterBar>
        <Select name="level" aria-label="Level" defaultValue={searchParams.level ?? ''} className="w-48" options={[{ value: '', label: 'All levels' }, ...LEVELS]} />
        <Select name="unit" aria-label="Unit" defaultValue={searchParams.unit ?? ''} className="w-64" options={[{ value: '', label: 'All units' }, ...units.map((u) => ({ value: u.id, label: u.nameEn }))]} />
        <button className="border border-neutral-300 bg-white px-4 py-2 text-sm hover:bg-neutral-50">Filter</button>
      </FilterBar>
      <Table head={['Programme', 'Level', 'Duration', 'Unit', 'Offered']} empty={programs.length === 0}>
        {programs.map((p) => (
          <tr key={p.id} className="hover:bg-neutral-50">
            <td className="px-4 py-3">
              <Link href={`/admin/programs/${p.id}`} className="font-medium hover:text-brand-dark">{p.nameEn}</Link>
            </td>
            <td className="px-4 py-3 text-neutral-600">{LEVELS.find((l) => l.value === p.level)?.label}</td>
            <td className="px-4 py-3 text-neutral-600">{p.duration ?? '—'}</td>
            <td className="px-4 py-3 text-neutral-600">{p.unit?.abbreviation ?? '—'}</td>
            <td className="px-4 py-3 text-neutral-600">{p.active ? 'Yes' : 'No'}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
