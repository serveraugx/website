'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight, ChevronLeft, ExternalLink, Menu, Search, X } from 'lucide-react';
import { ui, type Locale } from '@/lib/i18n';
import type { NavItem } from './nav-types';
import { SearchDialog } from './HeaderTools';

/**
 * Mobile navigation (below 1025px): fixed bottom bar with a round green menu button,
 * opening a full-screen drill-down menu — the reference design's mobile pattern.
 */
export default function MobileNav({
  locale,
  items,
  metaItems,
}: {
  locale: Locale;
  items: NavItem[];
  metaItems: NavItem[];
}) {
  const t = ui(locale);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [trail, setTrail] = useState<NavItem[]>([]); // drill-down path

  useEffect(() => {
    setOpen(false);
    setTrail([]);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = trail[trail.length - 1];
  const list = current ? current.children : items;

  return (
    <div className="lg:hidden">
      {/* Bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-50 flex h-14 items-center justify-around bg-surface-dark text-white">
        <button type="button" onClick={() => setSearchOpen(true)} aria-label={t.search} className="p-2">
          <Search className="h-5 w-5" />
        </button>
        {metaItems.slice(0, 1).map((item) => (
          <Link key={item.id} href={item.href ?? '#'} className="max-w-[5.5rem] truncate p-2 text-xs font-semibold">
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t.close : t.menu}
          className="-mt-8 flex h-16 w-16 items-center justify-center rounded-full border-4 border-surface-dark bg-brand text-white shadow-lg"
        >
          {open ? <X className="h-7 w-7" /> : <Menu className="h-7 w-7" />}
        </button>
        {metaItems.slice(1, 3).map((item) => (
          <Link key={item.id} href={item.href ?? '#'} className="max-w-[5.5rem] truncate p-2 text-xs font-semibold">
            {item.label}
          </Link>
        ))}
      </div>

      {/* Drawer */}
      {open && (
        <nav
          id="mobile-menu"
          aria-label={t.mainMenu}
          className="fixed inset-x-0 bottom-14 top-0 z-40 overflow-y-auto bg-surface"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-4">
            {current ? (
              <button
                type="button"
                onClick={() => setTrail(trail.slice(0, -1))}
                className="flex items-center gap-1 font-semibold text-brand"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden /> {trail.length > 1 ? trail[trail.length - 2].label : t.mainMenu}
              </button>
            ) : (
              <p className="font-semibold text-ink-strong">{t.mainMenu}</p>
            )}
          </div>

          {current?.href && (
            <Link href={current.href} className="block bg-brand px-4 py-3 text-lg font-semibold text-white">
              {current.label}
            </Link>
          )}

          <ul>
            {list.map((item, idx) => {
              // Green background separates the topic rows from target groups at the top level.
              const greenRow = !current && item.navRow !== 1;
              const firstGreen = greenRow && (idx === 0 || list[idx - 1].navRow === 1);
              return (
                <li key={item.id} className={firstGreen ? 'mt-4' : undefined}>
                  <div className="flex items-stretch border-b border-line">
                    {item.href ? (
                      <Link
                        href={item.href}
                        {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="flex-1 px-4 py-3 font-semibold text-ink-strong"
                      >
                        {item.label}
                        {item.external && <ExternalLink className="ml-1 inline h-3 w-3" aria-hidden />}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => item.children.length && setTrail([...trail, item])}
                        className="flex-1 px-4 py-3 text-left font-semibold text-ink-strong"
                      >
                        {item.label}
                      </button>
                    )}
                    {item.children.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTrail([...trail, item])}
                        className="border-l border-line px-4 text-brand"
                        aria-label={`${t.showSubmenu} “${item.label}”`}
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {!current && metaItems.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-px bg-line">
              {metaItems.map((item) => (
                <li key={item.id} className="bg-surface-gray">
                  <Link
                    href={item.href ?? '#'}
                    {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    className="block px-4 py-3 text-sm text-ink"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}

      <SearchDialog locale={locale} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
