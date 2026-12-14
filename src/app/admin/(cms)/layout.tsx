import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { logout } from '@/lib/actions/auth';
import SideNav from '@/components/admin/SideNav';

const NAV = [
  { href: '/admin', label: 'Dashboard', minRole: 'AUTHOR' },
  { href: '/admin/pages', label: 'Pages', minRole: 'AUTHOR' },
  { href: '/admin/posts', label: 'News & Announcements', minRole: 'AUTHOR' },
  { href: '/admin/events', label: 'Events', minRole: 'AUTHOR' },
  { href: '/admin/units', label: 'Schools & Centres', minRole: 'EDITOR' },
  { href: '/admin/people', label: 'People', minRole: 'EDITOR' },
  { href: '/admin/programs', label: 'Programmes', minRole: 'EDITOR' },
  { href: '/admin/media', label: 'Media', minRole: 'AUTHOR' },
  { href: '/admin/menus', label: 'Navigation', minRole: 'ADMIN' },
  { href: '/admin/settings', label: 'Settings', minRole: 'ADMIN' },
  { href: '/admin/users', label: 'Users', minRole: 'ADMIN' },
] as const;

const RANK = { AUTHOR: 1, EDITOR: 2, ADMIN: 3 } as const;

export default async function CmsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen bg-neutral-100 text-neutral-900">
      <aside className="hidden w-60 shrink-0 bg-neutral-900 text-neutral-200 md:block">
        <div className="border-b border-neutral-800 px-5 py-4">
          <Link href="/admin" className="block font-bold text-white">
            SUZA <span className="text-brand">CMS</span>
          </Link>
        </div>
        <SideNav items={NAV.filter((item) => RANK[user.role] >= RANK[item.minRole]).map(({ href, label }) => ({ href, label }))} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3">
          <Link href="/" target="_blank" className="text-sm text-brand-dark hover:underline">
            View website ↗
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/admin/profile" className="hover:text-brand-dark">
              {user.name} <span className="text-neutral-500">· {user.role.toLowerCase()}</span>
            </Link>
            <form action={logout}>
              <button type="submit" className="text-neutral-600 hover:text-neutral-900">
                Log out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
