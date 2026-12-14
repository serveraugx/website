'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Contrast, Globe, Search, X } from 'lucide-react';
import { ui, type Locale } from '@/lib/i18n';
import type { NavItem } from './nav-types';

/** Same page in the other language: /en/about → /sw/about */
export function useAlternateHref(locale: Locale) {
  const pathname = usePathname() ?? `/${locale}`;
  const other = locale === 'en' ? 'sw' : 'en';
  return pathname.replace(new RegExp(`^/${locale}(?=/|$)`), `/${other}`);
}

export function useContrast() {
  const [high, setHigh] = useState(false);
  useEffect(() => {
    setHigh(document.documentElement.dataset.contrast === 'high');
  }, []);
  const toggle = () => {
    const next = !high;
    setHigh(next);
    if (next) document.documentElement.dataset.contrast = 'high';
    else delete document.documentElement.dataset.contrast;
    try {
      localStorage.setItem('contrast', next ? 'high' : 'normal');
    } catch {
      /* storage unavailable: preference lasts for this page view only */
    }
  };
  return { high, toggle };
}

export function SearchDialog({ locale, open, onClose }: { locale: Locale; open: boolean; onClose: () => void }) {
  const t = ui(locale);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.search}
        className="site-frame bg-surface py-8 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <form action={`/${locale}/search`} className="site-container flex items-center gap-3">
          <label htmlFor="site-search" className="sr-only">
            {t.search}
          </label>
          <input
            ref={inputRef}
            id="site-search"
            name="q"
            type="search"
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 border-b-2 border-brand bg-transparent py-2 text-xl text-ink outline-none placeholder:text-ink-muted"
          />
          <button type="submit" className="btn-primary">
            <Search className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t.search}</span>
          </button>
          <button type="button" onClick={onClose} className="p-2 text-ink-muted hover:text-ink" aria-label={t.close}>
            <X className="h-6 w-6" />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function HeaderTools({ locale, metaItems }: { locale: Locale; metaItems: NavItem[] }) {
  const t = ui(locale);
  const alternate = useAlternateHref(locale);
  const { high, toggle } = useContrast();
  const [searchOpen, setSearchOpen] = useState(false);

  const tool = 'flex items-center gap-1.5 text-[0.8rem] text-ink hover:text-brand';

  return (
    <>
      {/* Desktop */}
      <div className="hidden items-center gap-5 lg:flex">
        <nav aria-label="Services">
          <ul className="flex items-center gap-4">
            {metaItems.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href ?? '#'}
                  {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="text-[0.8rem] text-ink hover:text-brand"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <span className="h-5 w-px bg-line" aria-hidden />
        <button type="button" className={tool} onClick={() => setSearchOpen(true)}>
          <Search className="h-4 w-4" aria-hidden /> {t.search}
        </button>
        <button type="button" className={tool} onClick={toggle} aria-pressed={high}>
          <Contrast className="h-4 w-4" aria-hidden /> {t.contrast}
        </button>
        <Link href={alternate} className={tool} hrefLang={locale === 'en' ? 'sw' : 'en'}>
          <Globe className="h-4 w-4" aria-hidden /> {t.otherLanguage}
        </Link>
      </div>

      {/* Mobile */}
      <div className="flex items-center gap-4 lg:hidden">
        <button type="button" onClick={toggle} aria-pressed={high} aria-label={t.contrast} className="p-1 text-ink">
          <Contrast className="h-6 w-6" />
        </button>
        <Link
          href={alternate}
          hrefLang={locale === 'en' ? 'sw' : 'en'}
          aria-label={t.otherLanguage}
          className="text-xl font-semibold text-ink"
        >
          {t.otherLanguageShort}
        </Link>
      </div>

      <SearchDialog locale={locale} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
