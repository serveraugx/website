import Link from 'next/link';
import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { ButtonLink, PageHeader, Table } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function UsersAdmin() {
  await actor('ADMIN');
  const users = await db.user.findMany({ orderBy: [{ active: 'desc' }, { role: 'asc' }, { name: 'asc' }], include: { unit: { select: { abbreviation: true, nameEn: true } } } });
  return (
    <div>
      <PageHeader title="Users" description="Staff accounts that can sign in to the CMS." actions={<ButtonLink href="/admin/users/new">+ New user</ButtonLink>} />
      <Table head={['Name', 'Email', 'Role', 'Unit', 'Last sign-in', 'Status']}>
        {users.map((u) => (
          <tr key={u.id} className="hover:bg-neutral-50">
            <td className="px-4 py-3">
              <Link href={`/admin/users/${u.id}`} className="font-medium hover:text-brand-dark">{u.name}</Link>
            </td>
            <td className="px-4 py-3 text-neutral-600">{u.email}</td>
            <td className="px-4 py-3 text-neutral-600">{u.role.charAt(0) + u.role.slice(1).toLowerCase()}</td>
            <td className="px-4 py-3 text-neutral-600">{u.unit?.abbreviation ?? u.unit?.nameEn ?? '—'}</td>
            <td className="px-4 py-3 text-neutral-600">{u.lastLoginAt ? u.lastLoginAt.toLocaleString('en-GB', { timeZone: 'Africa/Dar_es_Salaam' }) : 'Never'}</td>
            <td className="px-4 py-3">{u.active ? <span className="text-green-700">Active</span> : <span className="text-neutral-500">Disabled</span>}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
