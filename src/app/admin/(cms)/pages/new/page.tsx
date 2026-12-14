import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import PageForm from '../PageForm';

export default async function NewPage({ searchParams }: { searchParams: { parent?: string } }) {
  const user = await actor('AUTHOR');
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title="New page" back={{ href: '/admin/pages', label: 'Pages' }} />
      <PageForm page={null} units={units} user={user} parentSlug={searchParams.parent} />
    </div>
  );
}
