import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { db } from '@/lib/db';
import { formatDate, galleryLabels, isLocale, pick, ui } from '@/lib/i18n';
import { extractGallery } from '@/lib/gallery';
import { cn } from '@/utils/helpers';
import InnerPage from '@/components/site/InnerPage';
import Gallery from '@/components/site/Gallery';
import RichContent from '@/components/site/RichContent';
import PdfEmbed from '@/components/site/PdfEmbed';

export const revalidate = 60;

type Props = { params: { locale: string; slug: string } };

async function getPost(slug: string) {
  return db.post.findFirst({
    where: { slug: decodeURIComponent(slug), status: 'PUBLISHED', publishedAt: { lte: new Date() } },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost(params.slug);
  if (!post || !isLocale(params.locale)) return {};
  return {
    title: pick(post, 'title', params.locale),
    description: pick(post, 'excerpt', params.locale) || undefined,
    openGraph: post.coverImage ? { images: [post.coverImage] } : undefined,
  };
}

export default async function PostPage({ params }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const t = ui(locale);
  const post = await getPost(params.slug);
  if (!post) notFound();

  const title = pick(post, 'title', locale);
  const listLabel = post.type === 'NEWS' ? t.news : t.announcements;
  const listHref = `/${locale}/news${post.type === 'ANNOUNCEMENT' ? '?type=announcements' : ''}`;
  // All stand-alone photos (cover + photos in the text) go into one slideshow above the text.
  const { images, html: body } = extractGallery(pick(post, 'body', locale), post.coverImage);
  // Imported excerpts are often just the cut-off first sentence; don't repeat them above the body.
  const rawExcerpt = pick(post, 'excerpt', locale);
  const bodyText = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const excerpt = rawExcerpt && !bodyText.startsWith(rawExcerpt.replace(/…$/, '').trim().slice(0, 60)) ? rawExcerpt : '';

  return (
    <InnerPage locale={locale} crumbs={[{ label: listLabel, href: listHref }, { label: title }]}>
      <article>
        {/* Top section on #f4f4f4 grey (.section-background-none) */}
        <div className="pb-8 lg:pb-10">
          <div className="inner-frame-text mb-8 lg:mb-10">
            <header className="mb-3">
              <span className="kicker">{listLabel}</span>
              <h1 className="section-title">{title}</h1>
            </header>
            <div className="flex flex-wrap items-center gap-1.5 text-sm text-ink-strong">
              {post.publishedAt && (
                <time dateTime={post.publishedAt.toISOString()}>
                  {formatDate(post.publishedAt, locale)}
                </time>
              )}
              <span>
                {post.publishedAt ? ' - ' : ''}
                {locale === 'sw' ? 'katika' : 'in'} {listLabel}, SUZA
              </span>
            </div>
          </div>

          {images.length > 0 && (
            <div className="inner-frame-media">
              {images.length > 1 ? (
                <Gallery images={images} labels={galleryLabels(locale)} caption={title} />
              ) : (
                <figure>
                  <div className="overflow-hidden bg-surface-canvas">
                    <Image
                      src={images[0].src}
                      alt={images[0].alt || title}
                      width={960}
                      height={540}
                      className="h-auto w-full object-cover"
                      sizes="(min-width: 1025px) 920px, 100vw"
                      priority
                    />
                  </div>
                  <figcaption className="mt-[2px] bg-surface px-3 py-2.5 text-sm text-ink-strong">
                    {images[0].alt || title}
                  </figcaption>
                </figure>
              )}
            </div>
          )}
        </div>

        {/* Main article body on crisp white box (.section-background-white) */}
        <div className="inner-section-white">
          <div
            className={cn(
              'inner-frame-text',
              !excerpt &&
                '[&>.prose-site:first-of-type>p:first-of-type]:relative [&>.prose-site:first-of-type>p:first-of-type]:mb-8 [&>.prose-site:first-of-type>p:first-of-type]:pb-6 [&>.prose-site:first-of-type>p:first-of-type]:text-[1.125rem] [&>.prose-site:first-of-type>p:first-of-type]:leading-[1.6] [&>.prose-site:first-of-type>p:first-of-type]:text-ink-strong [&>.prose-site:first-of-type>p:first-of-type]:after:absolute [&>.prose-site:first-of-type>p:first-of-type]:after:bottom-0 [&>.prose-site:first-of-type>p:first-of-type]:after:left-0 [&>.prose-site:first-of-type>p:first-of-type]:after:h-[1px] [&>.prose-site:first-of-type>p:first-of-type]:after:w-[130px] [&>.prose-site:first-of-type>p:first-of-type]:after:bg-[#9e9e9e] lg:[&>.prose-site:first-of-type>p:first-of-type]:text-[1.2rem]',
            )}
          >
            {excerpt && (
              <div className="inner-lead">
                <p>{excerpt}</p>
              </div>
            )}
            {body && <RichContent html={body} locale={locale} />}
            {post.attachment && !body.includes(post.attachment) && (
              <PdfEmbed file={{ src: post.attachment, name: title }} locale={locale} />
            )}

            <hr className="my-8 border-t border-[#9e9e9e]" />
            <div>
              <Link href={listHref} className="btn-primary">
                <ArrowLeft className="h-4 w-4" aria-hidden />
                <span>{locale === 'sw' ? 'Rudi' : 'Back'}</span>
              </Link>
            </div>
          </div>
        </div>
      </article>
    </InnerPage>
  );
}
