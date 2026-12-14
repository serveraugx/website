import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';
import type { MenuItem, MenuLocation } from '@prisma/client';
import { db } from '@/lib/db';

// ─── Site settings ───────────────────────────────────────────

const l10n = z.object({ en: z.string(), sw: z.string().optional() });

export const siteSettingsSchema = z.object({
  name: l10n,
  logo: z.string(),
  logoAlt: z.string().default('State University of Zanzibar'),
  /** Banner photo for inner pages that have no hero image of their own. */
  defaultBanner: z.string().optional(),
  badge: z
    .object({ label: l10n, image: z.string(), href: z.string().optional() })
    .optional(),
  contact: z.object({
    name: z.string(),
    address: z.array(z.string()),
    phone: z.string().optional(),
    email: z.string().optional(),
  }),
  socials: z
    .array(
      z.object({
        network: z.enum(['facebook', 'instagram', 'youtube', 'x', 'linkedin', 'tiktok', 'rss']),
        url: z.string(),
      }),
    )
    .default([]),
  footerLogos: z.array(z.object({ image: z.string(), alt: z.string(), href: z.string() })).default([]),
});

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

const FALLBACK_SETTINGS: SiteSettings = {
  name: { en: 'The State University of Zanzibar', sw: 'Chuo Kikuu cha Taifa cha Zanzibar' },
  logo: '/uploads/legacy/logos-removebg-preview.png',
  logoAlt: 'State University of Zanzibar',
  contact: { name: 'The State University of Zanzibar', address: ['P.O. Box 146', 'Tunguu, Zanzibar'] },
  socials: [],
  footerLogos: [],
};

export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  const row = await db.setting.findUnique({ where: { key: 'site' } });
  const parsed = siteSettingsSchema.safeParse(row?.value);
  if (!parsed.success) {
    if (row) console.warn('[settings] invalid site settings, using fallback', parsed.error.issues[0]);
    return FALLBACK_SETTINGS;
  }
  return parsed.data;
});

// ─── Menus ───────────────────────────────────────────────────

export type MenuNode = MenuItem & { href: string | null; children: MenuNode[] };

/** Load a menu as a tree (any depth), ordered by sortOrder. Linked pages resolve to their slug. */
export const getMenu = cache(async (location: MenuLocation): Promise<MenuNode[]> => {
  const items = await db.menuItem.findMany({
    where: { location },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: { page: { select: { slug: true, status: true } } },
  });

  const nodes = new Map<number, MenuNode>();
  for (const { page, ...item } of items) {
    const href = page ? (page.status === 'PUBLISHED' ? `/${page.slug}` : null) : item.url;
    nodes.set(item.id, { ...item, href, children: [] });
  }
  const roots: MenuNode[] = [];
  for (const node of Array.from(nodes.values())) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
});

// ─── Page tree (sidebar navigation on inner pages) ──────────

export interface PageTreeNode {
  slug: string;
  title: string;
  children: PageTreeNode[];
}

/**
 * Published pages under the top-level section of `slug`, as a tree built from the
 * slug paths ("about/history/vision" is a child of "about/history").
 */
export async function getSectionTree(slug: string, pickTitle: (p: { titleEn: string; titleSw: string | null }) => string) {
  const rootSlug = slug.split('/')[0];
  const [pages, units] = await Promise.all([
    db.page.findMany({
      where: { status: 'PUBLISHED', OR: [{ slug: rootSlug }, { slug: { startsWith: `${rootSlug}/` } }] },
      select: { slug: true, titleEn: true, titleSw: true, sortOrder: true },
      orderBy: [{ sortOrder: 'asc' }, { titleEn: 'asc' }],
    }),
    rootSlug === 'academics'
      ? db.orgUnit.findMany({
          select: { slug: true, nameEn: true, nameSw: true },
          orderBy: [{ sortOrder: 'asc' }, { nameEn: 'asc' }],
        })
      : Promise.resolve([]),
  ]);

  const nodes = new Map<string, PageTreeNode>();
  for (const p of pages) nodes.set(p.slug, { slug: p.slug, title: pickTitle(p), children: [] });
  const root = nodes.get(rootSlug) ?? { slug: rootSlug, title: rootSlug, children: [] };

  for (const u of units) {
    const unitPath = `academics/${u.slug}`;
    if (!nodes.has(unitPath)) {
      const node: PageTreeNode = { slug: unitPath, title: pickTitle({ titleEn: u.nameEn, titleSw: u.nameSw }), children: [] };
      nodes.set(unitPath, node);
      root.children.push(node);
    }
  }

  for (const p of pages) {
    if (p.slug === rootSlug) continue;
    // Attach to the nearest existing ancestor (handles gaps in the path).
    let parentSlug = p.slug.slice(0, p.slug.lastIndexOf('/'));
    while (parentSlug && !nodes.has(parentSlug)) parentSlug = parentSlug.slice(0, Math.max(0, parentSlug.lastIndexOf('/')));
    (nodes.get(parentSlug) ?? root).children.push(nodes.get(p.slug)!);
  }
  return { root, exists: nodes.has(rootSlug) || units.length > 0 };
}

// ─── Rich text ───────────────────────────────────────────────

/**
 * Sanitize CMS/imported HTML before rendering it.
 * Internal links ("/about/vision" or "/en/about/vision") are pointed at the current locale.
 */
export function cleanHtml(html: string | null | undefined, locale?: 'en' | 'sw'): string {
  if (!html) return '';
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'figure', 'figcaption', 'iframe']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt', 'width', 'height', 'loading'],
      a: ['href', 'name', 'target', 'rel'],
      iframe: ['src', 'width', 'height', 'allowfullscreen', 'title'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan', 'scope'],
    },
    allowedIframeHostnames: ['www.youtube-nocookie.com', 'www.youtube.com'],
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? '';
        if (/^https?:/i.test(href)) return { tagName, attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } };
        if (locale && href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/uploads/')) {
          const path = href.replace(/^\/(en|sw)(?=\/|$|\?|#)/, '');
          return { tagName, attribs: { ...attribs, href: `/${locale}${path === '/' ? '' : path}` } };
        }
        return { tagName, attribs };
      },
    },
  });
}
