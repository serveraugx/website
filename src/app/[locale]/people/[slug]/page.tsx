import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound, permanentRedirect } from 'next/navigation';
import { db } from '@/lib/db';
import { getSectionTree } from '@/lib/content';
import { isLocale, pick } from '@/lib/i18n';
import RichContent from '@/components/site/RichContent';
import InnerPage from '@/components/site/InnerPage';

export const revalidate = 60;

type Props = { params: { locale: string; slug: string } };

async function getPerson(slug: string) {
  return db.person.findUnique({ where: { slug: decodeURIComponent(slug) }, include: { unit: true } });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const person = await getPerson(params.slug);
  if (!person || !isLocale(params.locale)) return {};
  return { title: [person.title, person.name].filter(Boolean).join(' ') };
}

export default async function PersonPage({ params }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const person = await getPerson(params.slug);
  if (!person) {
    // Profiles merged during the migration keep working at their old address.
    const moved = await db.redirect.findUnique({ where: { from: `person=${decodeURIComponent(params.slug)}` } });
    if (moved) permanentRedirect(moved.to.replace(/^\/en\//, `/${locale}/`));
    notFound();
  }

  const fullName = [person.title, person.name].filter(Boolean).join(' ');
  const bio = pick(person, 'bio', locale);
  // Breadcrumb by group: leaders under University Leadership, everyone else under their school/unit or the staff directory.
  const sw = locale === 'sw';
  const sectionSlug =
    person.group === 'LEADERSHIP' || person.group === 'FORMER_VC'
      ? 'about/leadership'
      : person.unit
        ? `academics/${person.unit.slug}`
        : 'services/staff-directory';
  const { root } = await getSectionTree(sectionSlug, (p) => pick(p, 'title', locale));
  const parent =
    person.group === 'LEADERSHIP' || person.group === 'FORMER_VC'
      ? { label: sw ? 'Uongozi wa Chuo' : 'University Leadership', href: `/${locale}/about/leadership` }
      : person.unit
        ? { label: pick(person.unit, 'name', locale), href: `/${locale}/academics/${person.unit.slug}` }
        : { label: sw ? 'Orodha ya Watumishi' : 'Staff Directory', href: `/${locale}/services/staff-directory` };

  return (
    <InnerPage locale={locale} crumbs={[parent, { label: fullName }]} tree={root} currentSlug={sectionSlug}>
      <article>
        <div className="inner-frame-text pb-8 lg:pb-10">
          <header>
            <span className="kicker">{pick(person, 'position', locale)}</span>
            <h1 className="section-title">{fullName}</h1>
          </header>
        </div>

        <div className="inner-section-white">
          <div className="inner-frame-text">
            <div className="grid gap-8 md:grid-cols-[240px_1fr]">
              <div>
                {person.photo && (
                  <Image src={person.photo} alt={fullName} width={240} height={300} className="h-auto w-full" priority />
                )}
                {(person.email || person.phone) && (
                  <div className="mt-4 border-l-4 border-brand bg-surface-gray p-4 text-sm">
                    {person.email && (
                      <a href={`mailto:${person.email}`} className="block text-brand-dark hover:underline">
                        {person.email}
                      </a>
                    )}
                    {person.phone && <p>{person.phone}</p>}
                  </div>
                )}
              </div>
              <div>{bio && <RichContent html={bio} locale={locale} />}</div>
            </div>
          </div>
        </div>
      </article>
    </InnerPage>
  );
}
