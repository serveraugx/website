import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Home } from 'lucide-react';
import { getSiteSettings, type PageTreeNode } from '@/lib/content';
import { ui, type Locale } from '@/lib/i18n';
import { cn } from '@/utils/helpers';

export interface Crumb {
  label: string;
  href?: string;
}

function TreeList({
  nodes,
  current,
  locale,
  depth,
}: {
  nodes: PageTreeNode[];
  current: string;
  locale: Locale;
  depth: number;
}) {
  return (
    <ul className={cn(depth > 0 && 'ml-3')}>
      {nodes.map((node) => {
        const active = node.slug === current;
        const onPath = current === node.slug || current.startsWith(`${node.slug}/`);
        const hasChildren = node.children.length > 0;
        return (
          <li key={node.slug}>
            <Link
              href={`/${locale}/${node.slug}`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-start gap-1 py-2 text-[0.95rem] leading-snug hover:text-brand',
                active || onPath ? 'text-brand' : 'text-ink-strong',
                active && 'font-semibold',
              )}
            >
              <span className="mt-1 w-3 shrink-0" aria-hidden>
                {hasChildren && (onPath ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />)}
              </span>
              {node.title}
            </Link>
            {hasChildren && onPath && <TreeList nodes={node.children} current={current} locale={locale} depth={depth + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Inner page frame from the reference design: banner photo, white section
 * navigation on the left overlapping the banner, content on gray at the right.
 */
export default async function InnerPage({
  locale,
  banner,
  crumbs,
  tree,
  currentSlug,
  children,
}: {
  locale: Locale;
  banner?: string | null;
  crumbs: Crumb[];
  tree?: PageTreeNode | null;
  currentSlug?: string;
  children: React.ReactNode;
}) {
  const t = ui(locale);
  const settings = await getSiteSettings();
  const image = banner || settings.defaultBanner;
  const hasTree = Boolean(tree && tree.children.length > 0);

  return (
    <div className="w-full bg-surface-gray pb-12 lg:pb-16">
      <div className="relative h-[140px] bg-brand-light lg:h-[315px]">
        {image && <Image src={image} alt="" fill priority sizes="(min-width: 1025px) 85vw, 100vw" className="object-cover" />}
      </div>

      <div className="flex w-full flex-col lg:flex-row lg:items-start lg:gap-8">
        <div className={cn('order-2 lg:order-1 lg:w-[26.5%] lg:shrink-0 xl:w-[27.5%]', !hasTree && 'hidden lg:block')}>
          {hasTree && tree && (
            <aside className="bg-surface px-6 py-8 lg:-mt-9 lg:pb-12 lg:pl-[50px] lg:pr-7 lg:pt-12 xl:pl-[60px]">
              <nav aria-label={t.inThisSection}>
                <Link
                  href={`/${locale}/${tree.slug}`}
                  className="mb-3 inline-block text-sm text-ink-strong underline underline-offset-4 hover:text-brand"
                >
                  {tree.title}
                </Link>
                <TreeList nodes={tree.children} current={currentSlug ?? ''} locale={locale} depth={0} />
              </nav>
            </aside>
          )}
        </div>

        <div className="order-1 min-w-0 flex-1 pt-6 lg:order-2 lg:pr-[50px] lg:pt-8">
          <nav aria-label="Breadcrumb" className="inner-frame-text mb-8 text-xs text-ink-muted lg:mb-10">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href={`/${locale}`} className="hover:text-brand">
                  <Home className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">{t.home}</span>
                </Link>
              </li>
              {crumbs.map((c, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  <ChevronRight className="h-3 w-3" aria-hidden />
                  {c.href && i < crumbs.length - 1 ? (
                    <Link href={c.href} className="underline underline-offset-2 hover:text-brand">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          {children}
        </div>
      </div>
    </div>
  );
}
