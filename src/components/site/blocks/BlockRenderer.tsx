import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  Clock,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  GraduationCap,
  HeartHandshake,
  Home,
  Laptop,
  Library,
  Lightbulb,
  Newspaper,
  Signpost,
  Users,
} from 'lucide-react';
import { db } from '@/lib/db';
import { cleanHtml, getSiteSettings } from '@/lib/content';
import { isExternal, localizeHref, pick, tr, ui, type Locale } from '@/lib/i18n';
import type { Block } from '@/lib/blocks/schema';
import { cn } from '@/utils/helpers';
import RichContent from '../RichContent';
import Stage from './Stage';
import { PostGrid, TopicTiles, UnitTiles } from './Tiles';
import VideoBlock from './VideoBlock';

const ICONS = {
  lightbulb: Lightbulb,
  signpost: Signpost,
  'graduation-cap': GraduationCap,
  'book-open': BookOpen,
  calendar: Calendar,
  clock: Clock,
  globe: Globe,
  users: Users,
  home: Home,
  laptop: Laptop,
  library: Library,
  flask: FlaskConical,
  'file-text': FileText,
  briefcase: Briefcase,
  'heart-handshake': HeartHandshake,
  newspaper: Newspaper,
} as const;

function linkProps(href: string, locale: Locale) {
  return isExternal(href)
    ? { href, target: '_blank', rel: 'noopener noreferrer' }
    : { href: localizeHref(href, locale) };
}

