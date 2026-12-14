/**
 * Import content from the old SUZA website (https://suza.ac.tz, WordPress) into the CMS.
 *
 *   npm run import:legacy                 → import everything; existing rows are left untouched
 *   npm run import:legacy -- --force      → also overwrite pages/units/posts imported earlier
 *   npm run import:legacy -- --only=posts → one step: pages | units | people | posts | events | redirects | refill | staff | pdfs | links
 *   npm run import:legacy -- --limit=20   → only the newest N posts (quick test)
 *
 * - Pages, schools and leadership are page-builder pages: content is read from the rendered HTML.
 * - News/announcements/events come from the WordPress REST API (?rest_route=...).
 * - Images and PDFs are downloaded to public/uploads/legacy/<yyyy>/<mm>/ and links rewritten.
 * - Old URLs (?page_id=, ?p=, ?personnel=) get redirects to the new pages.
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { PrismaClient, type PostType } from '@prisma/client';
import sanitizeHtml from 'sanitize-html';
import sharp from 'sharp';
import { LEADERSHIP, LEGACY_PAGES, LEGACY_PRETTY_PATHS, OLD_SITE, UNITS } from './suza-sitemap';

const db = new PrismaClient();
const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const ONLY = args.find((a) => a.startsWith('--only='))?.split('=')[1];
const LIMIT = Number(args.find((a) => a.startsWith('--limit='))?.split('=')[1]) || Infinity;

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const UPLOAD_PREFIX = '/uploads/legacy';
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_DOWNLOAD_BYTES = 150 * 1024 * 1024;
const UA = 'Mozilla/5.0 (SUZA website migration)';

const stats = { pages: 0, units: 0, people: 0, posts: 0, events: 0, files: 0, redirects: 0, skipped: 0, failed: [] as string[] };

// ─── HTTP ────────────────────────────────────────────────────

async function get(url: string, attempt = 1): Promise<Response> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60_000) });
    if (res.status >= 500 && attempt < 3) throw new Error(`HTTP ${res.status}`);
    return res;
  } catch (e) {
    if (attempt >= 3) throw e;
    await new Promise((r) => setTimeout(r, 1000 * attempt));
    return get(url, attempt + 1);
  }
}

async function getText(url: string) {
  const res = await get(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
}

async function getJson<T>(route: string, params: Record<string, string | number> = {}) {
  const qs = new URLSearchParams({ rest_route: route, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
  const res = await get(`${OLD_SITE}/?${qs}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${route}`);
  return { data: (await res.json()) as T, totalPages: Number(res.headers.get('x-wp-totalpages') ?? 1) };
}

/** Run tasks with limited concurrency (be gentle with the old server). */
async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await fn(queue.shift()!);
    }),
  );
}

// ─── Files (images, PDFs) ────────────────────────────────────

const fileCache = new Map<string, Promise<string | null>>();

/** wp-content/uploads URL → local public path; downloads once. Returns null on failure. */
async function localizeFile(rawUrl: string): Promise<string | null> {
  let url: URL;
  try {
    url = new URL(rawUrl.replace(/^http:\/\/localhost\/suza\.ac\.tz/, OLD_SITE), OLD_SITE);
  } catch {
    return null;
  }
  if (!/(^|\.)suza\.ac\.tz$/.test(url.hostname) || !url.pathname.includes('/wp-content/uploads/')) return null;
  url.protocol = 'https:';
  url.search = '';
  const key = url.toString();
  const cached = fileCache.get(key);
  if (cached) return cached;

  const promise = (async (): Promise<string | null> => {
    const rel = decodeURIComponent(url.pathname.split('/wp-content/uploads/')[1] ?? '');
    // Keep only safe path characters; never allow ".." to escape the upload folder.
    const safeRel = rel
      .split('/')
      .filter((seg) => seg && seg !== '.' && seg !== '..')
      .map((seg) => seg.replace(/[^\w.\-]+/g, '-'))
      .join('/');
    if (!safeRel) return null;
    const publicPath = `${UPLOAD_PREFIX}/${safeRel}`;
    const dest = path.join(PUBLIC_DIR, publicPath);
    if (!dest.startsWith(path.join(PUBLIC_DIR, UPLOAD_PREFIX))) return null;

    if (!existsSync(dest)) {
      const res = await get(key).catch(() => null);
      if (!res?.ok || !res.body) {
        stats.failed.push(`file ${key} (${res?.status ?? 'network'})`);
        return null;
      }
      const length = Number(res.headers.get('content-length') ?? 0);
      const isImage = /\.(jpe?g|png|webp)$/i.test(dest);
      // Very large photos are downloaded and compressed below; other files have a hard limit.
      if (length > (isImage ? MAX_IMAGE_DOWNLOAD_BYTES : MAX_FILE_BYTES)) {
        stats.failed.push(`file too large ${key} (${Math.round(length / 1e6)} MB)`);
        return null;
      }
      mkdirSync(path.dirname(dest), { recursive: true });
      const tmp = `${dest}.part`;
      await pipeline(Readable.fromWeb(res.body as never), createWriteStream(tmp));
      await rename(tmp, dest).catch(async (e) => {
        await unlink(tmp).catch(() => {});
        throw e;
      });
      if (isImage && statSync(dest).size > 4 * 1024 * 1024) await compressImage(dest);
      stats.files++;
    }

    const ext = path.extname(dest).toLowerCase();
    const mime =
      { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' }[ext] ??
      'application/octet-stream';
    await db.media.upsert({
      where: { path: publicPath },
      update: {},
      create: { path: publicPath, filename: path.basename(dest), mimeType: mime, size: statSync(dest).size, sourceUrl: key },
    });
    return publicPath;
  })();

  const settled = promise.catch((e: Error) => {
    stats.failed.push(`file ${key}: ${e.message}`);
    return null;
  });
  fileCache.set(key, settled);
  return settled;
}

/** Resize a huge photo in place (max 2000 px, JPEG/WebP quality 82). */
async function compressImage(file: string) {
  const img = sharp(file, { limitInputPixels: false }).rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
  const ext = path.extname(file).toLowerCase();
  const buf = await (ext === '.png' ? img.png({ compressionLevel: 9 }) : ext === '.webp' ? img.webp({ quality: 82 }) : img.jpeg({ quality: 82, mozjpeg: true })).toBuffer();
  await writeFile(file, buf);
}

/** Prefer the original upload over WordPress' resized copies (-300x200.jpg). */
async function localizeImage(src: string) {
  const original = src.replace(/-\d+x\d+(\.\w+)$/, '$1').replace(/-scaled(\.\w+)$/, '$1');
  return (original !== src && (await localizeFile(original))) || (await localizeFile(src));
}

// ─── Old-URL → new-URL mapping ───────────────────────────────

const pageIdToSlug = new Map<number, string>();
for (const p of LEGACY_PAGES) if (p.legacyId) pageIdToSlug.set(p.legacyId, p.slug);
const unitIdToSlug = new Map<number, string>();
for (const u of UNITS) if (u.legacyId) unitIdToSlug.set(u.legacyId, u.slug);
const postIdToSlug = new Map<number, string>(); // filled while importing posts
/** Profile pages linked from content (?personnel=...), imported as people afterwards. */
const linkedPersonnel = new Map<string, { slug: string; unitSlug?: string }>();

/** The old WordPress site itself (not the university's other systems on subdomains). */
function isOldMainSite(url: URL) {
  return url.hostname === 'suza.ac.tz' || url.hostname === 'www.suza.ac.tz';
}

/** Rewrite a link that points to the old site; returns a locale-free path or the original URL. */
function mapLink(href: string, unitSlug?: string): string {
  let url: URL;
  try {
    url = new URL(href, OLD_SITE);
  } catch {
    return href;
  }
  if (!isOldMainSite(url)) return href; // subdomains (suzims., elearning., mail. …) are separate systems
  const pageId = Number(url.searchParams.get('page_id'));
  if (pageId && pageIdToSlug.has(pageId)) return `/${pageIdToSlug.get(pageId)}`;
  if (pageId && unitIdToSlug.has(pageId)) return `/academics/${unitIdToSlug.get(pageId)}`;
  const personnel = url.searchParams.get('personnel');
  if (personnel) {
    const known = LEADERSHIP.find((l) => l.legacyPersonnel === personnel);
    const slug = known?.slug ?? slugify(personnel);
    if (!known && !linkedPersonnel.has(personnel)) linkedPersonnel.set(personnel, { slug, unitSlug });
    return `/people/${slug}`;
  }
  const postId = Number(url.searchParams.get('p'));
  if (postId && postIdToSlug.has(postId)) return `/news/${postIdToSlug.get(postId)}`;
  if (url.pathname === '/' && !url.search) return '/';
  return href;
}

// ─── HTML cleaning ───────────────────────────────────────────

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8211;/g, '–')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Turn page-builder HTML into clean CMS HTML: semantic tags only, no styles/classes,
 * duplicated banner text removed, images/PDFs downloaded, old links rewritten.
 * Internal links are stored without a locale ("/about/vision"); the site adds /en or /sw when rendering.
 */
