import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { actor, assertCanEdit, Forbidden } from '@/lib/admin/guard';
import { PageHeader, StatusBadge } from '@/components/admin/ui';
import PostForm from '../PostForm';

export const dynamic = 'force-dynamic';

export default async function EditPost({ params, searchParams }: { params: { id: string }; searchParams: { created?: string } }) {
  const user = await actor('AUTHOR');
  const post = await db.post.findUnique({ where: { id: Number(params.id) || 0 } });
  if (!post) notFound();
  let readOnlyReason = '';
  try {
    assertCanEdit(user, post);
  } catch (e) {
    if (e instanceof Forbidden) readOnlyReason = e.message;
    else throw e;
  }
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });

  return (
    <div>
      <PageHeader
        title={post.titleEn}
        back={{ href: '/admin/posts', label: 'News & Announcements' }}
        actions={
          <>
            <StatusBadge status={post.status} />
            {post.status === 'PUBLISHED' && (
              <a href={`/en/news/${post.slug}`} target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:underline">
                View on website ↗
              </a>
            )}
          </>
        }
      />
      {searchParams.created && <p className="mb-4 bg-green-50 px-4 py-2 text-sm text-green-800">Post created.</p>}
      {readOnlyReason ? (
        <p className="bg-amber-50 px-4 py-3 text-sm text-amber-800">{readOnlyReason}</p>
      ) : (
        <PostForm post={post} units={units} user={user} />
      )}
    </div>
  );
}
