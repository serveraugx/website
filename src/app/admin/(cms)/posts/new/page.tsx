import { db } from '@/lib/db';
import { actor } from '@/lib/admin/guard';
import { PageHeader } from '@/components/admin/ui';
import PostForm from '../PostForm';

export default async function NewPost() {
  const user = await actor('AUTHOR');
  const units = await db.orgUnit.findMany({ orderBy: { sortOrder: 'asc' } });
  return (
    <div>
      <PageHeader title="New post" back={{ href: '/admin/posts', label: 'News & Announcements' }} />
      <PostForm post={null} units={units} user={user} />
    </div>
  );
}
