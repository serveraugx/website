import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ExternalLink, FileText, Megaphone, Newspaper, Pin } from 'lucide-react';
import { formatDate, isExternal, localizeHref, pick, tr, type Locale } from '@/lib/i18n';
import type { Block } from '@/lib/blocks/schema';
import type { OrgUnit, Post } from '@prisma/client';

/** News tile: image on top, date, bold title, teaser text, green arrow bottom-right. */
export function PostTile({ post, locale }: { post: Post; locale: Locale }) {
  const bodyPlain = pick(post, 'body', locale)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const raw = pick(post, 'excerpt', locale).trim() || bodyPlain.slice(0, 160).trim();
  // Imported teasers are often cut mid-sentence: mark them as shortened.
  const excerpt = raw && !/[.!?…:)"”]$/.test(raw) ? `${raw}…` : raw;
  const isPdf = !!post.attachment;
  const sw = locale === 'sw';
  const label = isPdf ? (sw ? 'Hati' : 'Document') : post.type === 'ANNOUNCEMENT' ? (sw ? 'Tangazo' : 'Announcement') : sw ? 'Habari' : 'News';
  const Icon = isPdf ? FileText : post.type === 'ANNOUNCEMENT' ? Megaphone : Newspaper;
  return (
    <Link
      href={`/${locale}/news/${post.slug}`}
      className="group flex h-full flex-col border border-line bg-surface transition hover:shadow-md"
    >
      <div className="relative aspect-[2/1] overflow-hidden bg-surface-gray">
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt=""
            fill
            sizes="(min-width: 1025px) 300px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-brand-light text-brand-dark" aria-hidden>
            <Icon className="h-10 w-10" strokeWidth={1.5} />
            <span className="text-xs font-semibold uppercase tracking-[0.12em]">{label}</span>
          </div>
        )}
        {isPdf && post.coverImage && (
          <span className="absolute left-0 top-0 bg-brand px-2 py-0.5 text-xs font-semibold text-white">PDF</span>
        )}
        {post.featured && (
          <span className="absolute bottom-0 right-5 z-[1] translate-y-1/2 bg-brand px-2 py-2 text-white" title="Pinned">
            <Pin className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-6 pb-5 pt-7">
        {post.publishedAt && (
          <time dateTime={post.publishedAt.toISOString()} className="mb-2 block text-[0.8125rem] text-ink-muted">
            {formatDate(post.publishedAt, locale)}
          </time>
        )}
        <h3 className="mb-4 text-[1.05rem] font-bold leading-[1.38] text-ink-strong group-hover:text-brand">
          {pick(post, 'title', locale)}
        </h3>
        {excerpt && <p className="mb-5 line-clamp-4 text-[0.9375rem] leading-[1.55] text-ink">{excerpt}</p>}
        <ArrowRight className="mt-auto h-4 w-4 self-end text-brand transition-transform group-hover:translate-x-0.5" aria-hidden />
      </div>
    </Link>
  );
}

export function PostGrid({ posts, locale }: { posts: Post[]; locale: Locale }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
      {posts.map((post) => (
        <PostTile key={post.id} post={post} locale={locale} />
      ))}
    </div>
  );
}

type TopicTilesBlock = Extract<Block, { type: 'topicTiles' }>;

/** Three photo tiles with white caption boxes; optional green highlight tile first. */
export function TopicTiles({ block, locale }: { block: TopicTilesBlock; locale: Locale }) {
  return (
    <div className="grid gap-[3px] md:grid-cols-3">
      {block.highlight && (
        <Link
          href={localizeHref(block.highlight.href, locale)}
          className="flex min-h-[260px] flex-col justify-between bg-gradient-to-br from-[#76ad12] to-brand p-6 text-white lg:min-h-[410px]"
        >
          <p className="whitespace-pre-line text-2xl font-bold leading-snug lg:text-[1.9rem]">
            {tr(block.highlight.title, locale)}
          </p>
          <span className="flex items-center gap-2 self-end font-semibold">
            {tr(block.highlight.linkLabel, locale)} <ArrowRight className="h-5 w-5" aria-hidden />
          </span>
        </Link>
      )}
      {block.items.map((item, i) => {
        const external = isExternal(item.href);
        return (
          <Link
            key={i}
            href={localizeHref(item.href, locale)}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="group relative block min-h-[320px] overflow-hidden lg:min-h-[410px]"
          >
            <Image
              src={item.image}
              alt={item.imageAlt ? tr(item.imageAlt, locale) : ''}
              fill
              sizes="(min-width: 768px) 33vw, 100vw"
              className="object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute bottom-[7%] left-0 right-[7%] flex min-h-[35%] flex-col bg-surface p-4 lg:p-5">
              <span className="mb-1 text-xs font-semibold text-brand">{tr(item.category, locale)}</span>
              <span className="font-semibold leading-snug text-ink-strong">{tr(item.title, locale)}</span>
              {external ? (
                <ExternalLink className="mt-auto h-4 w-4 self-end text-brand" aria-hidden />
              ) : (
                <ArrowRight className="mt-auto h-4 w-4 self-end text-brand" aria-hidden />
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/** Schools / centres from the database. */
export function UnitTiles({ units, locale }: { units: OrgUnit[]; locale: Locale }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
      {units.map((unit) => (
        <Link
          key={unit.id}
          href={`/${locale}/academics/${unit.slug}`}
          className="group flex h-full flex-col border border-line bg-surface p-6 transition hover:border-brand hover:shadow-md"
        >
          {unit.abbreviation && <span className="mb-2 block text-2xl font-bold text-brand">{unit.abbreviation}</span>}
          <h3 className="mb-4 text-[1.05rem] font-bold leading-snug text-ink-strong group-hover:text-brand">
            {pick(unit, 'name', locale)}
          </h3>
          {pick(unit, 'summary', locale) && (
            <p className="mb-5 line-clamp-3 text-[0.9375rem] leading-relaxed text-ink">{pick(unit, 'summary', locale)}</p>
          )}
          <ArrowRight className="mt-auto h-4 w-4 self-end text-brand transition group-hover:translate-x-1" aria-hidden />
        </Link>
      ))}
    </div>
  );
}
