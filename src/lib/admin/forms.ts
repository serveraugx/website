import { z } from 'zod';
import sanitizeHtml from 'sanitize-html';

/** Helpers for reading CMS form submissions. */

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === 'string' ? v.trim() : '';
}

export function optStr(fd: FormData, key: string): string | null {
  return str(fd, key) || null;
}

export function bool(fd: FormData, key: string) {
  return fd.get(key) === 'on' || fd.get(key) === 'true';
}

export function int(fd: FormData, key: string, fallback = 0) {
  const n = Number(str(fd, key));
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function optInt(fd: FormData, key: string): number | null {
  const s = str(fd, key);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

export function json<T>(fd: FormData, key: string, schema: z.ZodType<T>): T {
  const raw = str(fd, key);
  const parsed = schema.safeParse(raw ? JSON.parse(raw) : undefined);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ValidationError(`${key}: ${issue.path.join('.')} ${issue.message}`);
  }
  return parsed.data;
}

/** "2026-10-27T14:30" (datetime-local, interpreted as Zanzibar time, UTC+3) → Date */
export function eatDate(fd: FormData, key: string): Date | null {
  const s = str(fd, key);
  if (!s) return null;
  const d = new Date(`${s.length === 16 ? `${s}:00` : s}+03:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → value for <input type="datetime-local"> in Zanzibar time */
export function toEatInput(d: Date | null | undefined) {
  if (!d) return '';
  return new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16);
}

export class ValidationError extends Error {}

/** Normalize a slug or a slug path ("about/history"). */
export function slugPath(input: string) {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split('/')
    .map((seg) => seg.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''))
    .filter(Boolean)
    .join('/');
}

/** Clean rich text coming from the editor before it is stored. */
export function storeHtml(html: string | null): string | null {
  if (!html) return null;
  const clean = sanitizeHtml(html, {
    allowedTags: ['h2', 'h3', 'h4', 'p', 'ul', 'ol', 'li', 'a', 'img', 'strong', 'em', 'br', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr', 'iframe'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'], iframe: ['src'] },
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com'],
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  }).trim();
  return clean && clean !== '<p></p>' ? clean : null;
}

/** Required text with a friendly error. */
export function required(value: string, label: string) {
  if (!value) throw new ValidationError(`${label} is required.`);
  return value;
}
