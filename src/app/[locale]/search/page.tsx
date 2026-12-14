import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { formatDate, isLocale, pick, ui } from '@/lib/i18n';
import InnerPage from '@/components/site/InnerPage';

export const dynamic = 'force-dynamic';

type Props = { params: { locale: string }; searchParams: { q?: string } };

export function generateMetadata({ params }: Props): Metadata {
  return { title: isLocale(params.locale) ? ui(params.locale).search : 'Search', robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = ui(locale);
  const q = (searchParams.q ?? '').trim().slice(0, 100);

  // Prisma parameterizes these values; MySQL's default collation makes `contains` case-insensitive.
  const [pages, posts, units] = q.length >= 2
    ? await Promise.all([
        db.page.findMany({
          where: {
            status: 'PUBLISHED',
            NOT: { slug: 'home' },
            OR: [{ titleEn: { contains: q } }, { titleSw: { contains: q } }, { bodyEn: { contains: q } }, { bodySw: { contains: q } }],
          },
          take: 20,
          select: { slug: true, titleEn: true, titleSw: true, summaryEn: true, summarySw: true },
        }),
        db.post.findMany({
          where: {
            status: 'PUBLISHED',
            OR: [{ titleEn: { contains: q } }, { titleSw: { contains: q } }, { bodyEn: { contains: q } }, { bodySw: { contains: q } }],
          },
          orderBy: { publishedAt: 'desc' },
          take: 20,
          select: { slug: true, titleEn: true, titleSw: true, excerptEn: true, excerptSw: true, publishedAt: true },
        }),
        db.orgUnit.findMany({
          where: { OR: [{ nameEn: { contains: q } }, { nameSw: { contains: q } }, { abbreviation: { contains: q } }] },
          take: 10,
          select: { slug: true, nameEn: true, nameSw: true, summaryEn: true, summarySw: true },
        }),
      ])
    : [[], [], []];

  const results = [
    ...units.map((u) => ({ href: `/${locale}/academics/${u.slug}`, title: pick(u, 'name', locale), text: pick(u, 'summary', locale), meta: '' })),
    ...pages.map((p) => ({ href: `/${locale}/${p.slug}`, title: pick(p, 'title', locale), text: pick(p, 'summary', locale), meta: '' })),
    ...posts.map((p) => ({
      href: `/${locale}/news/${p.slug}`,
      title: pick(p, 'title', locale),
      text: pick(p, 'excerpt', locale),
      meta: p.publishedAt ? formatDate(p.publishedAt, locale) : '',
    })),
  ];

  return (
    <InnerPage locale={locale} crumbs={[{ label: t.search }]}>
      <div className="inner-frame-text pb-8 lg:pb-10">
        <header className="mb-8">
          <span className="kicker">SUZA</span>
          <h1 className="section-title">{t.search}</h1>
        </header>
        <form className="flex max-w-2xl gap-2">
          <label htmlFor="q" className="sr-only">{t.search}</label>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder={t.searchPlaceholder}
            className="min-w-0 flex-1 border border-line bg-surface px-4 py-2.5 focus:border-brand focus:outline-none"
          />
          <button type="submit" className="btn-primary">{t.search}</button>
        </form>
      </div>

      <div className="inner-frame-text pt-2">
        {q && (
          <p className="mb-4 text-sm text-ink-muted">
            {t.resultsFor} “{q}”: {results.length}
          </p>
        )}
        {q && results.length === 0 && <p>{t.noResults}</p>}
        <ul className="space-y-4">
          {results.map((r) => (
            <li key={r.href} className="bg-surface p-6">
              {r.meta && <p className="text-xs text-ink-muted">{r.meta}</p>}
              <Link href={r.href} className="text-lg font-semibold text-brand hover:underline">{r.title}</Link>
              {r.text && <p className="mt-1.5 line-clamp-2 text-sm text-ink">{r.text}</p>}
            </li>
          ))}
        </ul>
      </div>
    </InnerPage>
  );
}
