import Link from 'next/link';
import { db } from '@/lib/db';
import { actor, scopeWhere } from '@/lib/admin/guard';
import { hasRole } from '@/lib/auth';
import { ButtonLink, Card } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function AdminHome({ searchParams }: { searchParams: { denied?: string } }) {
  const user = await actor('AUTHOR');
  const editor = hasRole(user, 'EDITOR');
  const scope = scopeWhere(user, { author: true });

  const [pages, news, announcements, events, units, people, pendingPosts, pendingPages, activity] = await Promise.all([
    db.page.count({ where: scopeWhere(user) }),
    db.post.count({ where: { ...scope, type: 'NEWS' } }),
    db.post.count({ where: { ...scope, type: 'ANNOUNCEMENT' } }),
    db.event.count({ where: { startsAt: { gte: new Date() } } }),
    db.orgUnit.count(),
    db.person.count({ where: scopeWhere(user) }),
    db.post.findMany({ where: { ...scope, status: 'DRAFT' }, orderBy: { updatedAt: 'desc' }, take: 8, include: { author: { select: { name: true } } } }),
    db.page.findMany({ where: { ...scopeWhere(user), status: 'DRAFT' }, orderBy: { updatedAt: 'desc' }, take: 8, include: { author: { select: { name: true } } } }),
    db.auditLog.findMany({ where: editor ? {} : { userId: user.id }, orderBy: { id: 'desc' }, take: 10, include: { user: { select: { name: true } } } }),
  ]);

  const stats = [
    { label: 'Pages', value: pages, href: '/admin/pages' },
    { label: 'News', value: news, href: '/admin/posts?type=NEWS' },
    { label: 'Announcements', value: announcements, href: '/admin/posts?type=ANNOUNCEMENT' },
    { label: 'Upcoming events', value: events, href: '/admin/events' },
    { label: 'Schools & Centres', value: units, href: '/admin/units' },
    { label: 'People', value: people, href: '/admin/people' },
  ];
  const drafts = [
    ...pendingPosts.map((p) => ({ key: `post-${p.id}`, title: p.titleEn, kind: p.type === 'NEWS' ? 'News' : 'Announcement', by: p.author?.name, href: `/admin/posts/${p.id}`, at: p.updatedAt })),
    ...pendingPages.map((p) => ({ key: `page-${p.id}`, title: p.titleEn, kind: 'Page', by: p.author?.name, href: `/admin/pages/${p.id}`, at: p.updatedAt })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-6">
      {searchParams.denied && (
        <p role="alert" className="bg-amber-50 px-4 py-2 text-sm text-amber-800">
          You don&apos;t have permission to open that section.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
        <div className="flex gap-2">
          <ButtonLink href="/admin/posts/new">+ News / announcement</ButtonLink>
          <ButtonLink href="/admin/events/new" variant="secondary">+ Event</ButtonLink>
          <ButtonLink href="/admin/pages/new" variant="secondary">+ Page</ButtonLink>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="border-t-4 border-brand bg-white p-4 hover:shadow-sm">
            <p className="text-sm text-neutral-500">{s.label}</p>
            <p className="text-3xl font-bold tabular-nums">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={editor ? 'Drafts waiting for review' : 'My drafts'}>
          {drafts.length === 0 ? (
            <p className="text-sm text-neutral-500">No drafts.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {drafts.map((d) => (
                <li key={d.key} className="flex items-baseline justify-between gap-3 py-2">
                  <Link href={d.href} className="min-w-0 truncate font-medium hover:text-brand-dark">{d.title}</Link>
                  <span className="shrink-0 text-xs text-neutral-500">
                    {d.kind}
                    {d.by ? ` · ${d.by}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent activity">
          {activity.length === 0 ? (
            <p className="text-sm text-neutral-500">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-neutral-100 text-sm">
              {activity.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 py-2">
                  <span className="truncate">
                    <span className="font-medium">{a.user?.name ?? 'Someone'}</span> {a.action.replace('.', ' → ')} <span className="text-neutral-500">#{a.entityId}</span>
                  </span>
                  <span className="shrink-0 text-xs text-neutral-500">{a.createdAt.toLocaleString('en-GB', { timeZone: 'Africa/Dar_es_Salaam', dateStyle: 'short', timeStyle: 'short' })}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
