import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getSectionTree } from '@/lib/content';
import { isLocale, pick } from '@/lib/i18n';
import RichContent from '@/components/site/RichContent';
import InnerPage from '@/components/site/InnerPage';
import CmsPage, { generateMetadata as cmsPageMetadata } from '../../[...slug]/page';

export const revalidate = 60;

type Props = { params: { locale: string; slug: string } };

const LEVELS = {
  CERTIFICATE: { en: 'Certificate', sw: 'Cheti' },
  DIPLOMA: { en: 'Diploma', sw: 'Stashahada' },
  BACHELOR: { en: "Bachelor's degree", sw: 'Shahada ya kwanza' },
  MASTER: { en: "Master's degree", sw: 'Shahada ya uzamili' },
  PHD: { en: 'PhD', sw: 'Shahada ya uzamivu' },
  SHORT_COURSE: { en: 'Short course', sw: 'Kozi fupi' },
} as const;

async function getUnit(slug: string) {
  return db.orgUnit.findUnique({
    where: { slug: decodeURIComponent(slug) },
    include: {
      programs: { where: { active: true }, orderBy: [{ level: 'asc' }, { nameEn: 'asc' }] },
      people: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const unit = await getUnit(params.slug);
  if (!unit) return cmsPageMetadata({ params: { locale: params.locale, slug: ['academics', params.slug] } });
  if (!isLocale(params.locale)) return {};
  return { title: pick(unit, 'name', params.locale), description: pick(unit, 'summary', params.locale) || undefined };
}

export default async function UnitPage({ params }: Props) {
  if (!isLocale(params.locale)) notFound();
  const locale = params.locale;
  const unit = await getUnit(params.slug);
  // /academics/<x> is a school/centre when one exists, otherwise a normal CMS page (e.g. academics/kigoda).
  if (!unit) return <CmsPage params={{ locale, slug: ['academics', params.slug] }} />;

  const currentSlug = `academics/${unit.slug}`;
  const { root } = await getSectionTree(currentSlug, (p) => pick(p, 'title', locale));
  const summary = pick(unit, 'summary', locale)?.trim() || '';
  const rawBody = pick(unit, 'body', locale)?.trim() || '';
  const body = rawBody || summary;
  const bodyPlain = rawBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const showLead = Boolean(summary && bodyPlain && bodyPlain !== summary && !bodyPlain.startsWith(summary.slice(0, 60)));
  const sw = locale === 'sw';

  return (
    <InnerPage
      locale={locale}
      banner={unit.imageUrl}
      tree={root}
      currentSlug={currentSlug}
      crumbs={[
        { label: sw ? 'Taaluma' : 'Academics', href: `/${locale}/academics` },
        { label: pick(unit, 'name', locale) },
      ]}
    >
      <article>
        {/* Top header band on #f4f4f4 grey (.section-background-none) */}
        <div className="inner-frame-text pb-8 lg:pb-10">
          <header>
            {unit.abbreviation && <span className="kicker">{unit.abbreviation}</span>}
            <h1 className="section-title">
              {pick(unit, 'name', locale)}
            </h1>
          </header>
        </div>

        {/* Main unit description on crisp white box (.section-background-white) */}
        {body && (
          <div className="inner-section-white">
            <div className="inner-frame-text">
              {showLead && (
                <div className="inner-lead">
                  <p>{summary}</p>
                </div>
              )}
              <RichContent html={body} locale={locale} />

              {(unit.email || unit.phone || unit.website) && (
                <div className="mt-8 border-l-4 border-brand bg-surface-gray p-5 text-sm">
                  {unit.email && (
                    <p>
                      Email:{' '}
                      <a href={`mailto:${unit.email}`} className="text-brand-dark hover:underline">
                        {unit.email}
                      </a>
                    </p>
                  )}
                  {unit.phone && <p>Tel: {unit.phone}</p>}
                  {unit.website && (
                    <p>
                      Web:{' '}
                      <a href={unit.website} target="_blank" rel="noopener noreferrer" className="text-brand-dark hover:underline">
                        {unit.website}
                      </a>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Programmes section */}
        {unit.programs.length > 0 && (
          <section className="inner-frame-text pt-10 lg:pt-14">
            <header className="mb-6 lg:mb-8">
              <span className="kicker">{sw ? 'Masomo' : 'Study'}</span>
              <h2 className="section-title">{sw ? 'Programu' : 'Programmes'}</h2>
            </header>
            <ul className="divide-y divide-line border-y border-line bg-surface">
              {unit.programs.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3.5">
                  <span className="font-semibold text-ink-strong">{pick(p, 'name', locale)}</span>
                  <span className="text-sm text-ink-muted">
                    {LEVELS[p.level][locale]}
                    {p.duration ? ` · ${p.duration}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* People / Staff section */}
        {unit.people.length > 0 && (
          <section className="inner-frame-text pt-10 lg:pt-14">
            <header className="mb-6 lg:mb-8">
              <span className="kicker">{unit.abbreviation || (sw ? 'Timu' : 'Team')}</span>
              <h2 className="section-title">{sw ? 'Watumishi' : 'People'}</h2>
            </header>
            <ul className="grid gap-4 sm:grid-cols-2">
              {unit.people.map((person) => (
                <li key={person.id} className="flex gap-4 bg-surface p-4">
                  {person.photo && (
                    <Image src={person.photo} alt="" width={72} height={72} className="h-18 w-18 shrink-0 object-cover" />
                  )}
                  <div className="min-w-0">
                    <Link
                      href={`/${locale}/people/${person.slug}`}
                      className="font-semibold text-ink-strong hover:text-brand"
                    >
                      {[person.title, person.name].filter(Boolean).join(' ')}
                    </Link>
                    <p className="text-sm text-ink-muted">{pick(person, 'position', locale)}</p>
                    {person.email && (
                      <a href={`mailto:${person.email}`} className="block truncate text-sm text-brand-dark hover:underline">
                        {person.email}
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </InnerPage>
  );
}
