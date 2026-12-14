import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { UPLOAD_DIR } from '@/lib/admin/media';

/**
 * Serves files uploaded through the CMS (stored in UPLOAD_DIR, not /public).
 * Files under /public/uploads (the imported legacy files) are served by Next.js directly.
 */
const TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export async function GET(_req: Request, { params }: { params: { path: string[] } }) {
  const file = path.resolve(UPLOAD_DIR, ...params.path.map((p) => decodeURIComponent(p)));
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!file.startsWith(UPLOAD_DIR + path.sep) || !type) return new Response('Not found', { status: 404 });

  try {
    const info = await stat(file);
    if (!info.isFile()) return new Response('Not found', { status: 404 });
    return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
      headers: {
        'Content-Type': type,
        'Content-Length': String(info.size),
        // File names contain a random suffix, so a stored file never changes.
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': type.startsWith('image/') || type === 'application/pdf' ? 'inline' : 'attachment',
      },
    });
  } catch {
    // Fallback for legacy WordPress media not committed to public/uploads/legacy/
    if (params.path[0] === 'legacy' && params.path.length > 1) {
      const remotePath = params.path.slice(1).map((p) => encodeURIComponent(decodeURIComponent(p))).join('/');
      try {
        const upstream = await fetch(`https://suza.ac.tz/wp-content/uploads/${remotePath}`);
        if (upstream.ok && upstream.body) {
          return new Response(upstream.body, {
            headers: {
              'Content-Type': upstream.headers.get('content-type') || type,
              'Cache-Control': 'public, max-age=86400',
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
      } catch {
        // fall through to 404
      }
    }
    return new Response('Not found', { status: 404 });
  }
}
