import 'server-only';
import path from 'node:path';
import Image from 'next/image';
import sharp from 'sharp';
import { cleanHtml } from '@/lib/content';
import { splitImageRuns, type ContentSegment, type GalleryImage } from '@/lib/gallery';
import { splitPdfBlocks, type PdfFile } from '@/lib/pdf';
import { galleryLabels, type Locale } from '@/lib/i18n';
import { UPLOAD_DIR } from '@/lib/admin/media';
import Gallery from './Gallery';
import PdfEmbed from './PdfEmbed';

/** Image size from the file on disk (imported files in /public, CMS uploads in UPLOAD_DIR). */
async function imageSize(src: string) {
  if (!src.startsWith('/uploads/')) return null;
  const file = src.startsWith('/uploads/cms/') ? path.join(UPLOAD_DIR, src.slice('/uploads/'.length)) : path.join(process.cwd(), 'public', src);
  try {
    const meta = await sharp(file).metadata();
    return meta.width && meta.height ? { width: meta.width, height: meta.height } : null;
  } catch {
    return null;
  }
}

/** A run of images is treated as logos when most of them are named "logo…" or are small graphics. */
async function looksLikeLogos(images: GalleryImage[]) {
  const sizes = await Promise.all(images.map((i) => imageSize(i.src)));
  const logoish = images.filter((img, i) => {
    const s = sizes[i];
    return /logo/i.test(img.src) || (s != null && Math.max(s.width, s.height) < 600);
  }).length;
  return logoish * 2 >= images.length;
}

function LogoGrid({ images }: { images: GalleryImage[] }) {
  return (
    <ul className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {images.map((img) => (
        <li key={img.src} className="flex aspect-[3/2] items-center justify-center border border-line bg-surface p-4">
          <Image src={img.src} alt={img.alt} width={240} height={160} className="max-h-full w-auto object-contain" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Renders CMS rich text for pages: runs of 2+ consecutive photos become a slideshow
 * (or a logo grid), while single images stay in place next to their text.
 */
export default async function RichContent({ html, locale, className = 'prose-site' }: { html: string; locale: Locale; className?: string }) {
  type Segment = ContentSegment | { type: 'pdf'; file: PdfFile };
  const segments = splitPdfBlocks(html).flatMap((s): Segment[] => (s.type === 'pdf' ? [s] : splitImageRuns(s.html)));
  const logoFlags = await Promise.all(segments.map((s) => (s.type === 'images' ? looksLikeLogos(s.images) : false)));

  return (
    <>
      {segments.map((seg, i) =>
        seg.type === 'pdf' ? (
          <PdfEmbed key={i} file={seg.file} locale={locale} />
        ) : seg.type === 'html' ? (
          <div key={i} className={className} dangerouslySetInnerHTML={{ __html: cleanHtml(seg.html, locale) }} />
        ) : logoFlags[i] ? (
          <LogoGrid key={i} images={seg.images} />
        ) : (
          <div key={i} className="my-6">
            <Gallery images={seg.images} labels={galleryLabels(locale)} />
          </div>
        ),
      )}
    </>
  );
}