async function cleanContent(html: string, opts: { title?: string; unitSlug?: string } = {}): Promise<string> {
  // PDF viewers (<object data=…pdf>, <embed src=…pdf>) have no visible link: turn them into one,
  // otherwise the document is lost when the viewer tag is stripped.
  html = html.replace(/<(?:object|embed)\b[^>]*(?:data|src)="([^"]+\.pdf)"[^>]*>(?:[\s\S]*?<\/object>)?/gi, (m, src: string) =>
    html.includes(`href="${src}"`) ? '' : `<p><a href="${src}">${decodeURIComponent(src.split('/').pop() ?? 'PDF')}</a></p>`,
  );
  let out = sanitizeHtml(html, {
    allowedTags: ['h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'a', 'img', 'strong', 'em', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'blockquote', 'iframe'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], iframe: ['src'] },
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com'],
    transformTags: {
      h1: 'h2',
      h3: 'h2',
      h4: 'h3',
      h5: 'h4',
      h6: 'h4',
      b: 'strong',
      i: 'em',
    },
    nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript', 'svg', 'button', 'form', 'nav'],
    exclusiveFilter: (frame) =>
      ['p', 'h2', 'h3', 'h4', 'li', 'a', 'strong', 'em'].includes(frame.tag) && !frame.text.trim() && !/<img/i.test(frame.text) && frame.tag !== 'a'
        ? true
        : false,
  });

  // Page builders put text straight into <div>s (now unwrapped): wrap loose text runs in <p>.
  const BLOCK = /<(h2|h3|h4|p|ul|ol|table|blockquote)\b[\s\S]*?<\/\1>|<iframe[\s\S]*?<\/iframe>/g;
  const parts: string[] = [];
  let last = 0;
  for (const m of Array.from(out.matchAll(BLOCK))) {
    const loose = out.slice(last, m.index).trim();
    if (loose && textOf(loose)) parts.push(`<p>${loose}</p>`);
    else if (/<img/.test(loose)) parts.push(...(loose.match(/<img[^>]*>/g) ?? []));
    parts.push(m[0]);
    last = m.index! + m[0].length;
  }
  const tail = out.slice(last).trim();
  if (tail && (textOf(tail) || /<img/.test(tail))) parts.push(textOf(tail) ? `<p>${tail}</p>` : tail);
  out = parts
    .join('\n')
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/<em>\s*<\/em>|<strong>\s*<\/strong>/g, '')
    .replace(/\s*\|\s*<\/a>/g, '</a>'); // "View Profile |" buttons

  // Split into top-level pieces and de-duplicate (page builders repeat the intro in a banner).
  const pieces = out.match(/<(h2|h3|h4|p|ul|ol|table|blockquote)\b[\s\S]*?<\/\1>|<img[^>]*>|<iframe[\s\S]*?<\/iframe>/g) ?? [];
  const texts = pieces.map(textOf);
  const titleText = opts.title ? textOf(opts.title).toLowerCase() : '';
  const kept: string[] = [];
  pieces.forEach((piece, i) => {
    const t = texts[i];
    const isImg = piece.startsWith('<img') || piece.startsWith('<iframe');
    if (!isImg && !t) return;
    if (/^h[234]/.test(piece.slice(1, 3)) && titleText && t.toLowerCase().replace(/\s*\(.*\)$/, '') === titleText.replace(/\s*\(.*\)$/, '')) return;
    if (!isImg && t.length > 30 && texts.slice(i + 1).some((later) => later.length > t.length && later.includes(t))) return; // contained in a later, fuller copy
    if (kept.some((k) => k === piece)) return;
    if (/^(read more|soma zaidi|learn more|click here)$/i.test(t)) return;
    kept.push(piece);
  });
  out = kept.map((p) => (p.startsWith('<img') ? `<p>${p}</p>` : p)).join('\n');

  // Download files and rewrite links.
  const urls = new Set<string>();
  out.replace(/\s(?:src|href)="([^"]+)"/g, (_, u) => (urls.add(u), ''));
  const replacements = new Map<string, string>();
  for (const u of Array.from(urls)) {
    const decoded = u.replace(/&amp;/g, '&');
    if (/\/wp-content\/uploads\//.test(decoded)) {
      const local = /\.(jpe?g|png|gif|webp|svg)$/i.test(decoded) ? await localizeImage(decoded) : await localizeFile(decoded);
      if (local) replacements.set(u, local);
    } else {
      const mapped = mapLink(decoded, opts.unitSlug);
      if (mapped !== decoded) replacements.set(u, mapped);
    }
  }
  out = out.replace(/\s(src|href)="([^"]+)"/g, (m, attr, u) => (replacements.has(u) ? ` ${attr}="${replacements.get(u)}"` : m));
  // Page-builder placeholder buttons (href="#…", "javascript:…") lead nowhere: keep the text, drop the link.
  out = out.replace(/<a\b[^>]*href="(?:#[^"]*|javascript:[^"]*)?"[^>]*>([\s\S]*?)<\/a>/gi, '$1');
  // Images that could not be downloaded would point at the old server: drop them.
  out = out.replace(/<p><img src="https?:\/\/(?:www\.)?suza\.ac\.tz\/wp-content[^"]*"[^>]*><\/p>/g, '');
  return out.trim();
}

/** Where the old theme's content ends (footer area). */
function contentEnd(html: string, from: number) {
  const ends = ['<footer', 'kingster-footer-wrapper', 'elementor-location-footer', 'data-elementor-type="footer"']
    .map((m) => html.indexOf(m, from))
    .filter((i) => i > 0);
  return ends.length ? Math.min(...ends) : html.length;
}

const visibleText = (html: string) =>
  textOf(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, ''));

/**
 * The content area of a rendered old page. Most pages use the GoodLayers page builder;
 * pages built otherwise (tables, file lists, the staff-list plugin…) only have the theme's
 * normal content container — use that when the builder area is empty.
 */
