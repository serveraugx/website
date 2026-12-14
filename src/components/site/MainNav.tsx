'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ExternalLink, X } from 'lucide-react';
import { cn } from '@/utils/helpers';
import type { NavItem } from './nav-types';

function NavLink({ item, className, onNavigate }: { item: NavItem; className?: string; onNavigate?: () => void }) {
  if (!item.href) return <span className={className}>{item.label}</span>;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={className}
    >
      {item.label}
      {item.external && <ExternalLink className="ml-1 inline h-3 w-3 align-baseline" aria-hidden />}
    </Link>
  );
}

/**
 * Desktop mega-menu: a white "target group" row and a green "topic" row.
 * Clicking a top-level item opens a panel with a teaser and the sub-pages in columns.
 */
export default function MainNav({
  items,
  label,
  badge,
}: {
  items: NavItem[];
  label: string;
  badge: { label: string; image: string; href?: string } | null;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const open = items.find((i) => i.id === openId) ?? null;

  // Close on route change, Escape and outside click.
  useEffect(() => setOpenId(null), [pathname]);
  useEffect(() => {
    if (openId === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null);
    const onClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [openId]);

  const rows = [items.filter((i) => i.navRow === 1), items.filter((i) => i.navRow !== 1)];

  const renderTop = (item: NavItem, onGreen: boolean) => {
    const isOpen = openId === item.id;
    const base = cn(
      'relative block px-[1.1rem] py-3 text-[0.95rem] font-semibold transition-colors',
      onGreen ? 'text-white hover:bg-brand-dark' : 'text-ink hover:text-brand',
      isOpen && (onGreen ? 'bg-brand-dark' : 'text-brand'),
    );
    if (item.children.length === 0) return <NavLink item={item} className={base} />;
    return (
      <button
        type="button"
        className={base}
        aria-expanded={isOpen}
        aria-controls="mega-panel"
        onClick={() => setOpenId(isOpen ? null : item.id)}
      >
        {item.label}
        {isOpen && (
          <span
            aria-hidden
            className={cn(
              'absolute bottom-0 left-1/2 h-0 w-0 -translate-x-1/2 border-x-8 border-b-8 border-x-transparent',
              'border-b-white',
            )}
          />
        )}
      </button>
    );
  };

  return (
    <div ref={rootRef} className="relative pt-[15px]">
      <div className="flex items-start gap-[15px]">
        <nav aria-label={label} className="min-w-0 flex-1 shadow-sm">
          {rows.map((row, idx) =>
            row.length ? (
              <ul key={idx} className={cn('flex flex-wrap px-6', idx === 0 ? 'bg-surface' : 'bg-brand')}>
                {row.map((item) => (
                  <li key={item.id}>{renderTop(item, idx === 1)}</li>
                ))}
              </ul>
            ) : null,
          )}
        </nav>

        {badge &&
          (() => {
            const content = (
              <>
                <span className="self-start text-[0.65rem] leading-tight text-ink">{badge.label}</span>
                <Image src={badge.image} alt="" width={110} height={63} className="h-[52px] w-auto" />
              </>
            );
            const cls = 'flex min-h-[96px] w-[147px] shrink-0 flex-col items-center justify-center gap-1 bg-surface px-2.5 py-2 shadow-sm';
            return badge.href ? (
              <a href={badge.href} target="_blank" rel="noopener noreferrer" className={cls}>
                {content}
              </a>
            ) : (
              <div className={cls}>{content}</div>
            );
          })()}
      </div>

      {open && (
        <div id="mega-panel" className="absolute inset-x-0 top-full z-50 bg-surface shadow-xl">
          <div className="flex max-h-[70vh] gap-10 overflow-y-auto p-8">
            {open.teaser && (
              <div className="w-64 shrink-0">
                {open.teaser.image && (
                  <Image
                    src={open.teaser.image}
                    alt=""
                    width={256}
                    height={170}
                    className="mb-4 aspect-[3/2] w-full object-cover"
                  />
                )}
                {open.teaser.title && <p className="mb-2 font-semibold text-ink-strong">{open.teaser.title}</p>}
                {open.teaser.text && <p className="text-sm leading-relaxed text-ink">{open.teaser.text}</p>}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
                {open.href ? (
                  <Link href={open.href} className="group flex items-center gap-2 text-xl text-brand">
                    {open.label}
                    <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" aria-hidden />
                  </Link>
                ) : (
                  <p className="text-xl text-brand">{open.label}</p>
                )}
                <button
                  type="button"
                  onClick={() => setOpenId(null)}
                  className="p-1 text-ink-muted hover:text-ink"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <ul className="columns-1 gap-8 md:columns-2 xl:columns-3">
                {open.children.map((child) => (
                  <li key={child.id} className="mb-5 break-inside-avoid">
                    <NavLink
                      item={child}
                      onNavigate={() => setOpenId(null)}
                      className="font-semibold text-ink-strong hover:text-brand"
                    />
                    {child.children.length > 0 && (
                      <ul className="mt-1.5 space-y-1 border-l-2 border-brand-light pl-3">
                        {child.children.map((grand) => (
                          <li key={grand.id}>
                            <NavLink
                              item={grand}
                              onNavigate={() => setOpenId(null)}
                              className="text-sm text-ink hover:text-brand"
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
