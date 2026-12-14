import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { db } from '@/lib/db';
import { getSectionTree, type PageTreeNode } from '@/lib/content';
import { isLocale, pick, type Locale } from '@/lib/i18n';
import { parseBlocks } from '@/lib/blocks/schema';
import BlockRenderer from '@/components/site/blocks/BlockRenderer';
import RichContent from '@/components/site/RichContent';
import InnerPage, { type Crumb } from '@/components/site/InnerPage';

export const revalidate = 60;

type Params = { locale: string; slug: string[] };

async function getPage(slug: string[]) {
  const path = slug.map(decodeURIComponent).join('/');
  if (path === 'home') return null; // the homepage lives at /{locale}
  return db.page.findFirst({ where: { slug: path, status: 'PUBLISHED' } });
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await getPage(params.slug);
  if (!page || !isLocale(params.locale)) return {};
  return {
    title: pick(page, 'title', params.locale),
    description: pick(page, 'summary', params.locale) || undefined,
    alternates: { languages: { en: `/en/${page.slug}`, sw: `/sw/${page.slug}` } },
  };
}

async function buildCrumbs(slug: string, locale: Locale): Promise<Crumb[]> {
  const parts = slug.split('/');
  const paths = parts.map((_, i) => parts.slice(0, i + 1).join('/'));
  const pages = await db.page.findMany({
    where: { slug: { in: paths }, status: 'PUBLISHED' },
    select: { slug: true, titleEn: true, titleSw: true },
  });
  return paths
    .map((p) => pages.find((pg) => pg.slug === p))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ label: pick(p, 'title', locale), href: `/${locale}/${p.slug}` }));
}

function findTreeNode(node: PageTreeNode, slug: string): PageTreeNode | null {
  if (node.slug === slug) return node;
  for (const child of node.children) {
    const found = findTreeNode(child, slug);
    if (found) return found;
  }
  return null;
}

export default async function CmsPage({ params }: { params: Params }) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const page = await getPage(params.slug);
  if (!page) notFound();

  const [crumbs, { root }] = await Promise.all([
    buildCrumbs(page.slug, locale),
    getSectionTree(page.slug, (p) => pick(p, 'title', locale)),
  ]);
  const title = pick(page, 'title', locale);
  const summary = pick(page, 'summary', locale)?.trim() || '';
  const body = pick(page, 'body', locale)?.trim() || '';
  const bodyPlain = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const blocks = parseBlocks(page.blocks);
  const currentNode = findTreeNode(root, page.slug);
  const childNodes = currentNode?.children ?? [];
  const isOverviewOnly = childNodes.length > 0 && (!bodyPlain || bodyPlain === summary);
  const showLeadSummary = Boolean(summary && bodyPlain && bodyPlain !== summary && !bodyPlain.startsWith(summary.slice(0, 60)));

  return (
    <InnerPage locale={locale} banner={page.heroImage} crumbs={crumbs} tree={root} currentSlug={page.slug}>
      <article>
        {/* Top header band on #f4f4f4 grey (.section-background-none) */}
        <div className="inner-frame-text pb-8 lg:pb-10">
          <header>
            {crumbs.length > 1 && <span className="kicker">{crumbs[0].label}</span>}
            <h1 className="section-title">{title}</h1>
          </header>
          {isOverviewOnly && summary && (
            <p className="mt-5 text-base leading-relaxed text-ink">{summary}</p>
          )}
        </div>

        {/* Main page content in crisp white box (.section-background-white) */}
        {!isOverviewOnly && body && (
          <div className="inner-section-white">
            <div className="inner-frame-text">
              {showLeadSummary && (
                <div className="inner-lead">
                  <p>{summary}</p>
                </div>
              )}
              <RichContent html={body} locale={locale} />
            </div>
          </div>
        )}

        {/* Section / subpage navigation tiles (TU Dortmund .module-tile style) */}
        {childNodes.length > 0 && blocks.length === 0 && (
          <div className="inner-frame-text pt-8 lg:pt-12">
            <ul className="grid gap-6 sm:grid-cols-2">
              {childNodes.map((child) => (
                <li key={child.slug}>
                  <Link
                    href={`/${locale}/${child.slug}`}
                    className="group flex h-full min-h-[116px] flex-col justify-between bg-surface p-6 transition hover:shadow-sm"
                  >
                    <h2 className="text-lg font-normal leading-snug text-brand group-hover:underline">
                      {child.title}
                    </h2>
                    <span className="mt-4 flex justify-end text-brand">
                      <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      {blocks.length > 0 && (
        <div className="mt-6">
          <BlockRenderer blocks={blocks} locale={locale} />
        </div>
      )}
    </InnerPage>
  );
}
