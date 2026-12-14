import { z } from 'zod';

/**
 * Content blocks — the building pieces of the homepage and landing pages.
 * Stored as JSON in Page.blocks and edited in the CMS.
 * Every block validates against this schema before it is saved or rendered.
 */

const l10n = z.object({ en: z.string(), sw: z.string().optional() });
const href = z.string().max(1024);
const image = z.string().max(1024);

/** Background band behind a block; neighbouring blocks with the same value read as one section. */
const background = z.enum(['white', 'gray']).default('white');

const base = { id: z.string(), background };

export const ICONS = [
  'lightbulb',
  'signpost',
  'graduation-cap',
  'book-open',
  'calendar',
  'clock',
  'globe',
  'users',
  'home',
  'laptop',
  'library',
  'flask',
  'file-text',
  'briefcase',
  'heart-handshake',
  'newspaper',
] as const;

export const blockSchema = z.discriminatedUnion('type', [
  // Hero image with the claim box (homepage top).
  z.object({
    ...base,
    type: z.literal('stage'),
    image,
    imageAlt: l10n.optional(),
    credit: z.string().optional(),
    title: l10n,
    text: l10n,
    buttonLabel: l10n,
    href,
  }),
  // Kicker + section title.
  z.object({
    ...base,
    type: z.literal('heading'),
    kicker: l10n.optional(),
    title: l10n,
    level: z.union([z.literal(1), z.literal(2)]).default(2),
  }),
  // Latest news or announcements as image tiles (from the database).
  z.object({
    ...base,
    type: z.literal('postList'),
    postType: z.enum(['NEWS', 'ANNOUNCEMENT']),
    limit: z.number().int().min(1).max(12).default(8),
    buttonLabel: l10n.optional(),
    buttonHref: href.optional(),
  }),
  // "Current Topics:" row of icon links.
  z.object({
    ...base,
    type: z.literal('iconLinks'),
    title: l10n,
    items: z.array(z.object({ icon: z.enum(ICONS), label: l10n, href })).max(8),
  }),
  // Three image tiles with a white caption box; optional green highlight tile first.
  z.object({
    ...base,
    type: z.literal('topicTiles'),
    highlight: z.object({ title: l10n, linkLabel: l10n, href }).optional(),
    items: z
      .array(z.object({ category: l10n, title: l10n, image, imageAlt: l10n.optional(), href }))
      .max(6),
  }),
  // Schools / institutes / centres pulled from the database as tiles.
  z.object({
    ...base,
    type: z.literal('unitTiles'),
    unitTypes: z.array(z.enum(['SCHOOL', 'INSTITUTE', 'CENTRE', 'DIRECTORATE', 'OFFICE'])).min(1),
  }),
  // Rich text, optionally split into two columns.
  z.object({
    ...base,
    type: z.literal('text'),
    title: l10n.optional(),
    html: l10n,
    columns: z.union([z.literal(1), z.literal(2)]).default(1),
  }),
  // Big green numbers (e.g. "120 Programmes").
  z.object({
    ...base,
    type: z.literal('statistics'),
    items: z.array(z.object({ value: z.string(), label: l10n, href: href.optional() })).max(4),
  }),
  // Green panel + photo + play button; YouTube loads only after a click.
  z.object({
    ...base,
    type: z.literal('video'),
    title: l10n,
    image,
    youtubeId: z.string().regex(/^[\w-]{6,20}$/),
  }),
  // Text left, image right, optional button.
  z.object({
    ...base,
    type: z.literal('textImage'),
    title: l10n,
    html: l10n,
    image,
    imageAlt: l10n.optional(),
    buttonLabel: l10n.optional(),
    href: href.optional(),
  }),
  // Orange "in figures" tiles.
  z.object({
    ...base,
    type: z.literal('figures'),
    title: l10n,
    items: z.array(z.object({ value: z.string(), label: l10n, href: href.optional() })).max(4),
  }),
  // People from the database, e.g. university leadership.
  z.object({
    ...base,
    type: z.literal('people'),
    group: z.enum(['LEADERSHIP', 'FORMER_VC', 'STAFF']),
    // 'directory': only people with a position, sorted by name, with phone and email.
    filter: z.enum(['all', 'directory']).default('all'),
  }),
  // Centered call-to-action button.
  z.object({
    ...base,
    type: z.literal('button'),
    label: l10n,
    href,
  }),
]);

export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block['type'];

/** Parse stored JSON; invalid blocks are dropped (and logged) instead of crashing the page. */
export function parseBlocks(value: unknown): Block[] {
  if (!Array.isArray(value)) return [];
  const blocks: Block[] = [];
  for (const raw of value) {
    const result = blockSchema.safeParse(raw);
    if (result.success) blocks.push(result.data);
    else console.warn('[blocks] dropping invalid block', (raw as { type?: string })?.type, result.error.issues[0]);
  }
  return blocks;
}