function extractBuilderBody(html: string): string {
  const builder = html.indexOf('gdlr-core-page-builder-body');
  if (builder >= 0) {
    const from = html.indexOf('>', builder) + 1;
    const body = html.slice(from, contentEnd(html, from));
    if (visibleText(body).length >= 40) return body;
  }
  const container = html.indexOf('kingster-content-container');
  if (container < 0) return '';
  const from = html.indexOf('>', container) + 1;
  return html.slice(from, contentEnd(html, from));
}

function firstParagraph(html: string, max = 320, prefer?: string[]) {
  const paras = (html.match(/<p>[\s\S]*?<\/p>/g) ?? []).map(textOf).filter((t) => t.length > 60);
  const p = (prefer && paras.find((t) => prefer.some((w) => w && t.includes(w)))) || paras[0] || '';
  return p.length > max ? `${p.slice(0, max).replace(/\s+\S*$/, '')}…` : p;
}

function firstImage(html: string) {
  return html.match(/<img src="(\/uploads\/[^"]+)"/)?.[1] ?? null;
}


// ─── Language detection (many SUZA posts are in Kiswahili) ───

const SW_WORDS = new Set('na ya wa kwa za la katika kuwa kwamba chuo kikuu wanafunzi pamoja hiyo hii huo ili kama kutoka mwaka wake yake amesema alisema serikali taifa elimu skuli mafunzo kwenye zaidi pia'.split(' '));
function isSwahili(text: string) {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length < 3) return false;
  return words.filter((w) => SW_WORDS.has(w)).length / words.length > 0.08;
}

