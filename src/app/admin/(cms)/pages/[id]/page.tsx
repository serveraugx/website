import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, assertCanEdit, Forbidden } from '@/lib/admin/guard';
import { PageHeader, StatusBadge } from '@/components/admin/ui';
import PageForm from '../PageForm';

export const dynamic = 'force-dynamic';

export default async function EditPage({ params, searchParams }: { params: { id: string }; searchParams: { created?: string; error?: string } }) {
  const user = await actor('AUTHOR');
  const page = await db.page.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!page) notFound();
  let readOnlyReason = '';
  try {
    assertCanEdit(user, page);
  } catch (e) {
    if (e instanceof Forbidden) readOnlyReason = e.message;
    else throw e;
  }
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  const publicPath = page.slug === 'home' ? '/en' : `/en/${page.slug}`;

  return (
    <div>
      <PageHeader
        title={page.slug === 'home' ? 'Homepage' : page.titleEn}
        back={{ href: '/admin/pages', label: 'Pages' }}
        actions={
          <>
            <StatusBadge status={page.status} />
            {page.status === 'PUBLISHED' && (
              <a href={publicPath} target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:underline">
                View on website ↗
              </a>
            )}
          </>
        }
      />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Page created.</p>}
      {searchParams.error === 'children' && (
        <p className="mb-4 bg-amber-50 px-4 py-2 text-sm text-amber-800">This page has sub-pages. Move or delete them first.</p>
      )}
      {readOnlyReason ? <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">{readOnlyReason}</p> : <PageForm page={page} units={units} user={user} />}
    </div>
  );
}
