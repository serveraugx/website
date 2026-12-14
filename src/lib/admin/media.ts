import 'server-only';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { db } from '@/lib/db';
import type { CurrentUser } from '@/lib/auth';
import { ValidationError } from './forms';

/**
 * Uploaded files live outside /public (files added to /public after `next build` are not served),
 * in UPLOAD_DIR, and are served by src/app/uploads/[...path]/route.ts under /uploads/cms/...
 */
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? path.join(process.cwd(), 'storage', 'uploads'));

const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const DOC_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
};
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_DOC_BYTES = 30 * 1024 * 1024;
const MAX_IMAGE_EDGE = 2400;

export const ACCEPT = [...Object.keys(IMAGE_TYPES), ...Object.keys(DOC_TYPES)].join(',');

function safeBase(name: string) {
  const base = path.basename(name, path.extname(name));
  return (
    base
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'file'
  );
}

/** Validate, normalize (images are re-encoded and resized) and store an uploaded file. */
export async function saveUpload(file: File, user: CurrentUser, alt?: { en?: string; sw?: string }) {
  const isImage = file.type in IMAGE_TYPES;
  const isDoc = file.type in DOC_TYPES;
  if (!isImage && !isDoc) throw new ValidationError('Only JPG, PNG, WebP, GIF images and PDF/Word/Excel/PowerPoint files can be uploaded.');
  if (file.size > (isImage ? MAX_IMAGE_BYTES : MAX_DOC_BYTES)) {
    throw new ValidationError(`File is too large (max ${isImage ? 15 : 30} MB).`);
  }

  let data: Buffer = Buffer.from(await file.arrayBuffer());
  let width: number | null = null;
  let height: number | null = null;
  const ext = isImage ? IMAGE_TYPES[file.type] : DOC_TYPES[file.type];

  if (isImage) {
    // Decoding with sharp also proves the file really is an image (not a renamed script).
    try {
      const img = sharp(data, { animated: file.type === 'image/gif' }).rotate();
      const meta = await img.metadata();
      const resized = img.resize({ width: MAX_IMAGE_EDGE, height: MAX_IMAGE_EDGE, fit: 'inside', withoutEnlargement: true });
      const out =
        file.type === 'image/png'
          ? resized.png({ compressionLevel: 9 })
          : file.type === 'image/webp'
            ? resized.webp({ quality: 82 })
            : file.type === 'image/gif'
              ? resized.gif()
              : resized.jpeg({ quality: 82, progressive: true, mozjpeg: true });
      const { data: buf, info } = await out.toBuffer({ resolveWithObject: true });
      data = buf;
      width = info.width;
      height = (info as { pageHeight?: number }).pageHeight ?? info.height; // GIF: height of one frame
      if (!meta.format) throw new Error('unknown format');
    } catch {
      throw new ValidationError('This image could not be read. Please upload a valid JPG, PNG, WebP or GIF file.');
    }
  } else if (file.type === 'application/pdf' && data.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new ValidationError('This file is not a valid PDF.');
  } else if (file.type !== 'application/pdf' && data.subarray(0, 2).toString('latin1') !== 'PK') {
    throw new ValidationError('This file is not a valid Office document.');
  }

  const now = new Date();
  const rel = path.posix.join(
    'cms',
    String(now.getUTCFullYear()),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    `${safeBase(file.name)}-${randomBytes(4).toString('hex')}${ext}`,
  );
  const dest = path.join(UPLOAD_DIR, rel);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, data, { flag: 'wx' });

  return db.media.create({
    data: {
      path: `/uploads/${rel}`,
      filename: file.name.slice(0, 190),
      mimeType: file.type,
      size: data.length,
      width,
      height,
      altEn: alt?.en || null,
      altSw: alt?.sw || null,
      uploadedById: user.id,
    },
  });
}

/** Where a file is still used (so it isn't deleted while pages link to it). */
export async function mediaUsage(filePath: string) {
  const like = { contains: filePath };
  const [pages, posts, events, units, people, menus, settings] = await Promise.all([
    db.page.count({ where: { OR: [{ bodyEn: like }, { bodySw: like }, { heroImage: filePath }] } }),
    db.post.count({ where: { OR: [{ bodyEn: like }, { bodySw: like }, { coverImage: filePath }, { attachment: filePath }] } }),
    db.event.count({ where: { OR: [{ bodyEn: like }, { coverImage: filePath }] } }),
    db.orgUnit.count({ where: { OR: [{ bodyEn: like }, { imageUrl: filePath }] } }),
    db.person.count({ where: { OR: [{ bioEn: like }, { photo: filePath }] } }),
    db.menuItem.count({ where: { OR: [{ url: filePath }, { teaserImage: filePath }] } }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM "Page" WHERE CAST("blocks" AS TEXT) LIKE ${'%' + filePath + '%'}
      UNION ALL SELECT COUNT(*) FROM "Setting" WHERE CAST("value" AS TEXT) LIKE ${'%' + filePath + '%'}`,
  ]);
  const json = settings.reduce((n, r) => n + Number(r.n), 0);
  return pages + posts + events + units + people + menus + json;
}
