/**
 * Finds PDF "file blocks" in article/page HTML: paragraphs that only contain link(s) to one
 * PDF (e.g. "Schedule.pdf  Download", or "View PDF"), as imported from the old site's file blocks.
 * They are rendered as an embedded PDF viewer instead of bare links.
 */
export interface PdfFile {
  src: string;
  name: string;
}

export type PdfSegment = { type: 'html'; html: string } | { type: 'pdf'; file: PdfFile };

const GENERIC = /^(download|pakua|view pdf|open|pdf|click here|bofya hapa|tazama)$/i;

function nameFrom(src: string, texts: string[]) {
  const text = texts
    .map((t) =>
      t
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/^[\s|•·–-]+|[\s|•·–-]+$/g, '') // stray separators from old buttons ("| Download …")
        .replace(/^(download|pakua)\s+/i, '')
        .trim(),
    )
    .find((t) => t && !GENERIC.test(t));
  if (text) return text.replace(/[_-]+$/, '').trim();
  const file = decodeURIComponent(src.split('/').pop() ?? 'document.pdf').replace(/\.pdf$/i, '');
  return file.replace(/[-_]+/g, ' ').trim();
}

export function splitPdfBlocks(html: string): PdfSegment[] {
  const segments: PdfSegment[] = [];
  let last = 0;
  // Two simple linear steps instead of one nested pattern (which backtracks exponentially on
  // long paragraphs full of links, e.g. a staff page with 135 links + photos in one <p>):
  // 1) take each paragraph, 2) it is a file block only if nothing but links/<br>/spaces remain.
  for (const m of Array.from(html.matchAll(/<p>([\s\S]*?)<\/p>/gi))) {
    const inner = m[1];
    if (inner.length > 2000) continue; // file blocks are short
    const links = Array.from(inner.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi));
    if (!links.length) continue;
    const rest = inner.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, '').replace(/<br\s*\/?>/gi, '').trim();
    if (rest) continue;
    const hrefs = Array.from(new Set(links.map((l) => l[1])));
    if (hrefs.length !== 1 || !/\.pdf$/i.test(hrefs[0].split('?')[0])) continue;
    if (m.index! > last) segments.push({ type: 'html', html: html.slice(last, m.index) });
    segments.push({ type: 'pdf', file: { src: hrefs[0], name: nameFrom(hrefs[0], links.map((l) => l[2])) } });
    last = m.index! + m[0].length;
  }
  if (last < html.length) segments.push({ type: 'html', html: html.slice(last) });
  return segments.filter((s) => s.type === 'pdf' || s.html.trim());
}
