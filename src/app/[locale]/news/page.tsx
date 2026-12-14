import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { isLocale, ui } from '@/lib/i18n';
import { cn } from '@/utils/helpers';
import InnerPage from '@/components/site/InnerPage';
import { PostGrid } from '@/components/site/blocks/Tiles';

export const revalidate = 60;
const PER_PAGE = 12;

type Props = { params: { locale: string }; searchParams: { type?: string; page?: string } };

export function generateMetadata({ params }: Props): Metadata {
  return { title: isLocale(params.locale) ? ui(params.locale).news : 'News' };
}

export default async function NewsIndex({ params, searchParams }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = ui(locale);
  const type = searchParams.type === 'announcements' ? 'ANNOUNCEMENT' : 'NEWS';
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where = { type, status: 'PUBLISHED', publishedAt: { lte: new Date() } } as const;

  const [posts, total] = await Promise.all([
    db.post.findMany({
      where,
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.post.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (p: number) => `?${type === 'ANNOUNCEMENT' ? 'type=announcements&' : ''}page=${p}`;
  const title = type === 'NEWS' ? t.news : t.announcements;

  return (
    <InnerPage locale={locale} crumbs={[{ label: title }]}>
      <div className="inner-frame-text pb-8 lg:pb-10">
        <header className="mb-8">
          <span className="kicker">{type === 'NEWS' ? (locale === 'sw' ? 'Habari muhimu' : 'Good to know') : (locale === 'sw' ? 'Taarifa' : 'Notices')}</span>
          <h1 className="section-title">{title}</h1>
        </header>
        <div className="flex gap-1 border-b border-line">
          {[
            { key: 'NEWS', label: t.news, href: `/${locale}/news` },
            { key: 'ANNOUNCEMENT', label: t.announcements, href: `/${locale}/news?type=announcements` },
          ].map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={tab.key === type ? 'page' : undefined}
              className={cn(
                '-mb-px border-b-2 px-4 py-2 font-semibold',
                tab.key === type ? 'border-brand text-brand' : 'border-transparent text-ink hover:text-brand',
              )}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="inner-frame-text pt-2">
        {posts.length ? <PostGrid posts={posts} locale={locale} /> : <p className="text-ink-muted">{t.noResults}</p>}

        {pages > 1 && (
          <nav aria-label={t.page} className="my-10 flex items-center justify-center gap-4">
            {page > 1 && (
              <Link href={qs(page - 1)} className="btn-primary text-sm">
                {t.previous}
              </Link>
            )}
            <span className="text-sm text-ink-muted">
              {t.page} {page} / {pages}
            </span>
            {page < pages && (
              <Link href={qs(page + 1)} className="btn-primary text-sm">
                {t.next}
              </Link>
            )}
          </nav>
        )}
      </div>
    </InnerPage>
  );
}
