import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
// Every href/src pointing at the OLD main site (suza.ac.tz / www.suza.ac.tz), not the separate systems on subdomains.
const OLD = /(?:href|src)="(https?:\/\/(?:www\.)?suza\.ac\.tz(?:\/[^"]*)?)"/gi;
(async () => {
  const sources: { where: string; html: string | null }[] = [];
  for (const p of await db.page.findMany()) sources.push({ where: `page ${p.slug}`, html: `${p.bodyEn ?? ''}${p.bodySw ?? ''}${JSON.stringify(p.blocks ?? '')}` });
  for (const p of await db.post.findMany()) sources.push({ where: `post ${p.slug}`, html: `${p.bodyEn ?? ''}${p.bodySw ?? ''}` });
  for (const u of await db.orgUnit.findMany()) sources.push({ where: `unit ${u.slug}`, html: `${u.bodyEn ?? ''}${u.bodySw ?? ''}` });
  for (const p of await db.person.findMany()) sources.push({ where: `person ${p.slug}`, html: `${p.bioEn ?? ''}${p.bioSw ?? ''}` });
  for (const e of await db.event.findMany()) sources.push({ where: `event ${e.slug}`, html: `${e.bodyEn ?? ''}${e.bodySw ?? ''}` });
  const menus = await db.menuItem.findMany({ where: { url: { contains: 'suza.ac.tz' } } });
  const byKind = new Map<string, { n: number; examples: Set<string>; places: Set<string> }>();
  for (const s of sources) {
    for (const m of Array.from((s.html ?? '').replace(/\\"/g, '"').matchAll(OLD))) {
      const url = new URL(m[1].replace(/&amp;/g, '&').replace(/&#038;/g, '&'));
      const key = url.search ? url.search.replace(/=.*$/, '=…').replace(/&.*/, '') : url.pathname.startsWith('/wp-content/') ? 'wp-content file' : `path ${url.pathname}`;
      const k = byKind.get(key) ?? { n: 0, examples: new Set(), places: new Set() };
      k.n++; k.examples.add(url.toString()); k.places.add(s.where);
      byKind.set(key, k);
    }
  }
  for (const [k, v] of Array.from(byKind.entries()).sort((a, b) => b[1].n - a[1].n)) {
    console.log(`\n${k}  — ${v.n} links in ${v.places.size} items`);
    console.log('   e.g. ' + Array.from(v.examples).slice(0, 4).join('\n        '));
    console.log('   in   ' + Array.from(v.places).slice(0, 5).join(', '));
  }
  console.log(`\nmenu items linking to suza.ac.tz: ${menus.map((m) => `${m.labelEn} -> ${m.url}`).join(' | ') || 'none'}`);
  await db.$disconnect();
})();
