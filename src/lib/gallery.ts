/**
 * Splits an article's HTML into its text and its photos, so photos can be shown
 * together in one slideshow instead of one under another.
 *
 * Photos are taken out when they stand on their own (an image-only paragraph, or a
 * top-level <img> as written by the CMS editor). Images inside running text are left alone.
 */

export interface GalleryImage {
  src: string;
  alt: string;
}

// Alt texts that are really file names ("WhatsApp Image 2026-10-21 at 14.46.11", "M49._67 (2)", "DSC_0123")
// say nothing to screen-reader users — treat them as empty.
function meaningfulAlt(alt: string) {
  const a = alt.trim();
  if (!a) return '';
  if (/^(whatsapp image|img[_-]?\d|dsc[_-]?\d|screen ?shot|photo[_-]?\d|image[_-]?\d)/i.test(a)) return '';
  if (/^[\w.\-() ]+$/.test(a) && /\d{2,}/.test(a) && a.split(' ').length <= 4) return '';
  return a;
}

const IMG = /<img\b[^>]*>/gi;
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1] ?? '';

export function extractGallery(html: string, cover?: string | null): { images: GalleryImage[]; html: string } {
  const images: GalleryImage[] = [];
  const seen = new Set<string>();
  const add = (tag: string) => {
    const src = attr(tag, 'src');
    if (src && !seen.has(src)) {
      seen.add(src);
      images.push({ src, alt: meaningfulAlt(attr(tag, 'alt').replace(/&amp;/g, '&')) });
    }
  };

  if (cover) add(`<img src="${cover}">`);

  // Paragraphs that contain only images (and whitespace / <br>).
  let text = html.replace(/<p>((?:\s|<br\s*\/?>|<img\b[^>]*>)*)<\/p>/gi, (match, inner: string) => {
    const tags = inner.match(IMG);
    if (!tags) return match;
    tags.forEach(add);
    return '';
  });
  // Top-level images between blocks (CMS editor output).
  // Repeat until stable: several images can follow each other.
  const BLOCK_END = /(^|<\/(?:p|h[1-6]|ul|ol|blockquote|table)>|<hr\s*\/?>)\s*(<img\b[^>]*>)\s*(?=<(?:p|h[1-6]|ul|ol|blockquote|table|img|hr)\b|$)/gi;
  for (let prev = ''; prev !== text; ) {
    prev = text;
    text = text.replace(BLOCK_END, (_m, before: string, tag: string) => {
      add(tag);
      return before;
    });
  }

  return { images, html: text.replace(/\n{2,}/g, '\n').trim() };
}

export type ContentSegment = { type: 'html'; html: string } | { type: 'images'; images: GalleryImage[] };

/**
 * For pages: keep photos where they are, but turn every run of `minRun` or more
 * consecutive stand-alone images into one segment (rendered as a slideshow or logo grid).
 * Single images and the text around them are left untouched.
 */
export function splitImageRuns(html: string, minRun = 2): ContentSegment[] {
  const tokens: { markup: string; images: GalleryImage[] }[] = [];
  const token = (markup: string) => {
    const images = (markup.match(IMG) ?? []).map((tag) => ({ src: attr(tag, 'src'), alt: meaningfulAlt(attr(tag, 'alt').replace(/&amp;/g, '&')) }));
    tokens.push({ markup, images: images.filter((i) => i.src) });
    return `\u0000${tokens.length - 1}\u0000`;
  };

  let marked = html.replace(/<p>(?:\s|<br\s*\/?>|<img\b[^>]*>)*<\/p>/gi, (m) => (/<img/i.test(m) ? token(m) : m));
  const BLOCK_END = /(^|<\/(?:p|h[1-6]|ul|ol|blockquote|table)>|<hr\s*\/?>|\u0000)\s*(<img\b[^>]*>)\s*(?=<(?:p|h[1-6]|ul|ol|blockquote|table|img|hr)\b|\u0000|$)/gi;
  for (let prev = ''; prev !== marked; ) {
    prev = marked;
    marked = marked.replace(BLOCK_END, (_m, before: string, tag: string) => before + token(tag));
  }

  const segments: ContentSegment[] = [];
  const pushHtml = (h: string) => {
    if (!h.trim()) return;
    const last = segments[segments.length - 1];
    if (last?.type === 'html') last.html += h;
    else segments.push({ type: 'html', html: h });
  };
  for (const part of marked.split(/((?:\s*\u0000\d+\u0000)+)/)) {
    const ids = Array.from(part.matchAll(/\u0000(\d+)\u0000/g)).map((m) => Number(m[1]));
    if (!ids.length) {
      pushHtml(part);
      continue;
    }
    const run = ids.map((i) => tokens[i]);
    const images = run.flatMap((t) => t.images).filter((img, i, all) => all.findIndex((x) => x.src === img.src) === i);
    if (images.length >= minRun) segments.push({ type: 'images', images });
    else pushHtml(run.map((t) => t.markup).join('\n'));
  }
  return segments;
}