async function BlockView({ block, locale }: { block: Block; locale: Locale }) {
  const t = ui(locale);

  switch (block.type) {
    case 'stage':
      return <Stage block={block} locale={locale} />;

    case 'heading': {
      const Tag = block.level === 1 ? 'h1' : 'h2';
      return (
        <header className="site-container mb-8 lg:mb-10">
          {block.kicker && <span className="kicker">{tr(block.kicker, locale)}</span>}
          <Tag className="section-title">{tr(block.title, locale)}</Tag>
        </header>
      );
    }

    case 'postList': {
      const posts = await db.post.findMany({
        where: { type: block.postType, status: 'PUBLISHED', publishedAt: { lte: new Date() } },
        orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }],
        take: block.limit,
      });
      return (
        <div className="site-container">
          <PostGrid posts={posts} locale={locale} />
          {block.buttonLabel && block.buttonHref && (
            <div className="mt-8 flex justify-center lg:mt-10">
              <Link {...linkProps(block.buttonHref, locale)} className="btn-primary">
                {tr(block.buttonLabel, locale)} <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
            </div>
          )}
        </div>
      );
    }

    case 'iconLinks':
      return (
        <div className="site-container">
          <div className="flex flex-col items-center gap-x-6 gap-y-3 md:flex-row md:flex-wrap md:justify-center">
            <p className="font-semibold text-ink-strong">{tr(block.title, locale)}</p>
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-3">
              {block.items.map((item, i) => {
                const Icon = ICONS[item.icon];
                return (
                  <li key={i}>
                    <Link {...linkProps(item.href, locale)} className="flex items-center gap-2 text-ink hover:text-brand">
                      <Icon className="h-5 w-5" aria-hidden />
                      {tr(item.label, locale)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      );

    case 'topicTiles':
      return (
        <div className="site-container">
          <TopicTiles block={block} locale={locale} />
        </div>
      );

    case 'unitTiles': {
      const units = await db.orgUnit.findMany({
        where: { type: { in: block.unitTypes }, showOnHome: true },
        orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
      });
      return (
        <div className="site-container">
          <UnitTiles units={units} locale={locale} />
        </div>
      );
    }

    case 'text':
      return (
        <div className="site-container">
          {block.title && <h2 className="section-title mb-6 lg:mb-8">{tr(block.title, locale)}</h2>}
          <RichContent html={tr(block.html, locale)} locale={locale} className={cn('prose-site text-[0.95rem]', block.columns === 2 && 'md:columns-2 md:gap-10')} />
        </div>
      );

    case 'statistics':
      return (
        <div className="site-container">
          <ul className="flex flex-wrap justify-center gap-x-16 gap-y-8 py-6 text-center">
            {block.items.map((item, i) => {
              const inner = (
                <>
                  <span className="block text-6xl font-light tabular-nums text-brand lg:text-7xl">{item.value}</span>
                  <span className="mx-auto mt-3 block max-w-[10rem] text-lg text-ink">{tr(item.label, locale)}</span>
                </>
              );
              return (
                <li key={i}>
                  {item.href ? (
                    <Link {...linkProps(item.href, locale)} className="block [&>span:last-child]:underline [&>span:last-child]:underline-offset-4">
                      {inner}
                    </Link>
                  ) : (
                    inner
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      );

    case 'video': {
      const settings = await getSiteSettings();
      return (
        <div className="site-container">
          <VideoBlock
            title={tr(block.title, locale)}
            image={block.image}
            youtubeId={block.youtubeId}
            logo={settings.logo}
            playLabel={t.playVideo}
            consentText={t.videoConsent}
          />
        </div>
      );
    }

    case 'textImage':
      return (
        <div className="site-container">
          <div className="mx-auto grid max-w-4xl items-start gap-8 md:grid-cols-2 md:gap-10">
            <div>
              <h2 className="section-title mb-6">{tr(block.title, locale)}</h2>
              <div
                className="prose-site text-sm"
                dangerouslySetInnerHTML={{ __html: cleanHtml(tr(block.html, locale), locale) }}
              />
              {block.buttonLabel && block.href && (
                <Link {...linkProps(block.href, locale)} className="btn-primary mt-4 text-sm">
                  {tr(block.buttonLabel, locale)}
                  {isExternal(block.href) ? (
                    <ExternalLink className="h-4 w-4" aria-hidden />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  )}
                </Link>
              )}
            </div>
            <Image
              src={block.image}
              alt={block.imageAlt ? tr(block.imageAlt, locale) : ''}
              width={480}
              height={360}
              className="h-auto w-full object-contain"
            />
          </div>
        </div>
      );

    case 'figures':
      return (
        <div className="site-container">
          <h2 className="section-title mb-8 lg:mb-10">{tr(block.title, locale)}</h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {block.items.map((item, i) => {
              const inner = (
                <div className="relative h-full min-h-[200px] bg-gradient-to-b from-figure-from to-figure-to px-5 pb-12 pt-5 text-white lg:px-8">
                  <span className="block border-t-2 border-white/90 pt-4 text-5xl font-bold tabular-nums">{item.value}</span>
                  <span className="mt-2 block text-sm font-bold uppercase">{tr(item.label, locale)}</span>
                  <span className="absolute bottom-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white text-figure-to">
                    <BarChart3 className="h-4 w-4" aria-hidden />
                  </span>
                </div>
              );
              return (
                <li key={i}>
                  {item.href ? <Link {...linkProps(item.href, locale)} className="block h-full">{inner}</Link> : inner}
                </li>
              );
            })}
          </ul>
        </div>
      );

    case 'people': {
      const directory = block.filter === 'directory';
      const people = await db.person.findMany({
        where: { group: block.group, ...(directory ? { positionEn: { not: null } } : {}) },
        orderBy: directory ? [{ name: 'asc' }] : [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: { unit: { select: { abbreviation: true, slug: true } } },
      });
      if (directory) {
        return (
          <div className="site-container">
            <ul className="grid gap-4 md:grid-cols-2">
              {people.map((person) => (
                <li key={person.id} className="flex gap-4 border border-line bg-surface p-4">
                  <div className="relative h-24 w-20 shrink-0 overflow-hidden bg-surface-gray">
                    {person.photo ? (
                      <Image src={person.photo} alt="" fill sizes="80px" className="object-cover object-top" />
                    ) : (
                      <Users className="absolute inset-0 m-auto h-8 w-8 text-line" aria-hidden />
                    )}
                  </div>
                  <div className="min-w-0 text-sm">
                    <Link href={`/${locale}/people/${person.slug}`} className="font-semibold text-ink-strong hover:text-brand">
                      {[person.title, person.name].filter(Boolean).join(' ')}
                    </Link>
                    <p className="text-ink">{pick(person, 'position', locale)}</p>
                    {person.unit && (
                      <Link href={`/${locale}/academics/${person.unit.slug}`} className="text-xs text-ink-muted hover:text-brand">
                        {person.unit.abbreviation}
                      </Link>
                    )}
                    {person.phone && (
                      <p className="mt-1">
                        <a href={`tel:${person.phone.replace(/[^\d+]/g, '')}`} className="text-ink hover:text-brand">
                          {person.phone}
                        </a>
                      </p>
                    )}
                    {person.email && (
                      <p className="truncate">
                        <a href={`mailto:${person.email}`} className="text-brand-dark hover:underline">
                          {person.email}
                        </a>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      }
      return (
        <div className="site-container">
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {people.map((person) => (
              <li key={person.id}>
                <Link href={`/${locale}/people/${person.slug}`} className="group block border border-line bg-surface">
                  <div className="relative aspect-[4/5] bg-surface-gray">
                    {person.photo && (
                      <Image src={person.photo} alt="" fill sizes="(min-width: 1025px) 360px, 50vw" className="object-cover object-top" />
                    )}
                  </div>
                  <div className="p-5">
                    <p className="font-semibold text-ink-strong group-hover:text-brand">
                      {[person.title, person.name].filter(Boolean).join(' ')}
                    </p>
                    <p className="text-sm text-ink-muted">{pick(person, 'position', locale)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    case 'button':
      return (
        <div className="site-container flex justify-center">
          <Link {...linkProps(block.href, locale)} className="btn-primary">
            {tr(block.label, locale)} <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      );
  }
}

/**
 * Renders a page's blocks. Consecutive blocks with the same background form one
 * section band (white or #f4f4f4), as on the reference homepage.
 */
export default function BlockRenderer({ blocks, locale }: { blocks: Block[]; locale: Locale }) {
  const groups: { background: string; blocks: Block[] }[] = [];
  for (const block of blocks) {
    const last = groups[groups.length - 1];
    if (last && last.background === block.background && block.type !== 'stage') last.blocks.push(block);
    else groups.push({ background: block.background, blocks: [block] });
  }

  return (
    <>
      {groups.map((group, gi) => {
        const isStage = group.blocks[0].type === 'stage';
        return (
          <section
            key={gi}
            className={cn(group.background === 'gray' ? 'bg-surface-gray' : 'bg-surface', !isStage && 'py-12 lg:py-20')}
          >
            <div className="space-y-12 lg:space-y-16 [&>header+*]:!mt-0">
              {group.blocks.map((block) => (
                <BlockView key={block.id} block={block} locale={locale} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