function decodeEntities(s: string) {
  return textOf(s.replace(/&#038;/g, '&'));
}

function slugify(s: string, max = 150) {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/%[0-9a-f]{2}/gi, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/, '');
}

// ─── Steps ───────────────────────────────────────────────────

async function importPages() {
  console.log('\n▸ Pages');
  await pool(LEGACY_PAGES.filter((p) => p.legacyId), 3, async (p) => {
    const existing = await db.page.findUnique({ where: { slug: p.slug } });
    if (existing && !FORCE) return void stats.skipped++;
    try {
      const html = await getText(`${OLD_SITE}/?page_id=${p.legacyId}`);
      const body = await cleanContent(extractBuilderBody(html), { title: p.titleEn });
      const data = {
        titleEn: p.titleEn,
        titleSw: p.titleSw ?? null,
        bodyEn: body || null,
        summaryEn: firstParagraph(body) || null,
        status: 'PUBLISHED' as const,
        publishedAt: existing?.publishedAt ?? new Date(),
        sortOrder: p.sortOrder ?? 0,
        legacyUrl: `${OLD_SITE}/?page_id=${p.legacyId}`,
      };
      await db.page.upsert({ where: { slug: p.slug }, update: data, create: { slug: p.slug, ...data } });
      stats.pages++;
      console.log(`  ✓ ${p.slug}${body ? '' : ' (empty on old site)'}`);
    } catch (e) {
      stats.failed.push(`page ${p.slug}: ${(e as Error).message}`);
    }
  });
}

async function importUnits() {
  console.log('\n▸ Schools, institutes, centres, directorates');
  await pool(UNITS.filter((u) => u.legacyId), 3, async (u) => {
    const existing = await db.orgUnit.findUnique({ where: { slug: u.slug } });
    if (existing?.bodyEn && !FORCE) return void stats.skipped++;
    try {
      const html = await getText(`${OLD_SITE}/?page_id=${u.legacyId}`);
      const body = await cleanContent(extractBuilderBody(html), { title: u.nameEn, unitSlug: u.slug });
      const summary = firstParagraph(body, 220, [`(${u.abbreviation})`, u.nameEn]);
      await db.orgUnit.update({
        where: { slug: u.slug },
        data: { nameEn: u.nameEn, nameSw: u.nameSw ?? existing?.nameSw ?? null, bodyEn: body || null, summaryEn: summary || null, imageUrl: existing?.imageUrl ?? null } // banner photos are chosen by staff in the CMS,
      });
      stats.units++;
      console.log(`  ✓ ${u.abbreviation} – ${u.nameEn}`);
    } catch (e) {
      stats.failed.push(`unit ${u.slug}: ${(e as Error).message}`);
    }
  });
}

/** Read a ?personnel= profile page: name, academic title, photo and biography. */
async function fetchPersonnel(legacy: string) {
  const html = await getText(`${OLD_SITE}/?personnel=${legacy}`);
  const rawName = decodeEntities(html.match(/<title>(.*?)<\/title>/)?.[1] ?? legacy).split(/\s+[–-]\s+The State University/i)[0].trim();
  // "PROF. SAID A. H. VUAI" → title "Prof." + name "Said A. H. Vuai"
  const m = rawName.match(/^(prof\.?|dr\.?|dkt\.?|mr\.?|mrs\.?|ms\.?|eng\.?)\s+(.*)$/i);
  const title = m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase().replace(/^(prof|dr|dkt|mr|mrs|ms|eng)$/, '$1.') : null;
  const name = (m ? m[2] : rawName).toLowerCase().replace(/(^|[\s.\-'])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
  // The profile photo is the first image of the page-builder body; it is moved out of the bio.
  let bio = await cleanContent(extractBuilderBody(html));
  const photo = firstImage(bio);
  if (photo) bio = bio.replace(new RegExp(`<p><img src="${photo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*></p>\\n?`), '').trim();
  return { name, title, photo, bioEn: bio || null };
}

async function importPeople() {
  console.log('\n▸ Leadership');
  for (const l of LEADERSHIP) {
    const existing = await db.person.findUnique({ where: { slug: l.slug } });
    if (existing && !FORCE) {
      stats.skipped++;
      continue;
    }
    try {
      const person = await fetchPersonnel(l.legacyPersonnel);
      const { name, title, photo } = person;
      const data = { ...person, positionEn: l.positionEn, positionSw: l.positionSw, group: 'LEADERSHIP' as const, sortOrder: l.sortOrder };
      await db.person.upsert({ where: { slug: l.slug }, update: data, create: { slug: l.slug, ...data } });
      await addRedirect(`personnel=${l.legacyPersonnel}`, `/en/people/${l.slug}`);
      stats.people++;
      console.log(`  ✓ ${title ?? ''} ${name} – ${l.positionEn}${photo ? '' : ' (no photo)'}`);
    } catch (e) {
      stats.failed.push(`person ${l.slug}: ${(e as Error).message}`);
    }
  }
}

/** Profiles linked from school/centre pages (deans, directors, coordinators). */
async function importLinkedPeople() {
  if (!linkedPersonnel.size) return;
  console.log('\n▸ Linked staff profiles');
  const unitIds = new Map((await db.orgUnit.findMany({ select: { id: true, slug: true } })).map((u) => [u.slug, u.id]));
  await pool(Array.from(linkedPersonnel.entries()), 3, async ([legacy, { slug, unitSlug }]) => {
    if ((await db.person.findUnique({ where: { slug } })) && !FORCE) return void stats.skipped++;
    try {
      const person = await fetchPersonnel(legacy);
      const data = { ...person, group: 'STAFF' as const, unitId: unitSlug ? unitIds.get(unitSlug) ?? null : null };
      await db.person.upsert({ where: { slug }, update: data, create: { slug, ...data } });
      await addRedirect(`personnel=${legacy}`, `/en/people/${slug}`);
      stats.people++;
      console.log(`  ✓ ${person.title ?? ''} ${person.name}`);
    } catch (e) {
      stats.failed.push(`person ${legacy}: ${(e as Error).message}`);
    }
  });
}

interface WpPost {
  id: number;
  date_gmt: string;
  slug: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  categories: number[];
  _embedded?: { 'wp:featuredmedia'?: { source_url?: string }[] };
}

async function importPosts() {
  console.log('\n▸ News and announcements');
  const { data: cats } = await getJson<{ id: number; slug: string }[]>('/wp/v2/categories', { per_page: 100 });
  const catSlug = new Map(cats.map((c) => [c.id, c.slug]));
  const unitByCategory: Record<string, string> = {
    'trocen-article': 'trocen',
    troccen: 'trocen',
    'cdl-news': 'centre-for-digital-learning',
    scope: 'school-of-continuing-and-professional-education',
  };
  const unitIds = new Map((await db.orgUnit.findMany({ select: { id: true, slug: true } })).map((u) => [u.slug, u.id]));

  // Collect all posts first so links between posts can be rewritten.
  const all: WpPost[] = [];
  for (let page = 1; ; page++) {
    const { data, totalPages } = await getJson<WpPost[]>('/wp/v2/posts', {
      per_page: 50,
      page,
      _embed: 'wp:featuredmedia',
      _fields: 'id,date_gmt,slug,title,excerpt,content,categories,_links,_embedded',
    });
    all.push(...data);
    process.stdout.write(`  fetched ${all.length} posts\r`);
    if (page >= totalPages || all.length >= LIMIT) break;
  }
  const posts = all.slice(0, LIMIT);
  console.log(`  fetched ${posts.length} posts`);

  const usedSlugs = new Set((await db.post.findMany({ select: { slug: true } })).map((p) => p.slug));
  for (const p of posts) {
    const existing = await db.post.findFirst({ where: { legacyUrl: `${OLD_SITE}/?p=${p.id}` }, select: { slug: true } });
    let slug = existing?.slug ?? (slugify(decodeURIComponent(p.slug)) || `post-${p.id}`);
    if (!existing) {
      while (usedSlugs.has(slug)) slug = `${slug.slice(0, 140)}-${p.id}`;
      usedSlugs.add(slug);
    }
    postIdToSlug.set(p.id, slug);
  }

  await pool(posts, 4, async (p) => {
    const legacyUrl = `${OLD_SITE}/?p=${p.id}`;
    const existing = await db.post.findFirst({ where: { legacyUrl } });
    const slug = postIdToSlug.get(p.id)!;
    await addRedirect(`p=${p.id}`, `/en/news/${slug}`);
    if (existing && !FORCE) return void stats.skipped++;
    try {
      const slugs = p.categories.map((c) => catSlug.get(c) ?? '');
      const type: PostType = slugs.includes('announcements') ? 'ANNOUNCEMENT' : 'NEWS';
      const unitSlug = slugs.map((s) => unitByCategory[s]).find(Boolean);
      const title = decodeEntities(p.title.rendered).slice(0, 500) || `Post ${p.id}`;
      const body = await cleanContent(p.content.rendered, { title });
      let excerpt = decodeEntities(p.excerpt.rendered).replace(/\s*\[(…|&hellip;|\.\.\.)\]\s*$/, '…') || firstParagraph(body, 220);
      // For posts that are only a file block, WordPress' excerpt is just "<file name> Download".
      const bodyText = textOf(body);
      if (/\.pdf"/i.test(body) && bodyText.length < 160 && /(Download|View PDF)$/i.test(bodyText) && bodyText.startsWith(excerpt.replace(/…$/, '').slice(0, 15))) excerpt = '';
      const featured = p._embedded?.['wp:featuredmedia']?.[0]?.source_url;
      const coverImage = (featured && (await localizeImage(featured))) || firstImage(body);
      const attachment = body.match(/href="(\/uploads\/[^"]+\.pdf)"/i)?.[1] ?? null;
      const sw = isSwahili(`${title} ${excerpt}`);

      // Kiswahili-only posts: stored in both columns so they show on both language versions
      // until an English translation is added in the CMS.
      const data = {
        type,
        titleEn: title,
        titleSw: sw ? title : null,
        excerptEn: excerpt || null,
        excerptSw: sw ? excerpt || null : null,
        bodyEn: body || null,
        bodySw: sw ? body || null : null,
        coverImage,
        attachment,
        status: 'PUBLISHED' as const,
        publishedAt: new Date(`${p.date_gmt}Z`),
        unitId: unitSlug ? unitIds.get(unitSlug) ?? null : null,
        legacyUrl,
      };
      if (existing) await db.post.update({ where: { id: existing.id }, data });
      else await db.post.create({ data: { slug, ...data } });
      stats.posts++;
      if (stats.posts % 20 === 0) console.log(`  ✓ ${stats.posts} posts imported`);
    } catch (e) {
      stats.failed.push(`post ${p.id}: ${(e as Error).message}`);
    }
  });
  console.log(`  ✓ ${stats.posts} posts imported`);
}

interface TribeEvent {
  id: number;
  slug: string;
  title: string;
  description: string;
  start_date: string; // local wall-clock time as entered on the old site
  end_date: string;
  all_day: boolean;
  utc_start_date: string;
  utc_end_date: string;
  venue?: { venue?: string } | [];
  image?: { url?: string } | false;
}

async function importEvents() {
  console.log('\n▸ Events (academic calendar)');
  let page = 1;
  for (;;) {
    let events: TribeEvent[] = [];
    let totalPages = 1;
    try {
      const res = await get(`${OLD_SITE}/?rest_route=/tribe/events/v1/events&per_page=50&page=${page}&start_date=2015-01-01`);
      if (!res.ok) {
        if (page === 1) stats.failed.push(`events: HTTP ${res.status} (calendar API not available)`);
        break;
      }
      const json = (await res.json()) as { events: TribeEvent[]; total_pages: number };
      events = json.events ?? [];
      totalPages = json.total_pages ?? 1;
    } catch (e) {
      stats.failed.push(`events: ${(e as Error).message}`);
      break;
    }
    for (const ev of events) {
      const slug = slugify(decodeURIComponent(ev.slug)) || `event-${ev.id}`;
      if ((await db.event.findUnique({ where: { slug } })) && !FORCE) {
        stats.skipped++;
        continue;
      }
      const venue = Array.isArray(ev.venue) ? undefined : ev.venue?.venue;
      // The old site's calendar was set to UTC+0, but staff typed Zanzibar wall-clock times:
      // read the local times as East Africa Time (UTC+3). 00:00–23:59 entries are whole days.
      const eat = (d: string) => new Date(`${d.replace(' ', 'T')}+03:00`);
      const wholeDay = ev.all_day || (ev.start_date.endsWith('00:00:00') && (!ev.end_date || ev.end_date.endsWith('23:59:00')));
      const data = {
        titleEn: decodeEntities(ev.title).slice(0, 500),
        bodyEn: (await cleanContent(ev.description)) || null,
        location: venue ? decodeEntities(venue) : null,
        startsAt: eat(ev.start_date),
        endsAt: ev.end_date ? eat(ev.end_date) : null,
        allDay: wholeDay,
        coverImage: ev.image && ev.image.url ? await localizeImage(ev.image.url) : null,
        status: 'PUBLISHED' as const,
      };
      await db.event.upsert({ where: { slug }, update: data, create: { slug, ...data } });
      stats.events++;
    }
    if (page >= totalPages) break;
    page++;
  }
  console.log(`  ✓ ${stats.events} events`);
}

async function addRedirect(from: string, to: string) {
  await db.redirect.upsert({ where: { from }, update: { to }, create: { from, to } });
  stats.redirects++;
}

async function importRedirects() {
  console.log('\n▸ Redirects for old links');
  for (const p of LEGACY_PAGES) if (p.legacyId) await addRedirect(`page_id=${p.legacyId}`, `/en/${p.slug}`);
  for (const u of UNITS) if (u.legacyId) await addRedirect(`page_id=${u.legacyId}`, `/en/academics/${u.slug}`);
  await addRedirect('page_id=6989', '/en/about/leadership/chancellor');
  await addRedirect('post_type=tribe_events', '/en/events');
  console.log(`  ✓ ${await db.redirect.count()} redirects in total`);
}

/** Menu items and homepage blocks that linked to PDFs on the old server → local copies. */
async function relinkOldFiles() {
  const items = await db.menuItem.findMany({ where: { url: { contains: 'suza.ac.tz/wp-content/uploads/' } } });
  for (const item of items) {
    const local = await localizeFile(item.url!);
    if (local) await db.menuItem.update({ where: { id: item.id }, data: { url: local, newTab: true } });
  }
  const pages = await db.page.findMany({ where: { blocks: { not: undefined } }, select: { id: true, blocks: true } });
  for (const page of pages) {
    let json = JSON.stringify(page.blocks ?? null);
    const urls = json.match(/https:\/\/suza\.ac\.tz\/wp-content\/uploads\/[^"]+/g) ?? [];
    for (const u of urls) {
      const local = await localizeFile(u);
      if (local) json = json.split(u).join(local);
    }
    if (urls.length) await db.page.update({ where: { id: page.id }, data: { blocks: JSON.parse(json) } });
  }
  console.log(`\n▸ Relinked ${items.length} menu file links to local copies`);

  const leadership = await db.page.findUnique({ where: { slug: 'about/leadership' } });
  if (leadership && !leadership.blocks) {
    await db.page.update({
      where: { id: leadership.id },
      data: { blocks: [{ id: 'leaders', type: 'people', background: 'white', group: 'LEADERSHIP' }] },
    });
  }
}

/** Repair: PDFs that the old site only showed in a viewer and that are missing from imported posts. */
async function restorePostPdfs() {
  console.log('\n▸ PDFs shown in viewers on the old site');
  const old = new Map<number, string>();
  for (let page = 1; ; page++) {
    const { data, totalPages } = await getJson<{ id: number; content: { rendered: string } }[]>('/wp/v2/posts', { per_page: 50, page, _fields: 'id,content' });
    for (const p of data) old.set(p.id, p.content.rendered);
    if (page >= totalPages) break;
  }
  let restored = 0;
  const gone: string[] = [];
  for (const post of await db.post.findMany({ where: { legacyUrl: { not: null } } })) {
    const html = old.get(Number(post.legacyUrl!.split('=').pop()));
    if (!html) continue;
    const pdfs = Array.from(new Set(Array.from(html.matchAll(/(?:href|data|src)="(https?:\/\/(?:www\.)?suza\.ac\.tz\/wp-content\/uploads\/[^"]+\.pdf)"/gi)).map((m) => m[1])));
    let body = post.bodyEn ?? '';
    let attachment = post.attachment;
    for (const url of pdfs) {
      const local = await localizeFile(url);
      if (!local) {
        gone.push(`#${post.id} ${url.split('/').pop()}`);
        continue;
      }
      if (body.includes(local) || attachment === local) continue;
      body += `\n<p><a href="${local}">${decodeURIComponent(local.split('/').pop()!.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' '))}</a></p>`;
      attachment ??= local;
      restored++;
    }
    if (body !== (post.bodyEn ?? '') || attachment !== post.attachment) {
      await db.post.update({ where: { id: post.id }, data: { bodyEn: body, ...(post.bodySw ? { bodySw: body } : {}), attachment } });
      console.log(`  ✓ #${post.id} ${post.titleEn.slice(0, 60)}`);
    }
  }
  console.log(`  ✓ ${restored} PDF(s) restored · ${gone.length} no longer exist on the old site`);
}

// ─── Schools & people: data the first import missed ──────────

/** A teaser sentence: skip menu-like paragraphs ("About ICT Featured News …"), start with a capital. */
function goodSummary(html: string, max = 220, prefer: string[] = []) {
  const paras = (html.match(/<p>[\s\S]*?<\/p>/g) ?? [])
    .map(textOf)
    .filter((t) => {
      if (t.length < 60 || !/[.!?]/.test(t)) return false;
      const words = t.split(' ');
      const capitalized = words.filter((w) => /^[A-Z]/.test(w)).length / words.length;
      return capitalized < 0.6;
    });
  let p = paras.find((t) => prefer.some((w) => w && t.includes(w))) ?? paras[0] ?? '';
  p = p.charAt(0).toUpperCase() + p.slice(1);
  return p.length > max ? `${p.slice(0, max).replace(/\s+\S*$/, '')}…` : p;
}

const normName = (n: string) =>
  n.toLowerCase().replace(/\b(prof|dr|dkt|mr|mrs|ms|eng)\b\.?/g, ' ').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Same person? Equal names, or same first and last name with compatible middle names
 * ("Saada O. Wahab" = "Saada Omar Wahab", but "Haji Ali Haji" ≠ "Haji Faki Haji").
 */
function sameName(a: string, b: string) {
  const x = normName(a), y = normName(b);
  if (x === y) return true;
  const xs = x.split(' '), ys = y.split(' ');
  if (xs.length < 2 || ys.length < 2 || xs[0] !== ys[0] || xs[xs.length - 1] !== ys[ys.length - 1]) return false;
  const xm = xs.slice(1, -1), ym = ys.slice(1, -1);
  if (!xm.length || !ym.length) return true;
  return xm.length === ym.length && xm.every((m, i) => m === ym[i] || m[0] === ym[i][0] && (m.length === 1 || ym[i].length === 1));
}

function unitFor(text: string, units: { id: number; nameEn: string; abbreviation: string | null }[]) {
  const t = ` ${text.toLowerCase().replace(/center/g, 'centre')} `;
  return (
    units.find((u) => u.abbreviation && new RegExp(`[^a-z]${u.abbreviation.toLowerCase()}[^a-z]`).test(t)) ??
    units.find((u) => t.includes(u.nameEn.toLowerCase().replace(/center/g, 'centre'))) ??
    null
  );
}

/** The old Staff Directory (staff-list plugin): name, position, department, phone, email, photo. */
async function importStaffDirectory() {
  console.log('\n▸ Staff directory');
  const html = await getText(`${OLD_SITE}/?page_id=9221`);
  const units = await db.orgUnit.findMany({ select: { id: true, nameEn: true, abbreviation: true } });
  const known = await loadRedirectMap();
  const chunks = html.split(/<div class="abcfslItemCntrLst\b/).slice(1);
  let created = 0, updated = 0;
  for (const chunk of chunks) {
    const field = (cls: string) => decodeEntities(chunk.match(new RegExp(`class="[^"]*\\b${cls}\\b[^"]*">([\\s\\S]*?)</div>`))?.[1] ?? '');
    const name = decodeEntities(chunk.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? '').trim();
    if (!name) continue;
    const position = field('T-F2') || null;
    const department = field('T-F3') || null;
    const phone = (field('LT-F4').match(/Phone:\s*(.+)$/)?.[1] ?? '').trim() || null;
    const email = chunk.match(/mailto:([^"]+)"/)?.[1] ?? null;
    const imgSrc = chunk.match(/<img[^>]+src="([^"]+)"/)?.[1];
    const photo = imgSrc && !/male-office|female-office|avatar|placeholder/i.test(imgSrc) ? await localizeImage(imgSrc) : null;
    const legacy = chunk.match(/personnel=([\w-]+)/)?.[1];
    const unit = unitFor(`${department ?? ''} ${position ?? ''}`, units);

    let person = legacy && known.get(`personnel=${legacy}`)
      ? await db.person.findUnique({ where: { slug: known.get(`personnel=${legacy}`)!.replace('/people/', '') } })
      : null;
    if (!person) person = (await db.person.findMany()).find((p) => sameName(p.name, name)) ?? null;

    const positionText = position && department && !unit ? `${position}, ${department}` : position;
    if (person) {
      await db.person.update({
        where: { id: person.id },
        data: {
          positionEn: person.positionEn ?? positionText,
          email: person.email ?? email,
          phone: person.phone ?? phone,
          photo: person.photo ?? photo,
          unitId: person.unitId ?? unit?.id ?? null,
        },
      });
      updated++;
    } else {
      let slug = slugify(name) || `staff-${Date.now()}`;
      if (await db.person.findUnique({ where: { slug } })) slug = `${slug}-2`;
      await db.person.create({ data: { slug, name, positionEn: positionText, email, phone, photo, unitId: unit?.id ?? null, group: 'STAFF' } });
      created++;
    }
  }
  // The directory page itself: short intro + a live list of everyone with a position.
  await db.page.update({
    where: { slug: 'services/staff-directory' },
    data: {
      bodyEn: '<p>Contact details of SUZA staff. Select a name to see the full profile.</p>',
      bodySw: '<p>Mawasiliano ya watumishi wa SUZA. Chagua jina kuona wasifu kamili.</p>',
      summaryEn: 'Contact details of SUZA staff: positions, departments, phone numbers and email addresses.',
      blocks: [{ id: 'directory', type: 'people', background: 'white', group: 'STAFF', filter: 'directory' }],
    },
  });
  console.log(`  ✓ ${chunks.length} entries: ${updated} profiles updated, ${created} new`);
}

/** People created twice on the old site ("Saada O. Wahab" / "Saada Omar Wahab"): merge into one profile. */
async function mergeDuplicatePeople() {
  const people = await db.person.findMany();
  const texts = async () => [
    ...(await db.page.findMany({ select: { bodyEn: true, bodySw: true, blocks: true } })).map((p) => `${p.bodyEn}${p.bodySw}${JSON.stringify(p.blocks)}`),
    ...(await db.orgUnit.findMany({ select: { bodyEn: true } })).map((u) => u.bodyEn ?? ''),
  ].join(' ');
  const all = await texts();
  const score = (p: (typeof people)[number]) =>
    (p.positionEn ? 1000 : 0) + all.split(`/people/${p.slug}"`).length * 100 + (p.bioEn?.length ?? 0) / 100 + (p.email ? 10 : 0);
  const removed = new Set<number>();
  for (const a of people) for (const b of people) {
    if (a.id >= b.id || removed.has(a.id) || removed.has(b.id) || a.group !== b.group || !sameName(a.name, b.name)) continue;
    const [keep, drop] = score(a) >= score(b) ? [a, b] : [b, a];
    await db.person.update({
      where: { id: keep.id },
      data: {
        title: keep.title ?? drop.title,
        positionEn: keep.positionEn ?? drop.positionEn,
        photo: keep.photo ?? drop.photo,
        email: keep.email ?? drop.email,
        phone: keep.phone ?? drop.phone,
        unitId: keep.unitId ?? drop.unitId,
        bioEn: (drop.bioEn?.length ?? 0) > (keep.bioEn?.length ?? 0) ? drop.bioEn : keep.bioEn,
      },
    });
    // Links and old-address redirects pointing at the removed profile now point at the kept one.
    const from = `/people/${drop.slug}"`, to = `/people/${keep.slug}"`;
    for (const page of await db.page.findMany({ where: { OR: [{ bodyEn: { contains: from } }, { bodySw: { contains: from } }] } })) {
      await db.page.update({ where: { id: page.id }, data: { bodyEn: page.bodyEn?.split(from).join(to), bodySw: page.bodySw?.split(from).join(to) } });
    }
    for (const unit of await db.orgUnit.findMany({ where: { bodyEn: { contains: from } } })) {
      await db.orgUnit.update({ where: { id: unit.id }, data: { bodyEn: unit.bodyEn!.split(from).join(to) } });
    }
    await db.redirect.updateMany({ where: { to: `/en/people/${drop.slug}` }, data: { to: `/en/people/${keep.slug}` } });
    await db.person.delete({ where: { id: drop.id } });
    await addRedirect(`person=${drop.slug}`, `/en/people/${keep.slug}`);
    removed.add(drop.id);
    console.log(`  ✓ merged "${drop.name}" (${drop.slug}) into "${keep.name}" (${keep.slug})`);
  }
}

/** Personal email addresses on old profile pages (the site-wide vc@ address in the header is ignored). */
async function importProfileEmails() {
  const redirects = await db.redirect.findMany({ where: { from: { startsWith: 'personnel=' } } });
  let found = 0;
  await pool(redirects, 4, async (r) => {
    const slug = r.to.replace(/^\/(en|sw)\/people\//, '');
    const person = await db.person.findUnique({ where: { slug } });
    if (!person || person.email) return;
    const html = await getText(`${OLD_SITE}/?${r.from}`).catch(() => '');
    const body = extractBuilderBody(html);
    const email = Array.from(new Set(body.match(/mailto:([^"?]+)/g) ?? []))
      .map((m) => m.slice(7).trim().toLowerCase())
      .find((e) => e !== 'vc@suza.ac.tz' || person.group === 'LEADERSHIP');
    if (email) {
      await db.person.update({ where: { id: person.id }, data: { email } });
      found++;
    }
  });
  console.log(`  ✓ ${found} email address(es) from old profile pages`);
}

/** Deans/directors: position (and correct name) from the "<h2>Name</h2><p>Dean of …</p>" block on school pages. */
async function importUnitLeaders() {
  console.log('\n▸ Deans and directors');
  for (const unit of await db.orgUnit.findMany()) {
    const body = unit.bodyEn ?? '';
    for (const m of Array.from(body.matchAll(/<h2>([^<]{4,80})<\/h2>\s*<p>([^<]{3,120})<\/p>[\s\S]{0,2000}?href="\/people\/([\w-]+)"/g))) {
      const [, heading, role, slug] = m;
      if (!/^(Dean|Director|Head|Coordinator|Principal)\b/i.test(role.trim())) continue;
      const person = await db.person.findUnique({ where: { slug } });
      if (!person) continue;
      const title = role.trim().split(/\s+/)[0];
      const positionEn = `${title.charAt(0).toUpperCase()}${title.slice(1).toLowerCase()}, ${unit.nameEn}`;
      const headingName = decodeEntities(heading).replace(/^(Prof|Dr|Dkt|Mr|Mrs|Ms)\.?\s+/i, '').trim();
      // Names imported from broken old profile titles ("Dr, Adnaan") are replaced by the school page's heading.
      const brokenName = /,/.test(person.name) || normName(person.name).split(' ').length < 2;
      // The portrait right above the name heading on the school page.
      const before = body.slice(0, m.index);
      const portrait = before.slice(before.lastIndexOf('<h2')).match(/<img src="(\/uploads\/[^"]+)"/)?.[1] ?? before.match(/<img src="(\/uploads\/[^"]+)"[^>]*><\/p>\s*$/)?.[1];
      await db.person.update({
        where: { id: person.id },
        data: {
          positionEn,
          unitId: person.unitId ?? unit.id,
          photo: person.photo ?? portrait ?? null,
          ...(brokenName ? { name: headingName, title: person.title?.replace(',', '.') ?? 'Dr.' } : {}),
        },
      });
      console.log(`  ✓ ${unit.abbreviation}: ${brokenName ? `${person.name} → ${headingName}` : person.name} — ${positionEn}`);
    }
  }
}

/** Pages whose content the first import could not find (non-builder pages): fetch them again. */
async function refillEmptyPages() {
  console.log('\n▸ Pages imported empty');
  for (const page of await db.page.findMany({ where: { legacyUrl: { not: null } } })) {
    if (page.slug === 'services/staff-directory' || textOf(page.bodyEn ?? '').length >= 40) continue;
    const html = await getText(page.legacyUrl!);
    const body = await cleanContent(extractBuilderBody(html), { title: page.titleEn });
    if (textOf(body).length < 10) {
      console.log(`  • ${page.slug}: empty on the old site too`);
      continue;
    }
    await db.page.update({ where: { id: page.id }, data: { bodyEn: body, summaryEn: page.summaryEn ?? (goodSummary(body) || null) } });
    stats.pages++;
    console.log(`  ✓ ${page.slug} (${textOf(body).length} characters)`);
  }
}

/** School teasers: a real sentence instead of menu text or a lowercase fragment. */
async function tidyUnitSummaries() {
  for (const unit of await db.orgUnit.findMany()) {
    const current = unit.summaryEn ?? '';
    const words = current.split(' ');
    const menuLike = words.length > 3 && words.filter((w) => /^[A-Z&]/.test(w)).length / words.length >= 0.6;
    if (current && !menuLike && /^[A-Z]/.test(current)) continue;
    const summary = goodSummary(unit.bodyEn ?? '', 220, [`(${unit.abbreviation})`, unit.nameEn]);
    if (summary && summary !== current) {
      await db.orgUnit.update({ where: { id: unit.id }, data: { summaryEn: summary } });
      console.log(`  ✓ ${unit.abbreviation} teaser: ${summary.slice(0, 70)}…`);
    }
  }
}

// ─── Final pass: no link may lead back to the old main site ──

const OLD_URL = /\s(href|src)="(https?:\/\/(?:www\.)?suza\.ac\.tz(?:\/[^"]*)?)"/gi;
const escapeRe = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Known old→new mappings, from the Redirect table ("page_id=6855" → "/about/…"). */
async function loadRedirectMap() {
  const map = new Map<string, string>();
  for (const r of await db.redirect.findMany()) map.set(r.from, r.to.replace(/^\/(en|sw)(?=\/|$)/, '') || '/');
  return map;
}

/** Content items that can hold rich text, with the page path new sub-pages should live under. */
async function contentSources() {
  const [pages, posts, units, people, events] = await Promise.all([
    db.page.findMany({ select: { id: true, slug: true, bodyEn: true, bodySw: true, blocks: true } }),
    db.post.findMany({ select: { id: true, bodyEn: true, bodySw: true } }),
    db.orgUnit.findMany({ select: { id: true, slug: true, bodyEn: true, bodySw: true } }),
    db.person.findMany({ select: { id: true, bioEn: true, bioSw: true } }),
    db.event.findMany({ select: { id: true, bodyEn: true, bodySw: true } }),
  ]);
  return [
    ...pages.map((p) => ({ table: 'page' as const, id: p.id, parent: p.slug === 'home' ? 'services' : p.slug, fields: { bodyEn: p.bodyEn, bodySw: p.bodySw }, blocks: p.blocks })),
    ...posts.map((p) => ({ table: 'post' as const, id: p.id, parent: 'services', fields: { bodyEn: p.bodyEn, bodySw: p.bodySw }, blocks: null })),
    ...units.map((u) => ({ table: 'unit' as const, id: u.id, parent: `academics/${u.slug}`, fields: { bodyEn: u.bodyEn, bodySw: u.bodySw }, blocks: null })),
    ...people.map((p) => ({ table: 'person' as const, id: p.id, parent: 'services', fields: { bioEn: p.bioEn, bioSw: p.bioSw }, blocks: null })),
    ...events.map((e) => ({ table: 'event' as const, id: e.id, parent: 'services', fields: { bodyEn: e.bodyEn, bodySw: e.bodySw }, blocks: null })),
  ];
}

/** Import old pages that content links to but that were not in the sitemap (e.g. "About HEET"). */
async function importLinkedPages() {
  const dead = new Set<number>();
  for (let round = 1; round <= 5; round++) {
    const known = await loadRedirectMap();
    const missing = new Map<number, string>(); // page_id → parent slug
    for (const src of await contentSources()) {
      const text = Object.values(src.fields).join(' ') + (src.blocks ? JSON.stringify(src.blocks) : '');
      for (const m of Array.from(text.matchAll(/https?:\/\/(?:www\.)?suza\.ac\.tz\/?\?(?:[^"\\]*&(?:amp;)?)?page_id=(\d+)/g))) {
        const id = Number(m[1]);
        if (!known.has(`page_id=${id}`) && !dead.has(id) && !missing.has(id)) missing.set(id, src.parent);
      }
    }
    if (missing.size === 0) break;
    console.log(`  round ${round}: ${missing.size} linked page(s) not imported yet`);

    for (const [id, parent] of Array.from(missing.entries())) {
      try {
        const res = await get(`${OLD_SITE}/?page_id=${id}`);
        const html = res.ok ? await res.text() : '';
        const title = decodeEntities(html.match(/<title>(.*?)<\/title>/)?.[1] ?? '').split(/\s+[–-]\s+The State University/i)[0].trim();
        const body = html ? await cleanContent(extractBuilderBody(html), { title }) : '';
        if (!title || !textOf(body)) {
          dead.add(id);
          console.log(`  ✗ page_id=${id}: empty or missing on the old site — links to it will be removed`);
          continue;
        }
        let slug = `${parent}/${slugify(title, 80) || `page-${id}`}`;
        for (let n = 2; await db.page.findUnique({ where: { slug } }); n++) slug = `${parent}/${slugify(title, 80)}-${n}`;
        const order = await db.page.count({ where: { slug: { startsWith: `${parent}/` } } });
        await db.page.create({
          data: {
            slug,
            titleEn: title.slice(0, 190),
            bodyEn: body,
            summaryEn: firstParagraph(body) || null,
            status: 'PUBLISHED',
            publishedAt: new Date(),
            sortOrder: 100 + order,
            legacyUrl: `${OLD_SITE}/?page_id=${id}`,
          },
        });
        await addRedirect(`page_id=${id}`, `/en/${slug}`);
        stats.pages++;
        console.log(`  ✓ ${slug}`);
      } catch (e) {
        dead.add(id);
        stats.failed.push(`linked page ${id}: ${(e as Error).message}`);
      }
    }
  }
}

/** New target for an old-site URL: a local path, or null when the link must be removed. */
async function resolveOldUrl(raw: string, known: Map<string, string>): Promise<string | null> {
  let url: URL;
  try {
    url = new URL(raw.replace(/&amp;|&#038;/g, '&'));
  } catch {
    return null;
  }
  if (url.pathname.includes('/wp-content/uploads/')) {
    return /\.(jpe?g|png|gif|webp)$/i.test(url.pathname) ? localizeImage(url.toString()) : localizeFile(url.toString());
  }
  for (const key of ['page_id', 'p', 'personnel', 'post_type']) {
    const v = url.searchParams.get(key);
    if (v) return known.get(`${key}=${v}`) ?? null;
  }
  if (url.searchParams.has('m') || url.searchParams.has('cat')) return '/news'; // WordPress date/category archives
  if ((url.pathname === '/' || url.pathname === '') && !url.search) return '/';
  return null; // anything else on the old site (empty course pages, plugin URLs …)
}

/** Rewrite (or unlink) every old-site URL in a piece of HTML. */
async function relinkHtml(html: string, known: Map<string, string>, log: Map<string, number>) {
  let out = html;
  for (const [, attr, raw] of Array.from(html.matchAll(OLD_URL))) {
    const target = await resolveOldUrl(raw, known);
    const kind = target === null ? 'removed' : target.startsWith('/uploads/') ? 'file → local copy' : 'link → new page';
    log.set(kind, (log.get(kind) ?? 0) + 1);
    if (target !== null) {
      out = out.split(`${attr}="${raw}"`).join(`${attr}="${target}"`);
    } else if (attr === 'href') {
      out = out.replace(new RegExp(`<a\\b[^>]*href="${escapeRe(raw)}"[^>]*>([\\s\\S]*?)</a>`, 'g'), '$1'); // keep the text
    } else {
      out = out.replace(new RegExp(`<img\\b[^>]*src="${escapeRe(raw)}"[^>]*>`, 'g'), '');
    }
  }
  return out.replace(/<p>\s*<\/p>/g, '');
}

async function relinkJson(value: unknown, known: Map<string, string>, log: Map<string, number>): Promise<unknown> {
  if (typeof value === 'string') {
    if (/^https?:\/\/(?:www\.)?suza\.ac\.tz/.test(value)) return (await resolveOldUrl(value, known)) ?? '/';
    return /suza\.ac\.tz/.test(value) ? relinkHtml(value, known, log) : value;
  }
  if (Array.isArray(value)) return Promise.all(value.map((v) => relinkJson(v, known, log)));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = await relinkJson(v, known, log);
    return out;
  }
  return value;
}

/**
 * Relative links that cannot work on the new site: old pretty page names ("/soe/"),
 * A–Z letter "anchors" pointing at "/", and profiles of people that were never imported.
 */
async function fixRelativeLinks(html: string, log: Map<string, number>) {
  let out = html.replace(/<a href="\/">([A-Z])<\/a>/g, '$1'); // A–Z index letters
  // "#" placeholders imported earlier became links to the homepage; only real homepage links keep their link.
  out = out.replace(/<a\b[^>]*href="\/(?:en|sw)?"[^>]*>([\s\S]*?)<\/a>/g, (m, inner: string) => {
    const text = textOf(inner);
    if (/^(home( ?page)?|mwanzo|(https?:\/\/)?(www\.)?suza\.ac\.tz\/?)$/i.test(text)) return m;
    log.set('placeholder link removed', (log.get('placeholder link removed') ?? 0) + 1);
    return inner;
  });
  for (const [, href] of Array.from(out.matchAll(/href="(\/[^"#]*)"/g))) {
    const key = href.replace(/^\/(en|sw)(?=\/)/, '').split('?')[0].replace(/^\/+|\/+$/g, '');
    if (key in LEGACY_PRETTY_PATHS) {
      const target = LEGACY_PRETTY_PATHS[key];
      log.set(target ? 'old page name → new page' : 'old page name removed (no page)', (log.get(target ? 'old page name → new page' : 'old page name removed (no page)') ?? 0) + 1);
      out = target
        ? out.split(`href="${href}"`).join(`href="${target}"`)
        : out.replace(new RegExp(`<a\\b[^>]*href="${escapeRe(href)}"[^>]*>([\\s\\S]*?)</a>`, 'g'), '$1');
      continue;
    }
    const person = key.match(/^people\/([\w-]+)$/)?.[1];
    if (person && !(await db.person.findUnique({ where: { slug: person } }))) {
      // Linked profile that was never imported: try the old site's ?personnel=<slug>, otherwise unlink.
      const imported = await fetchPersonnel(person)
        .then(async (p) => (p.bioEn || p.photo ? db.person.create({ data: { ...p, slug: person, group: 'STAFF' } }) : null))
        .catch(() => null);
      log.set(imported ? 'missing profile imported' : 'missing profile removed', (log.get(imported ? 'missing profile imported' : 'missing profile removed') ?? 0) + 1);
      if (imported) {
        stats.people++;
        await addRedirect(`personnel=${person}`, `/en/people/${person}`);
      } else {
        out = out.replace(new RegExp(`<a\\b[^>]*href="${escapeRe(href)}"[^>]*>([\\s\\S]*?)</a>`, 'g'), '$1');
      }
    }
  }
  return out;
}

async function finalizeLinks() {
  console.log('\n▸ Links to the old website');
  await importLinkedPages();

  const known = await loadRedirectMap();
  const log = new Map<string, number>();
  let changed = 0;
  for (const src of await contentSources()) {
    const data: Record<string, unknown> = {};
    for (const [field, html] of Object.entries(src.fields)) {
      if (!html) continue;
      OLD_URL.lastIndex = 0;
      let next = OLD_URL.test(html) ? await relinkHtml(html, known, log) : html;
      OLD_URL.lastIndex = 0;
      next = await fixRelativeLinks(next, log);
      if (next !== html) data[field] = next;
    }
    if (src.blocks && /suza\.ac\.tz/.test(JSON.stringify(src.blocks))) data.blocks = await relinkJson(src.blocks, known, log);
    if (!Object.keys(data).length) continue;
    changed++;
    const where = { where: { id: src.id }, data } as never;
    if (src.table === 'page') await db.page.update(where);
    else if (src.table === 'post') await db.post.update(where);
    else if (src.table === 'unit') await db.orgUnit.update(where);
    else if (src.table === 'person') await db.person.update(where);
    else await db.event.update(where);
  }
  for (const [kind, n] of Array.from(log.entries())) console.log(`  ${kind}: ${n}`);
  console.log(`  ✓ ${changed} item(s) updated`);
}

// ─── Run ─────────────────────────────────────────────────────

async function main() {
  const steps: Record<string, () => Promise<void>> = {
    posts: importPosts, // first, so page content can link to imported posts
    pages: importPages,
    units: importUnits,
    people: async () => {
      await importPeople();
      await importLinkedPeople();
    },
    events: importEvents,
    redirects: importRedirects,
    refill: refillEmptyPages,
    staff: async () => {
      await importStaffDirectory();
      await importUnitLeaders();
      await mergeDuplicatePeople();
      await importProfileEmails();
      await tidyUnitSummaries();
    },
    pdfs: restorePostPdfs,
    links: finalizeLinks, // last: needs every redirect/mapping from the steps above
  };
  for (const [name, step] of Object.entries(steps)) if (!ONLY || ONLY === name) await step();
  if (!ONLY) await relinkOldFiles();

  console.log('\n──────── Summary ────────');
  console.log(`pages ${stats.pages} · units ${stats.units} · people ${stats.people} · posts ${stats.posts} · events ${stats.events}`);
  console.log(`files downloaded ${stats.files} · redirects ${stats.redirects} · skipped (already imported) ${stats.skipped}`);
  if (stats.failed.length) {
    console.log(`\n${stats.failed.length} problem(s):`);
    for (const f of stats.failed.slice(0, 40)) console.log(`  ! ${f}`);
    if (stats.failed.length > 40) console.log(`  … and ${stats.failed.length - 40} more`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
