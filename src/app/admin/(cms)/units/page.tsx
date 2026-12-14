import Link from 'next/link';
import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { ButtonLink, PageHeader, Table } from '@/components/admin/ui';
import { UNIT_TYPES } from './UnitForm';

export const dynamic = 'force-dynamic';

export default async function UnitsAdmin({ searchParams }: { searchParams: { deleted?: string } }) {
  const user = await actor('EDITOR');
  const units = await db.orgUnit.findMany({
    where: user.role !== 'ADMIN' && user.unitId != null ? { id: user.unitId } : {},
    orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
    include: { _count: { select: { people: true, programs: true, posts: true } } },
  });
  return (
    <div>
      <PageHeader
        title="Schools & Centres"
        description="Schools, institutes, centres and directorates shown under Academics."
        actions={user.role === 'ADMIN' ? <ButtonLink href="/admin/units/new">+ New unit</ButtonLink> : null}
      />
      {searchParams.deleted && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">The unit was deleted.</p>}
      <Table head={['Name', 'Type', 'People', 'Programmes', 'Posts', 'Homepage']} empty={units.length === 0}>
        {units.map((u) => (
          <tr key={u.id} className="hover:bg-neutral-50">
            <td className="px-4 py-3">
              <Link href={`/admin/units/${u.id}`} className="font-medium hover:text-brand-dark">
                {u.abbreviation && <span className="mr-2 font-bold text-brand-dark">{u.abbreviation}</span>}
                {u.nameEn}
              </Link>
            </td>
            <td className="px-4 py-3 text-neutral-600">{UNIT_TYPES.find((t) => t.value === u.type)?.label}</td>
            <td className="px-4 py-3 text-neutral-600">{u._count.people}</td>
            <td className="px-4 py-3 text-neutral-600">{u._count.programs}</td>
            <td className="px-4 py-3 text-neutral-600">{u._count.posts}</td>
            <td className="px-4 py-3 text-neutral-600">{u.showOnHome ? 'Yes' : '—'}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
